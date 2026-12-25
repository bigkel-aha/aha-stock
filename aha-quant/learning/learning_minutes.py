"""Optional matching 5-minute teaching views and turnover from BaoStock."""
from learning_fetch import RAW, fetch
import socket
import baostock as bs
import json

if __name__ == '__main__':
    socket.setdefaulttimeout(15)
    RAW.mkdir(exist_ok=True,parents=True)
    print(fetch('sz.002821'))
    for attempt in range(4):
        if bs.login().error_code != '0':
            continue
        rs=bs.query_history_k_data_plus('sz.002821','date,time,open,close,high,low,volume',
            start_date='2024-09-18', end_date='2024-10-31',frequency='5',adjustflag='3')
        days={}
        while rs.error_code=='0' and rs.next():
            d,t,o,c,h,l,v=rs.get_row_data()
            if c:
                days.setdefault(d,[]).append([t[8:10]+':'+t[10:12],float(o),float(c),float(h),float(l),int(v)])
        valid={d:bars for d,bars in days.items() if len(bars)==48}
        print(len(valid),rs.error_code)
        if valid:
            (RAW/'minutes.json').write_text(json.dumps(valid),encoding='utf-8')
            break
