from fastapi import APIRouter
from app.services.analytics import get_filtered_customers, get_quality_report
from app.database import get_data_source

router = APIRouter()


@router.get("/")
def data_quality():
    report = get_quality_report(get_filtered_customers())
    report["data_source"] = get_data_source()
    return report
