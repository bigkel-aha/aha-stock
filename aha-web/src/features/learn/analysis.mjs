export const periods = [1, 5, 10]
export const stages = ['下跌', '震荡', '上涨']
export const start = '2020-12-09',
  end = '2026-12-08'
export const rules = {
  bull: ['阳线', '收盘高于开盘，实体占全天振幅至少一半'],
  bear: ['阴线', '收盘低于开盘，实体占全天振幅至少一半'],
  upper: ['长上影', '上影占全天振幅至少一半'],
  lower: ['长下影', '下影占全天振幅至少一半'],
  doji: ['十字星', '实体不超过全天振幅的 10%'],
  bigUp: ['大阳线', '收盘比开盘高至少 4%'],
  bigDown: ['大阴线', '收盘比开盘低至少 4%'],
  hammer: ['锤形线', '前五日收盘走低，实体占振幅 10%～30%，下影至少两倍实体，上影不超过 10%'],
  star: ['射击之星', '前五日收盘走高，实体占振幅 10%～30%，上影至少两倍实体，下影不超过 10%'],
  full: ['光头阳线', '阳线收在最高价，实体占振幅至少七成'],
  short: ['小实体', '实体占振幅 10% 以上、25% 以下'],
  engulf: ['看涨吞没', '昨阴今阳，今天实体覆盖昨天实体'],
  engulfDown: ['看跌吞没', '昨阳今阴，今天实体覆盖昨天实体'],
  morning: ['启明星近似', '前天实体下跌超 2%，昨天小实体且收在前天实体中点下方，今天阳线收复中点'],
  three: ['三连阳走高', '连续三根阳线，收盘依次提高'],
  inside: ['内包线', '今日最高低于昨日最高，最低高于昨日最低'],
  surge: ['放量', '成交量达到前五日均量的 1.5 倍'],
  dry: ['缩量', '成交量低于前五日均量的 70%'],
  upVol: ['放量上涨', '收盘高于昨收 2% 以上，量达到前五日均量的 1.5 倍'],
  downVol: ['放量下跌', '收盘低于昨收 2% 以上，量达到前五日均量的 1.5 倍'],
  pull: ['缩量回调', '昨收在昨日 MA20 上方，今日下跌且量低于前五日均量的 70%'],
  stall: ['放量滞涨', '量达到前五日均量的 1.5 倍，收盘较昨收变化不足 1%'],
  quietUp: ['缩量上涨', '收盘高于昨收 1% 以上，量低于前五日均量的 70%'],
  quietDown: ['缩量下跌', '收盘低于昨收 1% 以上，量低于前五日均量的 70%'],
  ma: ['站上均线', '昨收不高于昨日 MA20，今收高于今日 MA20'],
  gold: ['均线金叉', 'MA5 从不高于 MA20 变为高于 MA20'],
  dead: ['均线死叉', 'MA5 从不低于 MA20 变为低于 MA20'],
  long: ['多头排列', 'MA5 > MA10 > MA20 > MA60'],
  weak: ['空头排列', 'MA5 < MA10 < MA20 < MA60'],
  floor: ['试探支撑', '最低触及或跌破前 20 日最低价，收盘回到它上方'],
  cap: ['试探压力', '最高触及前 20 日高点的 99% 以上，收盘未过前高'],
  rising: ['低点抬高', '最近三个连续五日窗口的最低价逐段抬高'],
  range: ['窄幅整理', '含当日在内 20 日最高比最低高不到 10%'],
  w: ['双底候选', '前 20 日分成两半，各段低点差小于 2%，中间价高于两底至少 3%，今日收过中间价'],
  m: ['双顶候选', '前 20 日分成两半，各段高点差小于 2%，中间价低于两顶至少 3%，今日收破中间价'],
  head: ['头肩顶候选', '此前三段各 7 日，中间高点比两侧至少高 3%，两肩差小于 3%，收盘跌破前 7 日低点'],
  inverse: ['头肩底候选', '此前三段各 7 日，中间低点比两侧至少低 3%，两肩差小于 3%，收盘超过前 7 日高点'],
  breakout: ['放量突破前高', '收盘超过前 20 日最高，量达到前五日均量的 1.5 倍'],
  fake: ['冲高回落', '最高越过前 20 日高点，但收盘低于该高点'],
  retest: ['突破后回踩', '昨日收过此前 20 日高点，今日最低触及该高点上下 1% 且收在其上'],
  broken: ['跌破前低', '收盘低于此前 20 日最低价'],
  recover: ['跌破后收复', '昨日收破此前 20 日低点，今日收回其上'],
  macd: ['MACD 上交叉', 'DIF 从不高于 DEA 到高于 DEA，参数 12、26、9'],
  kdj: ['KDJ 上交叉', 'K 从不高于 D 到高于 D，参数 9、3、3'],
  rsi: ['RSI 低位', '14 日 Wilder RSI 低于 30'],
  boll: ['越过布林上轨', '收盘超过 20 日均价加两倍总体标准差'],
  gap: ['高开', '开盘比昨收高 2% 以上'],
  close: ['尾部位置偏高', '收盘在全天振幅顶部 10% 内'],
  lowerGap: ['低开', '开盘比昨收低 2% 以上'],
  highVol: ['高位放量长上影', '此前 60 日涨幅至少 10%，上影占振幅一半以上，量达到前五日均量的 1.5 倍'],
  lowVol: ['低位放量长上影', '此前 60 日跌幅至少 10%，上影占振幅一半以上，量达到前五日均量的 1.5 倍'],
}

export function mean(a, k) {
  return a.reduce((s, b) => s + b[k], 0) / a.length
}
export const high = (a) => Math.max(...a.map((b) => b[3]))
export const low = (a) => Math.min(...a.map((b) => b[4]))
export function indicators(bars) {
  let fast = bars[0][2],
    slow = fast,
    DEA = 0,
    K = 50,
    D = 50,
    gain = 0,
    loss = 0
  return bars.map((b, i) => {
    const c = b[2],
      change = c - (bars[i - 1]?.[2] ?? c),
      win = (n) => bars.slice(Math.max(0, i + 1 - n), i + 1)
    const avg = (n) => mean(win(n), 2),
      MA20 = avg(20)
    const std = Math.sqrt(win(20).reduce((sum, x) => sum + (x[2] - MA20) ** 2, 0) / win(20).length)
    fast += (2 * (c - fast)) / 13
    slow += (2 * (c - slow)) / 27
    const DIF = fast - slow
    DEA += (DIF - DEA) / 5
    const l = low(win(9)),
      h = high(win(9)),
      rsv = h === l ? 50 : (100 * (c - l)) / (h - l)
    K += (rsv - K) / 3
    D += (K - D) / 3
    gain += (Math.max(change, 0) - gain) / Math.min(i || 1, 14)
    loss += (Math.max(-change, 0) - loss) / Math.min(i || 1, 14)
    return {
      MA5: avg(5),
      MA10: avg(10),
      MA20,
      MA60: avg(60),
      DIF,
      DEA,
      K,
      D,
      J: 3 * K - 2 * D,
      RSI: gain + loss ? (100 * gain) / (gain + loss) : 50,
      上轨: MA20 + 2 * std,
      下轨: MA20 - 2 * std,
    }
  })
}

export function stage(bars, i) {
  const ratio = bars[i - 1][2] / bars[i - 61][2]
  return ratio >= 1.1 ? 2 : ratio <= 0.9 ? 0 : 1
}
export function match(bars, series, i) {
  const [, o, c, h, l, v] = bars[i],
    [, a, p, ph, pl] = bars[i - 1],
    [, u, y] = bars[i - 2]
  const { MA5: f, MA10: t, MA20: m, MA60: s, DIF, DEA, K, D, RSI, 上轨 } = series[i],
    prev = series[i - 1]
  const before = (n, skip = 0) => bars.slice(i - skip - n, i - skip)
  const H = high(before(20)),
    L = low(before(20)),
    H1 = high(before(20, 1)),
    L1 = low(before(20, 1))
  const ratio = v / mean(before(5), 5),
    surge = ratio >= 1.5,
    dry = ratio < 0.7,
    r = c / p
  const width = h - l,
    body = Math.abs(o - c),
    up = h - Math.max(o, c),
    down = Math.min(o, c) - l
  const bull = c > o,
    bear = c < o,
    upper = width > 0 && up >= width * 0.5,
    trend = p - bars[i - 6][2]
  const small = body > width * 0.1 && body <= width * 0.3
  const x = before(10, 10),
    z = before(10),
    mid = bars[i - 10][2]
  const hi = high(x),
    hj = high(z),
    li = low(x),
    lj = low(z)
  const left = before(7, 14),
    center = before(7, 7),
    right = before(7)
  const condition = {
    bull: bull && body >= width * 0.5,
    bear: bear && body >= width * 0.5,
    upper,
    lower: width > 0 && down >= width * 0.5,
    doji: width > 0 && body <= width * 0.1,
    bigUp: c / o >= 1.04,
    bigDown: c / o <= 0.96,
    hammer: trend < 0 && small && down >= 2 * body && up <= 0.1 * width,
    star: trend > 0 && small && up >= 2 * body && down <= 0.1 * width,
    full: bull && c === h && body >= width * 0.7,
    short: body > width * 0.1 && body < width * 0.25,
    engulf: a > p && bull && o <= p && c >= a,
    engulfDown: a < p && bear && o >= p && c <= a,
    morning: y / u < 0.98 && Math.abs(a - p) <= 0.3 * (ph - pl) && p < (u + y) / 2 && bull && c > (u + y) / 2,
    three: y > u && p > a && bull && c > p && p > y,
    inside: h < ph && l > pl,
    surge,
    dry,
    upVol: surge && r > 1.02,
    downVol: surge && r < 0.98,
    pull: dry && c < p && p > prev.MA20,
    stall: surge && Math.abs(r - 1) < 0.01,
    quietUp: dry && r > 1.01,
    quietDown: dry && r < 0.99,
    ma: p <= prev.MA20 && c > m,
    gold: prev.MA5 <= prev.MA20 && f > m,
    dead: prev.MA5 >= prev.MA20 && f < m,
    long: f > t && t > m && m > s,
    weak: f < t && t < m && m < s,
    floor: l <= L && c > L,
    cap: h >= 0.99 * H && c <= H,
    rising: low(before(5, 9)) < low(before(5, 4)) && low(before(5, 4)) < Math.min(l, low(before(4))),
    range: Math.max(h, high(before(19))) / Math.min(l, low(before(19))) < 1.1,
    w: Math.abs(li / lj - 1) < 0.02 && mid >= Math.max(li, lj) * 1.03 && c > mid,
    m: Math.abs(hi / hj - 1) < 0.02 && mid <= Math.min(hi, hj) * 0.97 && c < mid,
    head:
      high(center) >= Math.max(high(left), high(right)) * 1.03 &&
      Math.abs(high(left) / high(right) - 1) < 0.03 &&
      c < low(right),
    inverse:
      low(center) <= Math.min(low(left), low(right)) * 0.97 &&
      Math.abs(low(left) / low(right) - 1) < 0.03 &&
      c > high(right),
    breakout: c > H && surge,
    fake: h > H && c < H,
    retest: p > H1 && Math.abs(l / H1 - 1) <= 0.01 && c > H1,
    broken: c < L,
    recover: p < L1 && c > L1,
    macd: DIF > DEA && prev.DIF <= prev.DEA,
    kdj: K > D && prev.K <= prev.D,
    rsi: RSI < 30,
    boll: c > 上轨,
    gap: o / p > 1.02,
    close: width > 0 && h - c <= width * 0.1,
    lowerGap: o / p < 0.98,
    highVol: stage(bars, i) === 2 && surge && upper,
    lowVol: stage(bars, i) === 0 && surge && upper,
  }
  return Object.keys(condition).filter((k) => condition[k])
}

export function selectEvents(events, period, from, to, mode) {
  const seen = new Map(),
    col = 4 + periods.indexOf(period)
  return events.filter((row) => {
    const [id, i, date] = row
    if (date < from || date > to || row[col] == null) return false
    if (seen.has(id) && (mode === 'first' || (mode === 'skip' && i <= seen.get(id) + period))) return false
    seen.set(id, i)
    return true
  })
}

export function tally(events, col) {
  let up = 0,
    down = 0
  for (const row of events) {
    if (row[col] > 0) up++
    if (row[col] < 0) down++
  }
  const n = events.length
  return { n, up, down, flat: n - up - down, rate: n ? ((100 * up) / n).toFixed(1) + '%' : '—' }
}
