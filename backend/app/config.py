from pathlib import Path
from dotenv import load_dotenv
import os

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

DATA_FILE = Path(
    os.getenv(
        "DATA_FILE",
        str(PROJECT_ROOT / "data" / "raw" / "bank_churn_raw.csv")
    )
)

APP_NAME = "Netons Bank Churn Analysis"
API_VERSION = "1.0.0"
