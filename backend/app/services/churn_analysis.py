def get_churn_drivers(df):
    if df.empty:
        return []

    churned = df[df["churn"] == 1]
    if churned.empty:
        return []

    drivers = []

    if "products" in churned:
        drivers.append({
            "driver": "Number of Products",
            "description": "Customers with multiple products may need service review.",
            "affected_customers": int(
                (churned["products"] >= 3).sum()
            )
        })

    if "balance" in churned:
        drivers.append({
            "driver": "Account Balance",
            "description": "Review balance patterns among churned customers.",
            "affected_customers": int(
                (churned["balance"] == 0).sum()
            )
        })

    if "age" in churned:
        drivers.append({
            "driver": "Age Group",
            "description": "Review churn patterns across customer age groups.",
            "affected_customers": int(
                (churned["age"] < 30).sum()
            )
        })

    return sorted(
        drivers,
        key=lambda item: item["affected_customers"],
        reverse=True
    )[:3]


def get_quit_reasons(df):
    if df.empty or "exit_reason" not in df:
        return []

    churned = df[df["churn"] == 1]

    return (
        churned["exit_reason"]
        .fillna("Not Available")
        .value_counts()
        .rename_axis("reason")
        .reset_index(name="customers")
        .to_dict(orient="records")
    )
