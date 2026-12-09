import logging
import os

from datetime import date, timedelta

import pandas as pd

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from pymongo import MongoClient
from sklearn.ensemble import RandomForestRegressor


# --------------------------------------------------
# LOGGING
# --------------------------------------------------

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("medisync-ml")


# --------------------------------------------------
# MONGODB
# --------------------------------------------------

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


# --------------------------------------------------
# FASTAPI
# --------------------------------------------------

app = FastAPI(
    title="MediSync AI - ML Service",
    description="Medicine demand forecasting and evaluation",
    version="1.2.0"
)


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class Consumption(BaseModel):
    date: date
    quantity: int = Field(ge=0)


class ForecastRequest(BaseModel):
    history: list[Consumption] = Field(min_length=10)
    forecast_days: int = Field(default=7, ge=1, le=30)


# --------------------------------------------------
# HELPER: VALIDATE HISTORY
# --------------------------------------------------

def validate_history(records):

    if len(records) < 10:
        raise HTTPException(
            status_code=400,
            detail="At least 10 historical daily records are required."
        )

    records = sorted(records, key=lambda item: item.date)

    dates = [item.date for item in records]

    if len(set(dates)) != len(dates):
        raise HTTPException(
            status_code=400,
            detail="Duplicate dates are not allowed."
        )

    for index in range(1, len(dates)):

        if (dates[index] - dates[index - 1]).days != 1:
            raise HTTPException(
                status_code=400,
                detail="Historical records must contain consecutive daily dates."
            )

    return records


# --------------------------------------------------
# HELPER: FEATURE ENGINEERING
# --------------------------------------------------

def create_features(records):

    df = pd.DataFrame([
        {
            "date": item.date,
            "quantity": item.quantity
        }
        for item in records
    ])

    df = df.sort_values("date").reset_index(drop=True)

    df["lag_1"] = df["quantity"].shift(1)
    df["lag_2"] = df["quantity"].shift(2)

    df["rolling_mean_3"] = (
        df["quantity"].shift(1).rolling(3).mean()
    )

    df["day_of_week"] = (
        pd.to_datetime(df["date"]).dt.dayofweek
    )

    return df


# --------------------------------------------------
# HELPER: CREATE MODEL
# --------------------------------------------------

def create_model():

    return RandomForestRegressor(
        n_estimators=100,
        random_state=42,
        max_depth=5,
        min_samples_leaf=1
    )


# --------------------------------------------------
# HELPER: GENERATE FORECAST
# --------------------------------------------------

def generate_forecast(records, forecast_days):

    records = validate_history(records)

    df = create_features(records)

    training = df.dropna().copy()

    features = [
        "lag_1",
        "lag_2",
        "rolling_mean_3",
        "day_of_week"
    ]

    model = create_model()

    model.fit(
        training[features],
        training["quantity"]
    )

    history = df["quantity"].tolist()
    last_date = df["date"].iloc[-1]

    predictions = []

    for _ in range(forecast_days):

        next_date = last_date + timedelta(days=1)

        input_data = pd.DataFrame([{
            "lag_1": history[-1],
            "lag_2": history[-2],
            "rolling_mean_3": sum(history[-3:]) / 3,
            "day_of_week": next_date.weekday()
        }])

        predicted = max(
            0,
            float(model.predict(input_data)[0])
        )

        predictions.append({
            "date": next_date.isoformat(),
            "predictedDemand": round(predicted, 2)
        })

        history.append(predicted)
        last_date = next_date

    return {
        "model": "Random Forest",
        "forecastDays": forecast_days,
        "predictions": predictions,
        "trainingRecords": len(training),
        "historicalRecords": len(records)
    }


# --------------------------------------------------
# HOME
# --------------------------------------------------

@app.get("/")
def home():

    return {
        "message": "MediSync AI ML Service is running",
        "status": "ACTIVE"
    }


# --------------------------------------------------
# HEALTH
# --------------------------------------------------

@app.get("/health")
def health():

    return {
        "status": "UP",
        "service": "MediSync AI ML"
    }


# --------------------------------------------------
# DATABASE CHECK
# --------------------------------------------------

@app.get("/db-check")
def db_check():

    try:

        client.admin.command("ping")

        return {
            "status": "CONNECTED",
            "database": "medisync",
            "collection": "consumption_records",
            "totalRecords": consumption_collection.count_documents({})
        }

    except Exception:

        logger.exception("MongoDB connection failed")

        raise HTTPException(
            status_code=503,
            detail="Unable to connect to MongoDB."
        )


# --------------------------------------------------
# ACTUAL DATA SUMMARY
# --------------------------------------------------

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
                "hospitalId": str(item["_id"]["hospitalId"]),
                "medicineId": str(item["_id"]["medicineId"]),
                "date": item["_id"]["date"],
                "quantityUsed": item["totalQuantity"],
                "sourceRecords": item["recordCount"]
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

        logger.exception("Actual data summary failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve actual consumption records."
        )


# --------------------------------------------------
# FORECAST FROM REQUEST HISTORY
# --------------------------------------------------

@app.post("/forecast")
def forecast(request: ForecastRequest):

    return generate_forecast(
        request.history,
        request.forecast_days
    )


# --------------------------------------------------
# FORECAST FROM MONGODB
# --------------------------------------------------

@app.get("/forecast-from-db")
def forecast_from_db(

    hospital_id: str = Query(min_length=1),

    medicine_id: str = Query(min_length=1),

    forecast_days: int = Query(default=7, ge=1, le=30)

):

    try:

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

        if len(results) < 10:

            return {
                "status": "INSUFFICIENT_DATA",
                "dataSource": "ACTUAL_MONGODB_RECORDS",
                "hospitalId": hospital_id,
                "medicineId": medicine_id,
                "availableDailyRecords": len(results),
                "requiredDailyRecords": 10,
                "message": "At least 10 actual daily records are required."
            }

        history = [
            Consumption(
                date=date.fromisoformat(item["_id"]),
                quantity=int(item["quantity"])
            )
            for item in results
        ]

        try:
            result = generate_forecast(
                history,
                forecast_days
            )

        except HTTPException as exc:

            if exc.status_code == 400:

                return {
                    "status": "INSUFFICIENT_DATA",
                    "dataSource": "ACTUAL_MONGODB_RECORDS",
                    "hospitalId": hospital_id,
                    "medicineId": medicine_id,
                    "availableDailyRecords": len(history),
                    "requiredDailyRecords": 10,
                    "message": exc.detail
                }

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

        logger.exception("Database forecast failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to generate forecast."
        )


# --------------------------------------------------
# ML MODEL EVALUATION FROM MONGODB
# --------------------------------------------------

@app.get("/evaluation-from-db")
def evaluation_from_db(

    hospital_id: str = Query(min_length=1),

    medicine_id: str = Query(min_length=1)

):

    try:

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

        required_records = 15

        if len(results) < required_records:

            return {
                "status": "INSUFFICIENT_DATA",
                "dataSource": "ACTUAL_MONGODB_RECORDS",
                "hospitalId": hospital_id,
                "medicineId": medicine_id,
                "availableDailyRecords": len(results),
                "requiredDailyRecords": required_records,
                "message": (
                    "At least 15 actual daily records are required "
                    "for chronological model evaluation."
                )
            }

        history = [
            Consumption(
                date=date.fromisoformat(item["_id"]),
                quantity=int(item["quantity"])
            )
            for item in results
        ]

        # Validate consecutive dates.

        history = validate_history(history)

        # Chronological holdout:
        # First 70% for training, remaining 30% for testing.

        split_index = int(len(history) * 0.7)

        if split_index < 10 or len(history) - split_index < 3:

            return {
                "status": "INSUFFICIENT_DATA",
                "dataSource": "ACTUAL_MONGODB_RECORDS",
                "availableDailyRecords": len(history),
                "requiredDailyRecords": required_records,
                "message": "Not enough records for training and testing."
            }

        training_records = history[:split_index]
        testing_records = history[split_index:]

        training_df = create_features(training_records)

        training_df = training_df.dropna().copy()

        features = [
            "lag_1",
            "lag_2",
            "rolling_mean_3",
            "day_of_week"
        ]

        model = create_model()

        model.fit(
            training_df[features],
            training_df["quantity"]
        )

        actual_values = []
        predicted_values = []
        comparison = []

        # Walk-forward evaluation:
        # Each prediction uses only actual observations
        # available before that test date.

        observed_history = [
            item.quantity for item in training_records
        ]

        for item in testing_records:

            input_data = pd.DataFrame([{
                "lag_1": observed_history[-1],
                "lag_2": observed_history[-2],
                "rolling_mean_3": sum(observed_history[-3:]) / 3,
                "day_of_week": item.date.weekday()
            }])

            predicted = max(
                0,
                float(model.predict(input_data)[0])
            )

            actual = float(item.quantity)

            actual_values.append(actual)
            predicted_values.append(predicted)

            comparison.append({
                "date": item.date.isoformat(),
                "actualDemand": round(actual, 2),
                "predictedDemand": round(predicted, 2)
            })

            observed_history.append(actual)

        actual_series = pd.Series(actual_values)
        predicted_series = pd.Series(predicted_values)

        mae = float(
            (actual_series - predicted_series).abs().mean()
        )

        rmse = float(
            ((actual_series - predicted_series) ** 2).mean() ** 0.5
        )

        return {
            "status": "SUCCESS",
            "dataSource": "ACTUAL_MONGODB_RECORDS",
            "model": "Random Forest",
            "hospitalId": hospital_id,
            "medicineId": medicine_id,
            "evaluationMethod": "CHRONOLOGICAL_HOLDOUT",
            "totalHistoricalRecords": len(history),
            "trainingRecords": len(training_records),
            "testingRecords": len(testing_records),
            "mae": round(mae, 2),
            "rmse": round(rmse, 2),
            "comparison": comparison
        }

    except HTTPException as exc:

        if exc.status_code == 400:

            return {
                "status": "INSUFFICIENT_DATA",
                "dataSource": "ACTUAL_MONGODB_RECORDS",
                "message": exc.detail
            }

        raise

    except Exception:

        logger.exception("Model evaluation failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to evaluate the ML model."
        )