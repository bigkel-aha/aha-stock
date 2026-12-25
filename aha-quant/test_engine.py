from decimal import Decimal
from datetime import date, timedelta

from engine import Bar, Rules, Experiment, run, signals
import pytest


def case():
    def row(i, price, vol=100):
        return Bar(
            time=date(2025, 1, 1) + timedelta(days=i),
            open=price,
            high=price,
            low=price,
            close=price,
            volume=vol,
        )

    bars = [row(i, 9.8) for i in range(5)] + [row(5, 10, 200), row(6, 10.5), row(7, 10.3), row(8, 10.2)]
    return Experiment(
        symbol="DEMO",
        name="测试",
        source="合成样例",
        bars=bars,
        rules=Rules(window=5, rangePct=10, volumeRatio=2, hold=2, capital=10500, feeBps=0, slipBps=0),
    )


def test_gap_and_repeat():
    x = case()
    report = run(x)
    assert report == run(x)
    assert report["orders"][0]["buy"] == 10.5
    assert report["net"] == pytest.approx(-1.9048)
    assert report["equity"][-1]["value"] == 10300


def test_no_lookahead():
    x = case()
    assert signals(x.bars[:6], x.rules) == [5]
    assert signals(x.bars, x.rules) == [5]
    x.bars[5].close = Decimal("9.8")
    assert signals(x.bars, x.rules) == []


def test_blocked_entry():
    x = case()
    x.bars[6].volume = 0
    assert run(x)["orders"][0]["status"] == "次日不可买"


def test_insufficient_funds():
    x = case()
    x.rules.capital = 1000
    assert run(x)["orders"][0]["status"] == "资金不足"


def test_delayed_exit():
    x = case()
    x.bars[7].sellable = False
    assert run(x)["orders"][0]["sell"] == 10.2
    x.bars.pop()
    assert run(x)["orders"][0]["status"] == "延期卖出"


def test_costs():
    x = case()
    x.rules.feeBps = Decimal(10)
    order = run(x)["orders"][0]
    assert order["shares"] == 900
    assert order["fees"] == 18.72
    assert order["pnl"] == -198.72


def test_waiting():
    x = case()
    x.bars = x.bars[:6]
    assert run(x)["orders"][0]["status"] == "等待次日"


def test_duplicate_date():
    x = case()
    x.bars[1].time = x.bars[0].time
    with pytest.raises(ValueError):
        Experiment.model_validate(x.model_dump())
