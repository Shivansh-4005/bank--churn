from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import kpi, customers, churn, states, insights, data_quality

app = FastAPI(
    title="Netons Bank Churn Analysis",
    description="Indian Bank Customer Churn Analytics API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(kpi.router, prefix="/api/kpi", tags=["KPIs"])
app.include_router(customers.router, prefix="/api/customers", tags=["Customers"])
app.include_router(churn.router, prefix="/api/churn", tags=["Churn Analysis"])
app.include_router(states.router, prefix="/api/states", tags=["State Analysis"])
app.include_router(insights.router, prefix="/api/insights", tags=["Insights"])
app.include_router(data_quality.router, prefix="/api/data-quality", tags=["Data Quality"])


@app.get("/")
def home():
    return {
        "message": "Netons Bank Churn Analysis API is running!",
        "status": "success",
        "docs": "/docs"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
