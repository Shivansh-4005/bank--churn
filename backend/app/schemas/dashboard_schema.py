from pydantic import BaseModel
from typing import Optional


class DashboardFilters(BaseModel):
    state: Optional[str] = None
    gender: Optional[str] = None
    product: Optional[int] = None
    age_group: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
