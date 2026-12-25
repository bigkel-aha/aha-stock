"""仅用于界面和回归测试，日期为工作日序列，不代表交易日历。"""

import json
from pathlib import Path
from random import Random

import pandas as pd

folder = Path(__file__).resolve().parents[1] / "aha-server/aha-application/src/main/resources/samples"
folder.mkdir(parents=True, exist_ok=True)
symbols = {"600519": 1280, "300750": 232, "600036": 35, "002594": 91, "601318": 63, "000858": 113}
for index, (code, price) in enumerate(symbols.items()):
    rng = Random(131 + index)
    rows = []
    for i, day in enumerate(pd.bdate_range(end="2025-12-31", periods=270)):
        pulse = i in (32, 79, 130, 177, 228, 254)
        opening = round(price * (1 + rng.gauss(0, 0.003)), 2)
        price = round(opening * (1 + rng.gauss(-0.001 if i < 210 else 0.0004, 0.008)), 2)
        if pulse:
            price = round(max(x["high"] for x in rows[-20:]) * 1.012, 2)
        if i == 269:
            price = round(opening * (1.017 if index % 2 == 0 else 0.986), 2)
        rows.append(
            dict(
                time=day.date().isoformat(),
                open=opening,
                close=price,
                high=round(max(opening, price) * (1 + rng.uniform(0.001, 0.01)), 2),
                low=round(min(opening, price) * (1 - rng.uniform(0.001, 0.01)), 2),
                volume=rng.randint(4000000, 9200000) * (4 if pulse else 1),
                buyable=True,
                sellable=True,
            )
        )
    (folder / f"{code}.json").write_text(json.dumps(rows, separators=(",", ":")), encoding="utf-8")
