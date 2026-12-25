"""Fetch daily amount and turnover for the intraday teaching stock."""
import json
import socket
import time
from storage import MARKET_DATA

RAW = MARKET_DATA / 'learning'
END = '2026-12-08'
START = '2020-06-01'


def fetch(code):
    import baostock as bs
    file = RAW / (code + '.json')
    if file.exists():
        return code + ' cached'
    socket.setdefaulttimeout(18)
    for _ in range(2):
        try:
            if bs.login().error_code != '0':
                raise ValueError('login')
            rs = bs.query_history_k_data_plus(
                code, 'date,open,close,high,low,volume,amount,turn,tradestatus,adjustflag',
                start_date=START, end_date=END, frequency='d', adjustflag='1')
            data = []
            while rs.error_code == '0' and rs.next():
                d, o, c, h, l, v, a, t, status, flag = rs.get_row_data()
                if status != '1' or not v or float(v) <= 0:
                    continue
                if flag != '1' or (data and d <= data[-1][0]):
                    raise ValueError(d)
                data.append([d, *[round(float(x), 6) for x in (o,c,h,l)], int(v),
                             round(float(a)), float(t) if t else None])
            if rs.error_code != '0' or len(data) < 500 or data[-1][0] != END:
                raise ValueError((rs.error_code,len(data),data[-1:] ))
            file.write_text(json.dumps(data, separators=(',',':')), encoding='utf-8')
            return code + ' ' + str(len(data))
        except Exception as e:
            reason = str(e)
            time.sleep(1)
        finally:
            try:
                bs.logout()
            except Exception:
                pass
    return code + ' failed ' + reason


if __name__ == '__main__':
    RAW.mkdir(parents=True, exist_ok=True)
    print(fetch('sz.002821'))
