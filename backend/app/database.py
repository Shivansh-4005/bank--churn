
import numpy as np
import pandas as pd
from app.config import DATA_FILE


def create_demo_data(rows=200):
    """Creates demo data when the real CSV dataset is not available."""
    rng = np.random.default_rng(42)

    states = [
        "Uttar Pradesh", "Maharashtra", "Delhi", "Gujarat",
        "Rajasthan", "Karnataka", "Tamil Nadu", "West Bengal",
        "Madhya Pradesh", "Punjab", "Haryana", "Bihar"
    ]

    data = pd.DataFrame({
        "customer_id": range(1, rows + 1),
        "state": rng.choice(states, rows),
        "gender": rng.choice(["Male", "Female"], rows),
        "age": rng.integers(18, 75, rows),
        "balance": rng.integers(5000, 500000, rows),
        "products": rng.integers(1, 5, rows),
        "churn": rng.choice([0, 1], rows, p=[0.78, 0.22]),
        "tenure": rng.integers(0, 11, rows),
        "credit_score": rng.integers(300, 851, rows),
        "open_year": rng.integers(2017, 2027, rows),
        "exit_reason": rng.choice(
            ["High Charges", "Poor Service", "Better Offers", "Other"],
            rows
        )
    })

    data["close_year"] = np.where(
        data["churn"] == 1,
        data["open_year"] + rng.integers(0, 4, rows),
        np.nan
    )

    return data


def normalize_columns(df):
    """Maps common bank dataset column names to standard names."""
    df = df.copy()

    df.columns = [
        str(col).strip().lower().replace(" ", "_")
        for col in df.columns
    ]

    aliases = {
        "customer_id": ["customerid", "customer_id", "id"],
        "state": ["state", "geography", "location"],
        "gender": ["gender", "sex"],
        "age": ["age"],
        "balance": ["balance", "account_balance"],
        "products": ["products", "numofproducts", "num_of_products"],
        "churn": ["churn", "exited", "is_churned"],
        "tenure": ["tenure", "years_with_bank"],
        "credit_score": ["creditscore", "credit_score"],
        "open_year": ["open_year", "joining_year", "year_opened"],
        "close_year": ["close_year", "closing_year", "year_closed"],
        "exit_reason": ["exit_reason", "quit_reason", "churn_reason"]
    }

    rename = {}

    for standard, choices in aliases.items():
        for choice in choices:
            if choice in df.columns:
                rename[choice] = standard
                break

    return df.rename(columns=rename)


def load_customers():
    """Loads CSV data or uses demo data if CSV is empty or unavailable."""

    if DATA_FILE.exists() and DATA_FILE.stat().st_size > 0:
        try:
            df = pd.read_csv(DATA_FILE)
            df = normalize_columns(df)

            if df.empty:
                df = create_demo_data()

        except pd.errors.EmptyDataError:
            df = create_demo_data()

    else:
        df = create_demo_data()

    defaults = {
        "customer_id": range(1, len(df) + 1),
        "state": "Unknown",
        "gender": "Unknown",
        "age": 35,
        "balance": 0,
        "products": 1,
        "churn": 0,
        "tenure": 0,
        "credit_score": 650,
        "open_year": 2020,
        "close_year": np.nan,
        "exit_reason": "Not Available"
    }

    for column, default in defaults.items():
        if column not in df.columns:
            df[column] = default

    df["churn"] = df["churn"].replace({
        True: 1,
        False: 0,
        "Yes": 1,
        "No": 0,
        "yes": 1,
        "no": 0,
        "Exited": 1,
        "Retained": 0
    })

    df["churn"] = pd.to_numeric(
        df["churn"], errors="coerce"
    ).fillna(0).astype(int).clip(0, 1)

    for column in [
        "age", "balance", "products", "tenure",
        "credit_score", "open_year"
    ]:
        df[column] = pd.to_numeric(
            df[column], errors="coerce"
        ).fillna(0)

    df["state"] = df["state"].fillna("Unknown").astype(str)
    df["gender"] = df["gender"].fillna("Unknown").astype(str)

    return df


def get_data_source():
    """Returns the active data source."""

    if DATA_FILE.exists() and DATA_FILE.stat().st_size > 0:
        return "CSV dataset"

    return "Demo data"

