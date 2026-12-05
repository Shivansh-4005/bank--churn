import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.dummy import DummyClassifier


FEATURES = [
    "age",
    "balance",
    "products",
    "tenure",
    "credit_score",
    "gender",
    "state"
]

NUMERIC_FEATURES = [
    "age",
    "balance",
    "products",
    "tenure",
    "credit_score"
]

CATEGORICAL_FEATURES = ["gender", "state"]


def retention_recommendation(row, probability):
    recommendations = []

    if probability >= 60:
        recommendations.append("Priority retention call")

    if pd.notna(row.get("balance")) and row["balance"] == 0:
        recommendations.append("Offer suitable account benefits")

    if pd.notna(row.get("products")) and row["products"] <= 1:
        recommendations.append("Explore relevant banking products")

    if pd.notna(row.get("credit_score")) and row["credit_score"] < 600:
        recommendations.append("Offer financial guidance")

    if pd.notna(row.get("tenure")) and row["tenure"] <= 2:
        recommendations.append("Provide new-customer engagement")

    if not recommendations:
        recommendations.append("Schedule a customer satisfaction check")

    return recommendations


def train_churn_model(df):
    required = FEATURES + ["churn"]
    missing = [column for column in required if column not in df.columns]

    if missing:
        raise ValueError("Missing columns: " + ", ".join(missing))

    data = df[required].copy()
    data["churn"] = pd.to_numeric(data["churn"], errors="coerce")
    data = data.dropna(subset=["churn"])
    data = data[data["churn"].isin([0, 1])]

    if len(data) < 10 or data["churn"].nunique() < 2:
        raise ValueError("At least 10 records and both churn classes are required")

    X = data[FEATURES]
    y = data["churn"].astype(int)

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "numeric",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="median"))
                ]),
                NUMERIC_FEATURES
            ),
            (
                "categorical",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="most_frequent")),
                    ("encoder", OneHotEncoder(handle_unknown="ignore"))
                ]),
                CATEGORICAL_FEATURES
            )
        ]
    )

    model = Pipeline([
        ("preprocessor", preprocessor),
        (
            "classifier",
            RandomForestClassifier(
                n_estimators=200,
                max_depth=6,
                min_samples_leaf=3,
                class_weight="balanced",
                random_state=42
            )
        )
    ])

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.25,
        random_state=42,
        stratify=y
    )

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)
    probabilities = model.predict_proba(X_test)[:, 1]

    metrics = {
        "accuracy": round(float(accuracy_score(y_test, predictions)) * 100, 2),
        "test_records": int(len(y_test)),
        "training_records": int(len(y_train)),
        "roc_auc": (
            round(float(roc_auc_score(y_test, probabilities)), 4)
            if y_test.nunique() == 2 else None
        )
    }

    return model, metrics


def get_customer_predictions(df):
    if df.empty:
        return {
            "model": "Random Forest",
            "data_label": "Demo-trained model",
            "total_customers": 0,
            "high_risk": 0,
            "medium_risk": 0,
            "low_risk": 0,
            "metrics": None,
            "predictions": []
        }

    model, metrics = train_churn_model(df)

    probabilities = model.predict_proba(df[FEATURES])[:, 1]

    results = []

    for position, (_, row) in enumerate(df.iterrows()):
        probability = float(probabilities[position]) * 100

        if probability >= 60:
            risk = "High"
        elif probability >= 30:
            risk = "Medium"
        else:
            risk = "Low"

        results.append({
            "customer_id": str(row["customer_id"]),
            "state": str(row["state"]),
            "age": int(row["age"]) if pd.notna(row["age"]) else None,
            "churn_probability": round(probability, 2),
            "risk_level": risk,
            "recommendations": retention_recommendation(row, probability)
        })

    results.sort(
        key=lambda item: item["churn_probability"],
        reverse=True
    )

    return {
        "model": "Random Forest Classifier",
        "data_label": "Demo-trained model; not validated for real banking use",
        "total_customers": len(results),
        "high_risk": sum(item["risk_level"] == "High" for item in results),
        "medium_risk": sum(item["risk_level"] == "Medium" for item in results),
        "low_risk": sum(item["risk_level"] == "Low" for item in results),
        "metrics": metrics,
        "predictions": results
    }

