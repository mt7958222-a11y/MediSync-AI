from datetime import date, timedelta

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from pymongo import MongoClient
from sklearn.ensemble import RandomForestRegressor
import pandas as pd


# MongoDB
MONGO_URI = "mongodb://localhost:27017/medisync"

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
db = client["medisync"]
consumption_collection = db["consumption_records"]


# FastAPI
app = FastAPI(
    title="MediSync AI - ML Service",
    description="Medicine demand forecasting",
    version="1.0.0"
)


# Request Models
class Consumption(BaseModel):
    date: date
    quantity: int


class ForecastRequest(BaseModel):
    history: list[Consumption]
    forecast_days: int = 7


# Home
@app.get("/")
def home():
    return {
        "message": "MediSync AI ML Service is running",
        "status": "ACTIVE"
    }


# Health
@app.get("/health")
def health():
    return {
        "status": "UP",
        "service": "MediSync AI ML"
    }


# MongoDB Connection
@app.get("/db-check")
def db_check():
    try:
        client.admin.command("ping")

        total_records = consumption_collection.count_documents({})

        return {
            "status": "CONNECTED",
            "database": "medisync",
            "collection": "consumption_records",
            "totalRecords": total_records
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Actual Data Summary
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

        return {
            "status": "SUCCESS",
            "dataType": "ACTUAL",
            "dailyRecords": len(results),
            "records": [
                {
                    "hospitalId": item["_id"]["hospitalId"],
                    "medicineId": item["_id"]["medicineId"],
                    "date": item["_id"]["date"],
                    "quantityUsed": item["totalQuantity"],
                    "sourceRecords": item["recordCount"]
                }
                for item in results
            ]
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Random Forest Forecast
@app.post("/forecast")
def forecast(request: ForecastRequest):

    if len(request.history) < 10:
        raise HTTPException(
            status_code=400,
            detail="At least 10 historical records are required."
        )

    if not 1 <= request.forecast_days <= 30:
        raise HTTPException(
            status_code=400,
            detail="forecast_days must be between 1 and 30."
        )

    records = sorted(request.history, key=lambda x: x.date)

    if len({r.date for r in records}) != len(records):
        raise HTTPException(
            status_code=400,
            detail="Duplicate dates are not allowed."
        )

    if any(r.quantity < 0 for r in records):
        raise HTTPException(
            status_code=400,
            detail="Consumption quantity cannot be negative."
        )

    df = pd.DataFrame([
        {"date": r.date, "quantity": r.quantity}
        for r in records
    ])

    df = df.sort_values("date").reset_index(drop=True)

    if any(
        (df["date"].iloc[i] - df["date"].iloc[i - 1]).days != 1
        for i in range(1, len(df))
    ):
        raise HTTPException(
            status_code=400,
            detail="Provide consecutive daily records without missing dates."
        )

    df["lag_1"] = df["quantity"].shift(1)
    df["lag_2"] = df["quantity"].shift(2)
    df["rolling_mean_3"] = df["quantity"].shift(1).rolling(3).mean()
    df["day_of_week"] = pd.to_datetime(df["date"]).dt.dayofweek

    training = df.dropna()

    features = [
        "lag_1",
        "lag_2",
        "rolling_mean_3",
        "day_of_week"
    ]

    model = RandomForestRegressor(
        n_estimators=100,
        random_state=42
    )

    model.fit(training[features], training["quantity"])

    history = df["quantity"].tolist()
    last_date = df["date"].iloc[-1]

    predictions = []

    for _ in range(request.forecast_days):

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
        "forecastDays": request.forecast_days,
        "predictions": predictions,
        "trainingRecords": len(training)
    }
    # Forecast Using Actual MongoDB Data
@app.get("/forecast-from-db")
def forecast_from_db(
    hospital_id: str,
    medicine_id: str,
    forecast_days: int = 7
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
                "message": "At least 10 actual daily records are required for forecasting."
            }

        history = [
            Consumption(
                date=date.fromisoformat(item["_id"]),
                quantity=int(item["quantity"])
            )
            for item in results
        ]

        request = ForecastRequest(
            history=history,
            forecast_days=forecast_days
        )

        result = forecast(request)

        return {
            "status": "SUCCESS",
            "dataSource": "ACTUAL_MONGODB_RECORDS",
            "hospitalId": hospital_id,
            "medicineId": medicine_id,
            "forecast": result
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )