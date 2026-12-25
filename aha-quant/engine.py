"""单标的日线实验。金额按分舍入，历史样本不连接交易账户。"""

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

import numpy as np
import pandas as pd
from pydantic import BaseModel, Field, model_validator


class Bar(BaseModel):
    time: date
    open: Decimal = Field(gt=0, le=1000000, decimal_places=4)
    high: Decimal = Field(gt=0, le=1000000, decimal_places=4)
    low: Decimal = Field(gt=0, le=1000000, decimal_places=4)
    close: Decimal = Field(gt=0, le=1000000, decimal_places=4)
    volume: int = Field(ge=0, le=10**15)
    buyable: bool = True
    sellable: bool = True

    @model_validator(mode="after")
    def check_prices(self):
        if not self.low <= min(self.open, self.close) <= max(self.open, self.close) <= self.high:
            raise ValueError("最高或最低价异常")
        return self


class Rules(BaseModel):
    window: int = Field(ge=5, le=120)
    rangePct: Decimal = Field(gt=0, le=200)
    volumeRatio: Decimal = Field(ge=0.1, le=20)
    hold: int = Field(ge=2, le=120)
    capital: int = Field(ge=1000, le=100000000)
    feeBps: Decimal = Field(ge=0, le=100)
    slipBps: Decimal = Field(ge=0, le=100)


class Experiment(BaseModel):
    symbol: str = Field(pattern=r"^[A-Za-z0-9_.-]{1,20}$")
    name: str = Field(min_length=1, max_length=40)
    source: Literal["合成样例", "本地 CSV"]
    bars: list[Bar] = Field(min_length=2, max_length=10000)
    rules: Rules

    @model_validator(mode="after")
    def check_time(self):
        if any(a.time >= b.time for a, b in zip(self.bars, self.bars[1:])):
            raise ValueError("日期须严格递增")
        if len(self.bars) <= self.rules.window:
            raise ValueError("数据不足，请缩短观察期")
        return self


def signals(bars, rules):
    # 所有比较基准在前一天截止。整数刻度避免刚好等于上限时误判。
    prices = pd.DataFrame(
        [[int(x.high * 10000), int(x.low * 10000), x.volume] for x in bars],
        columns=["high", "low", "volume"],
    )
    prior = prices.shift(1)
    high = prior.high.rolling(rules.window).max()
    low = prior.low.rolling(rules.window).min()
    volume = prior.volume.rolling(5).sum()
    selected = []
    for i in range(rules.window, len(bars)):
        h, l = int(high.iat[i]), int(low.iat[i])
        total = int(volume.iat[i])
        if (
            bars[i].close * 10000 > h
            and (h - l) * 100 < rules.rangePct * l
            and total > 0
            and bars[i].volume * 5 >= total * rules.volumeRatio
        ):
            selected.append(i)
    return selected


def money(n):
    return Decimal(n).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def run(request: Experiment):
    r, bars = request.rules, request.bars
    picks = set(signals(bars, r))
    fee, slip = r.feeBps / 10000, r.slipBps / 10000
    cash = Decimal(r.capital)
    pending = position = None
    orders, equity = [], []
    sessions = 0
    for i, bar in enumerate(bars):
        day = bar.time.isoformat()
        if pending is not None:
            price = money(bar.open * (1 + slip))
            if not bar.buyable or not bar.volume or not price:
                pending["status"] = "次日不可买"
            else:
                shares = int(cash / (price * 100 * (1 + fee))) * 100
                cost = price * shares
                if not shares:
                    pending["status"] = "资金不足"
                else:
                    cash -= cost + money(cost * fee)
                    pending.update(
                        status="持有中",
                        entry=day,
                        buy=float(price),
                        shares=shares,
                        fees=float(money(cost * fee)),
                    )
                    position, sessions = pending, 0
            pending = None

        if position is not None:
            if bar.volume:
                sessions += 1
            if sessions >= r.hold:
                if not bar.sellable or not bar.volume:
                    position["status"] = "延期卖出"
                else:
                    price = money(bar.close * (1 - slip))
                    proceeds = price * position["shares"]
                    cash += proceeds - money(proceeds * fee)
                    fees = Decimal(str(position["fees"])) + money(proceeds * fee)
                    basis = Decimal(str(position["buy"])) * position["shares"]
                    pnl = proceeds - basis - fees
                    position.update(
                        status="已平仓",
                        exit=day,
                        sell=float(price),
                        fees=float(fees),
                        pnl=float(pnl),
                        pct=round(float(pnl / basis * 100), 4),
                    )
                    position = None

        if i in picks:
            order = dict(signal=day, close=float(bar.close), status="等待次日")
            orders.append(order)
            if position is None:
                pending = order
            else:
                order["status"] = "持仓中跳过"

        value = cash + (bar.close * position["shares"] if position else 0)
        equity.append(dict(time=day, value=float(money(value))))

    assets = np.array([x["value"] for x in equity])
    closed = [x for x in orders if x.get("exit")]
    return dict(
        version="breakout-1",
        orders=orders,
        equity=equity,
        net=round((assets[-1] / r.capital - 1) * 100, 4),
        drawdown=round((assets / np.maximum.accumulate(assets) - 1).min() * 100, 4),
        closed=len(closed),
        winRate=round(sum(x["pnl"] > 0 for x in closed) / len(closed) * 100, 2) if closed else None,
    )
