import pandas as pd


def calculate_churn_risk(df):
    if df.empty:
        return {"risk_score": 0, "risk_level": "No Data"}

    churn_rate = float(df["churn"].mean() * 100)

    if churn_rate < 15:
        level = "Low"
    elif churn_rate < 30:
        level = "Medium"
    else:
        level = "High"

    return {
        "risk_score": round(churn_rate, 2),
        "risk_level": level
    }


def state_risk_ranking(df):
    if df.empty:
        return []

    result = (
        df.groupby("state")
        .agg(
            customers=("customer_id", "count"),
            churned=("churn", "sum")
        )
        .reset_index()
    )

    result["churn_rate"] = (
        result["churned"] / result["customers"] * 100
    ).round(2)

    return result.sort_values(
        "churn_rate", ascending=False
    ).to_dict(orient="records")
