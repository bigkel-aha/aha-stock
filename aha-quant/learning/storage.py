"""Data shared with the offline web course builder."""
import os
from pathlib import Path

MARKET_DATA = Path(os.environ.get("STOCK_STORAGE", "E:/StartBusiness/local-storage/aha-stock")) / "market-data"
