from fastapi import APIRouter
from app.services.analytics import get_filtered_customers, get_kpi_summary

router = APIRouter()


@router.get("/summary")
def kpi_summary(
    state: str = None,
    gender: str = None,
    product: int = None,
    age_group: str = None
):
    df = get_filtered_customers(state, gender, product, age_group)
    return get_kpi_summary(df)
