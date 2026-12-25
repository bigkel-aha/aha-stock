"""Cache validated daily candles for the offline course builder."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import csv
import json
import time
import requests
from storage import MARKET_DATA

RAW = MARKET_DATA / 'learning-qq'
UNIVERSE = Path(__file__).with_name('learning.csv')
END = '2026-12-08'
START = '2020-06-01'
DATES = [START, '2022-08-31', '2024-10-31', END]
URL = 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get'


def fetch(pair):
    code, _ = pair
    symbol = code.replace('.', '')
    file = RAW / (code + '.json')
    if file.exists():
        return code + ' cached'
    data = {}
    with requests.Session() as session:
        for start,end in zip(DATES,DATES[1:]):
            for attempt in range(3):
                try:
                    time.sleep(.25 + attempt)
                    res = session.get(URL, params={'param':f'{symbol},day,{start},{end},640,hfq'},timeout=12)
                    d = res.json()['data'][symbol]
                    bars = d.get('hfqday') or d['day']
                    break
                except (ValueError, IndexError, TypeError, KeyError, requests.RequestException) as exc:
                    if attempt == 2:
                        return f'{symbol} error {exc}'
            if not bars or bars[0][0]!=start or bars[-1][0]!=end:
                return f'{symbol} skip boundaries {start}'
            for day, o,c,h,l,v,*_ in bars:
                bar = [day,float(o),float(c),float(h),float(l),round(float(v)*100)]
                if day in data and data[day] != bar:
                    return symbol + ' inconsistent'
                if not 0 < bar[4] <= min(bar[1:3]) <= max(bar[1:3]) <= bar[3]:
                    return symbol + ' invalid price'
                if bar[5]>0:
                    data[day] = bar
    rows = [data[k] for k in sorted(data)]
    if len(rows) < 1350 or rows[-1][0] != END:
        return symbol + ' insufficient'
    file.write_text(json.dumps(rows,separators=(',',':')), encoding='utf-8')
    return f'{symbol} {len(rows)}'


if __name__ == '__main__':
    RAW.mkdir(parents=True, exist_ok=True)
    with UNIVERSE.open(encoding='utf-8') as f:
        pairs = list(csv.reader(f))
    with ThreadPoolExecutor(4) as pool:
        for i in range(0,len(pairs),20):
            for result in pool.map(fetch,pairs[i:i+20]):
                print(result,flush=True)
            if sum((RAW / (c+'.json')).exists() for c,_ in pairs[:i+20]) >= 196:
                break
