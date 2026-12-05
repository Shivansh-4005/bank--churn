from fastapi import APIRouter, HTTPException
from app.services.analytics import get_filtered_customers, get_churn_trend

router = APIRouter()


@router.get("/trend")
def churn_trend(state: str = None, gender: str = None):
    df = get_filtered_customers(state=state, gender=gender)
    return get_churn_trend(df)


@router.get("/risk")
def churn_risk():
    from app.services.risk_calculation import calculate_churn_risk
    return calculate_churn_risk(get_filtered_customers())


@router.get("/predictions")
def churn_predictions(
    state: str = None,
    gender: str = None,
    product: int = None,
    age_group: str = None
):
    from app.services.ml_prediction import get_customer_predictions

    df = get_filtered_customers(
        state=state,
        gender=gender,
        product=product,
        age_group=age_group
    )

    try:
        return get_customer_predictions(df)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
