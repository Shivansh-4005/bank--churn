from fastapi import APIRouter
from app.services.analytics import get_filtered_customers

router = APIRouter()


@router.get("/")
def customers(
    state: str = None,
    gender: str = None,
    product: int = None,
    age_group: str = None,
    limit: int = 100,
    offset: int = 0
):
    df = get_filtered_customers(state, gender, product, age_group)
    total = len(df)

    records = df.iloc[offset:offset + min(limit, 500)]
    records = records.astype(object).where(records.notna(), None)

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "customers": records.to_dict(orient="records")
    }


@router.get("/filters")
def customer_filters():
    df = get_filtered_customers()

    return {
        "states": sorted(df["state"].dropna().unique().tolist()),
        "genders": sorted(df["gender"].dropna().unique().tolist()),
        "products": sorted(
            int(x) for x in df["products"].dropna().unique()
        ),
        "age_groups": ["18-25", "26-35", "36-45", "46-60", "60+"]
    }
