from fastapi import APIRouter
from app.services.analytics import get_filtered_customers, get_dashboard_insights

router = APIRouter()


@router.get("/")
def dashboard_insights():
    return get_dashboard_insights(get_filtered_customers())
