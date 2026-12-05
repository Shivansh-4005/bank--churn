from fastapi import APIRouter
from app.services.analytics import get_filtered_customers
from app.services.risk_calculation import state_risk_ranking

router = APIRouter()


@router.get("/risk")
def states_risk():
    return state_risk_ranking(get_filtered_customers())
