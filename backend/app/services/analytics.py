
import pandas as pd
from app.database import load_customers
from app.services.risk_calculation import calculate_churn_risk, state_risk_ranking
from app.services.churn_analysis import get_churn_drivers, get_quit_reasons


def get_filtered_customers(
    state=None, gender=None, product=None, age_group=None
):
    df = load_customers()

    if state and state.lower() != "all":
        df = df[df["state"].str.lower() == state.lower()]

    if gender and gender.lower() != "all":
        df = df[df["gender"].str.lower() == gender.lower()]

    if product is not None:
        df = df[df["products"] == product]

    if age_group:
        groups = {
            "18-25": (18, 25),
            "26-35": (26, 35),
            "36-45": (36, 45),
            "46-60": (46, 60),
            "60+": (61, 120)
        }

        if age_group in groups:
            low, high = groups[age_group]
            df = df[df["age"].between(low, high)]

    return df


def get_kpi_summary(df):
    total = len(df)
    churned = int(df["churn"].sum()) if total else 0
    active = total - churned

    lost_balance = float(
        df.loc[df["churn"] == 1, "balance"].sum()
    )
    retained_balance = float(
        df.loc[df["churn"] == 0, "balance"].sum()
    )

    return {
        "total_customers": total,
        "churned_customers": churned,
        "active_customers": active,
        "churn_rate": round(churned / total * 100, 2) if total else 0,
        "total_balance_lost": round(lost_balance, 2),
        "retained_balance": round(retained_balance, 2),
        "estimated_annual_profit": round(retained_balance * 0.04, 2),
        "risk": calculate_churn_risk(df)
    }


def get_churn_trend(df):
    if df.empty:
        return []

    result = (
        df.groupby("open_year")
        .agg(
            customers=("customer_id", "count"),
            churned=("churn", "sum")
        )
        .reset_index()
        .sort_values("open_year")
    )

    return result.to_dict(orient="records")


def get_age_analysis(df):
    bins = [0, 25, 35, 45, 60, 120]
    labels = ["18-25", "26-35", "36-45", "46-60", "60+"]

    temp = df.copy()
    temp["age_group"] = pd.cut(
        temp["age"],
        bins=bins,
        labels=labels
    )

    return (
        temp.groupby("age_group", observed=False)
        .agg(
            customers=("customer_id", "count"),
            churned=("churn", "sum")
        )
        .reset_index()
        .to_dict(orient="records")
    )


def get_product_analysis(df):
    return (
        df.groupby("products")
        .agg(
            customers=("customer_id", "count"),
            churned=("churn", "sum")
        )
        .reset_index()
        .to_dict(orient="records")
    )


def get_gender_analysis(df):
    return (
        df.groupby("gender")
        .agg(
            customers=("customer_id", "count"),
            churned=("churn", "sum")
        )
        .reset_index()
        .to_dict(orient="records")
    )


def get_accounts_opened_closed(df):
    if df.empty:
        return []

    opened = (
        df.groupby("open_year")
        .size()
        .rename("opened")
        .reset_index()
        .rename(columns={"open_year": "year"})
    )

    closed_df = df[df["churn"] == 1].copy()

    closed_df["close_year"] = pd.to_numeric(
        closed_df["close_year"],
        errors="coerce"
    )

    closed = (
        closed_df.dropna(subset=["close_year"])
        .groupby("close_year")
        .size()
        .rename("closed")
        .reset_index()
        .rename(columns={"close_year": "year"})
    )

    result = (
        opened.merge(closed, on="year", how="outer")
        .fillna(0)
        .sort_values("year")
    )

    return result.to_dict(orient="records")


def get_dashboard_insights(df):
    return {
        "state_risk": state_risk_ranking(df),
        "top_churn_drivers": get_churn_drivers(df),
        "quit_reasons": get_quit_reasons(df),
        "age_analysis": get_age_analysis(df),
        "product_analysis": get_product_analysis(df),
        "gender_analysis": get_gender_analysis(df),
        "accounts_opened_closed": get_accounts_opened_closed(df),
        "churn_trend": get_churn_trend(df)
    }


def get_quality_report(df):
    total = len(df)
    missing = df.isnull().sum().to_dict()

    return {
        "total_rows": total,
        "total_columns": len(df.columns),
        "duplicate_rows": int(df.duplicated().sum()),
        "missing_values": {
            key: int(value)
            for key, value in missing.items()
        },
        "data_source": "Loaded dataset" if total else "No data"
    }
