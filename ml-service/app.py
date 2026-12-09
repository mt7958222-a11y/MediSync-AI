import logging
import os
from datetime import date, timedelta

import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from pymongo import MongoClient
from sklearn.ensemble import RandomForestRegressor


# ==================================================
# LOGGING
# ==================================================

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("medisync-ml")


# ==================================================
# MONGODB CONFIGURATION
# ==================================================

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb://localhost:27017/medisync"
)

client = MongoClient(
    MONGO_URI,
    serverSelectionTimeoutMS=5000
)

db = client["medisync"]
consumption_collection = db["consumption_records"]


# ==================================================
# FASTAPI APPLICATION
# ==================================================

app = FastAPI(
    title="MediSync AI - ML Service",
    description="Medicine demand forecasting and evaluation",
    version="1.3.0"
)


# ==================================================
# REQUEST MODELS
# ==================================================

class Consumption(BaseModel):
    date: date
    quantity: int = Field(ge=0)


class ForecastRequest(BaseModel):
    history: list[Consumption] = Field(min_length=10)
    forecast_days: int = Field(default=7, ge=1, le=30)


# ==================================================
# MODEL FEATURES
# ==================================================

FEATURES = [
    "lag_1",
    "lag_2",
    "lag_3",
    "rolling_mean_3",
    "rolling_mean_7",
    "day_of_week",
    "month",
    "trend"
]


# ==================================================
# HISTORY VALIDATION
# ==================================================

def validate_history(records):

    if len(records) < 10:
        raise HTTPException(
            status_code=400,
            detail="At least 10 historical daily records are required."
        )

    records = sorted(
        records,
        key=lambda item: item.date
    )

    dates = [item.date for item in records]

    if len(set(dates)) != len(dates):
        raise HTTPException(
            status_code=400,
            detail="Duplicate dates are not allowed."
        )

    for index in range(1, len(dates)):

        difference = (
            dates[index] - dates[index - 1]
        ).days

        if difference != 1:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Historical records must contain consecutive "
                    "daily dates. Missing dates must be resolved "
                    "before forecasting."
                )
            )

    return records


# ==================================================
# FEATURE ENGINEERING
# ==================================================

def create_features(records):

    df = pd.DataFrame([
        {
            "date": item.date,
            "quantity": item.quantity
        }
        for item in records
    ])

    df = df.sort_values(
        "date"
    ).reset_index(drop=True)

    dates = pd.to_datetime(df["date"])

    # Lag features
    df["lag_1"] = df["quantity"].shift(1)
    df["lag_2"] = df["quantity"].shift(2)
    df["lag_3"] = df["quantity"].shift(3)

    previous_quantity = df["quantity"].shift(1)

    # Rolling averages
    df["rolling_mean_3"] = (
        previous_quantity.rolling(
            window=3,
            min_periods=3
        ).mean()
    )

    df["rolling_mean_7"] = (
        previous_quantity.rolling(
            window=7,
            min_periods=3
        ).mean()
    )

    # Calendar features
    df["day_of_week"] = dates.dt.dayofweek
    df["month"] = dates.dt.month

    # Trend feature
    df["trend"] = range(len(df))

    return df


# ==================================================
# PREDICTION INPUT
# ==================================================

def build_prediction_row(
    history,
    next_date,
    trend_index
):

    recent_3 = history[-3:]
    recent_7 = history[-7:]

    return pd.DataFrame(
        [{
            "lag_1": history[-1],
            "lag_2": history[-2],
            "lag_3": history[-3],

            "rolling_mean_3": (
                sum(recent_3) / len(recent_3)
            ),

            "rolling_mean_7": (
                sum(recent_7) / len(recent_7)
            ),

            "day_of_week": next_date.weekday(),
            "month": next_date.month,
            "trend": trend_index
        }],
        columns=FEATURES
    )


# ==================================================
# RANDOM FOREST MODEL
# ==================================================

def create_model():

    return RandomForestRegressor(
        n_estimators=200,
        random_state=42,
        max_depth=6,
        min_samples_split=4,
        min_samples_leaf=2,
        max_features=1.0,
        n_jobs=-1
    )


# ==================================================
# FORECAST ENGINE
# ==================================================

def generate_forecast(records, forecast_days):

    records = validate_history(records)

    df = create_features(records)

    training = df.dropna(
        subset=FEATURES
    ).copy()

    if len(training) < 5:
        raise HTTPException(
            status_code=400,
            detail=(
                "Not enough usable feature rows "
                "to train the forecasting model."
            )
        )

    model = create_model()

    model.fit(
        training[FEATURES],
        training["quantity"]
    )

    history = (
        df["quantity"]
        .astype(float)
        .tolist()
    )

    last_date = df["date"].iloc[-1]

    predictions = []

    for step in range(forecast_days):

        next_date = (
            last_date + timedelta(days=1)
        )

        input_data = build_prediction_row(
            history=history,
            next_date=next_date,
            trend_index=len(records) + step
        )

        predicted = max(
            0.0,
            float(
                model.predict(input_data)[0]
            )
        )

        predictions.append({
            "date": next_date.isoformat(),
            "predictedDemand": round(predicted, 2)
        })

        history.append(predicted)

        last_date = next_date

    total_demand = sum(
        item["predictedDemand"]
        for item in predictions
    )

    return {
        "model": "Random Forest",
        "modelVersion": "1.3.0",
        "forecastDays": forecast_days,
        "predictions": predictions,
        "totalPredictedDemand": round(
            total_demand, 2
        ),
        "averageDailyDemand": round(
            total_demand / forecast_days, 2
        ),
        "trainingRecords": len(training),
        "historicalRecords": len(records),
        "featuresUsed": FEATURES
    }


# ==================================================
# MONGODB DATA HELPERS
# ==================================================

def get_actual_daily_records(
    hospital_id,
    medicine_id
):

    pipeline = [

        {
            "$match": {
                "hospitalId": hospital_id,
                "medicineId": medicine_id,
                "simulated": False
            }
        },

        {
            "$group": {
                "_id": {
                    "$dateToString": {
                        "format": "%Y-%m-%d",
                        "date": "$date",
                        "timezone": "Asia/Kolkata"
                    }
                },

                "quantity": {
                    "$sum": "$quantityUsed"
                }
            }
        },

        {
            "$sort": {
                "_id": 1
            }
        }
    ]

    results = list(
        consumption_collection.aggregate(pipeline)
    )

    return [
        Consumption(
            date=date.fromisoformat(item["_id"]),
            quantity=int(item["quantity"])
        )
        for item in results
    ]


# ==================================================
# INSUFFICIENT DATA RESPONSE
# ==================================================

def insufficient_data_response(
    hospital_id,
    medicine_id,
    available,
    required,
    message
):

    return {
        "status": "INSUFFICIENT_DATA",
        "dataSource": "ACTUAL_MONGODB_RECORDS",
        "hospitalId": hospital_id,
        "medicineId": medicine_id,
        "availableDailyRecords": available,
        "requiredDailyRecords": required,
        "message": message
    }


# ==================================================
# EVALUATION METRICS
# ==================================================

def calculate_metrics(
    actual_values,
    predicted_values
):

    actual = pd.Series(
        actual_values,
        dtype="float64"
    )

    predicted = pd.Series(
        predicted_values,
        dtype="float64"
    )

    mae = (
        actual - predicted
    ).abs().mean()

    rmse = (
        ((actual - predicted) ** 2).mean()
    ) ** 0.5

    return {
        "mae": round(float(mae), 2),
        "rmse": round(float(rmse), 2)
    }


# ==================================================
# HOME ROUTE
# ==================================================

@app.get("/")
def home():

    return {
        "message": "MediSync AI ML Service is running",
        "status": "ACTIVE",
        "version": "1.3.0"
    }


# ==================================================
# HEALTH CHECK
# ==================================================

@app.get("/health")
def health():

    return {
        "status": "UP",
        "service": "MediSync AI ML",
        "version": "1.3.0"
    }


# ==================================================
# DATABASE CHECK
# ==================================================

@app.get("/db-check")
def db_check():

    try:

        client.admin.command("ping")

        return {
            "status": "CONNECTED",
            "database": "medisync",
            "collection": "consumption_records",
            "totalRecords": (
                consumption_collection.count_documents({})
            )
        }

    except Exception:

        logger.exception(
            "MongoDB connection failed"
        )

        raise HTTPException(
            status_code=503,
            detail="Unable to connect to MongoDB."
        )


# ==================================================
# ACTUAL DATA SUMMARY
# ==================================================

@app.get("/actual-data-summary")
def actual_data_summary():

    try:

        pipeline = [

            {
                "$match": {
                    "simulated": False
                }
            },

            {
                "$group": {
                    "_id": {
                        "hospitalId": "$hospitalId",
                        "medicineId": "$medicineId",

                        "date": {
                            "$dateToString": {
                                "format": "%Y-%m-%d",
                                "date": "$date",
                                "timezone": "Asia/Kolkata"
                            }
                        }
                    },

                    "totalQuantity": {
                        "$sum": "$quantityUsed"
                    },

                    "recordCount": {
                        "$sum": 1
                    }
                }
            },

            {
                "$sort": {
                    "_id.date": 1
                }
            }
        ]

        results = list(
            consumption_collection.aggregate(pipeline)
        )

        records = [

            {
                "hospitalId": str(
                    item["_id"]["hospitalId"]
                ),

                "medicineId": str(
                    item["_id"]["medicineId"]
                ),

                "date": item["_id"]["date"],

                "quantityUsed": (
                    item["totalQuantity"]
                ),

                "sourceRecords": (
                    item["recordCount"]
                )
            }

            for item in results
        ]

        return {
            "status": "SUCCESS",
            "dataType": "ACTUAL",
            "dailyRecords": len(records),
            "records": records
        }

    except Exception:

        logger.exception(
            "Actual data summary failed"
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Unable to retrieve actual "
                "consumption records."
            )
        )


# ==================================================
# FORECAST FROM REQUEST HISTORY
# ==================================================

@app.post("/forecast")
def forecast(request: ForecastRequest):

    return generate_forecast(
        request.history,
        request.forecast_days
    )


# ==================================================
# FORECAST FROM MONGODB
# ==================================================

@app.get("/forecast-from-db")
def forecast_from_db(

    hospital_id: str = Query(min_length=1),

    medicine_id: str = Query(min_length=1),

    forecast_days: int = Query(
        default=7,
        ge=1,
        le=30
    )
):

    try:

        history = get_actual_daily_records(
            hospital_id,
            medicine_id
        )

        if len(history) < 10:

            return insufficient_data_response(
                hospital_id,
                medicine_id,
                len(history),
                10,
                (
                    "At least 10 actual daily "
                    "records are required."
                )
            )

        try:

            result = generate_forecast(
                history,
                forecast_days
            )

        except HTTPException as exc:

            if exc.status_code == 400:

                return insufficient_data_response(
                    hospital_id,
                    medicine_id,
                    len(history),
                    10,
                    exc.detail
                )

            raise

        return {
            "status": "SUCCESS",
            "dataSource": "ACTUAL_MONGODB_RECORDS",
            "hospitalId": hospital_id,
            "medicineId": medicine_id,
            "forecast": result
        }

    except HTTPException:
        raise

    except Exception:

        logger.exception(
            "Database forecast failed"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to generate forecast."
        )


# ==================================================
# MODEL EVALUATION FROM MONGODB
# ==================================================

@app.get("/evaluation-from-db")
def evaluation_from_db(

    hospital_id: str = Query(min_length=1),

    medicine_id: str = Query(min_length=1)
):

    try:

        history = get_actual_daily_records(
            hospital_id,
            medicine_id
        )

        required_records = 15

        if len(history) < required_records:

            return insufficient_data_response(
                hospital_id,
                medicine_id,
                len(history),
                required_records,
                (
                    "At least 15 actual daily records "
                    "are required for chronological "
                    "model evaluation."
                )
            )

        try:

            history = validate_history(history)

        except HTTPException as exc:

            return insufficient_data_response(
                hospital_id,
                medicine_id,
                len(history),
                required_records,
                exc.detail
            )

        # Chronological 70/30 split
        split_index = int(
            len(history) * 0.7
        )

        training_records = history[:split_index]

        testing_records = history[split_index:]

        training_df = create_features(
            training_records
        )

        training_df = training_df.dropna(
            subset=FEATURES
        ).copy()

        if (
            len(training_df) < 5
            or len(testing_records) < 3
        ):

            return insufficient_data_response(
                hospital_id,
                medicine_id,
                len(history),
                required_records,
                (
                    "Not enough usable records for "
                    "chronological training and testing."
                )
            )

        model = create_model()

        model.fit(
            training_df[FEATURES],
            training_df["quantity"]
        )

        actual_values = []
        predicted_values = []
        baseline_values = []

        comparison = []

        observed_history = [
            float(item.quantity)
            for item in training_records
        ]

        for index, item in enumerate(testing_records):

            input_data = build_prediction_row(
                history=observed_history,
                next_date=item.date,
                trend_index=split_index + index
            )

            predicted = max(
                0.0,
                float(
                    model.predict(input_data)[0]
                )
            )

            actual = float(item.quantity)

            baseline = observed_history[-1]

            actual_values.append(actual)
            predicted_values.append(predicted)
            baseline_values.append(baseline)

            comparison.append({

                "date": item.date.isoformat(),

                # Existing frontend compatibility
                "actual": round(actual, 2),

                "predicted": round(predicted, 2),

                # Descriptive aliases
                "actualDemand": round(actual, 2),

                "predictedDemand": round(predicted, 2),

                "baselineDemand": round(baseline, 2)
            })

            # Walk-forward evaluation
            observed_history.append(actual)

        model_metrics = calculate_metrics(
            actual_values,
            predicted_values
        )

        baseline_metrics = calculate_metrics(
            actual_values,
            baseline_values
        )

        return {

            "status": "SUCCESS",

            "dataSource": "ACTUAL_MONGODB_RECORDS",

            "model": "Random Forest",

            "hospitalId": hospital_id,

            "medicineId": medicine_id,

            "evaluationMethod": (
                "CHRONOLOGICAL_HOLDOUT_WALK_FORWARD"
            ),

            "totalHistoricalRecords": len(history),

            "trainingRecords": len(training_records),

            "usableTrainingRecords": len(training_df),

            "testingRecords": len(testing_records),

            # Existing frontend compatibility
            "testRecords": len(testing_records),

            "mae": model_metrics["mae"],

            "rmse": model_metrics["rmse"],

            "metrics": {

                "randomForest": model_metrics,

                "lastValueBaseline": baseline_metrics
            },

            "comparison": comparison
        }

    except HTTPException:
        raise

    except Exception:

        logger.exception(
            "Model evaluation failed"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to evaluate the ML model."
        )
    