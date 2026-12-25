import text from './lessons.txt?raw'
import { rules, high, low, mean, indicators } from './analysis.mjs'
export const patterns: Record<string, string[]> = rules
export type Bar = [string, number, number, number, number, number, number?, number?]
export type Signal = [number, number, string, number, number | null, number | null, number | null]
export type Stocks = [string, string][]
export const chapters: string[] = []
export const lessons: {
  id: number
  chapter: number
  title: string
  key: string
  intro: string
  how: string
  risk: string
  quiz: string
  answer: string
}[] = []
for (const line of text.trim().split(/\r?\n/)) {
  if (line.startsWith('#')) chapters.push(line.slice(1))
  else {
    const [title, key, intro, how, risk, quiz, answer] = line.split('|')
    lessons.push({
      id: lessons.length + 1,
      chapter: chapters.length,
      title,
      key,
      intro,
      how,
      risk,
      quiz,
      answer,
    })
  }
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('learn.' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, x: unknown) {
  try {
    localStorage.setItem('learn.' + key, JSON.stringify(x))
    return true
  } catch {
    return false
  }
}
export async function load<T>(id: string): Promise<T> {
  const res = await fetch('./learning/' + id + '.json')
  if (!res.ok) throw Error('无法加载课程数据 ' + id)
  return res.json()
}
export const price = (n: number) => n.toFixed(3).replace(/(\.\d\d)0$/, '$1')
export const vol = (n: number) => (n / 10000).toFixed(1)
export function pct(n: number) {
  return (n > 0 ? '+' : '') + (n !== 0 && Math.abs(n) < 0.005 ? n.toFixed(5) : n.toFixed(2)) + '%'
}
export function groupBars(bars: Bar[], week: boolean) {
  const result: Bar[] = []
  let last = ''
  for (const [d, o, c, h, l, v] of bars) {
    const date = new Date(d)
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
    const key = week ? date.toISOString().slice(0, 10) : d.slice(0, 7)
    const prev = result.at(-1)
    if (key === last && prev) {
      prev[0] = d
      prev[2] = c
      prev[3] = Math.max(prev[3], h)
      prev[4] = Math.min(prev[4], l)
      prev[5] += v
    } else result.push([d, o, c, h, l, v])
    last = key
  }
  return result
}
export function reference(bars: Bar[], i: number, key: string) {
  const skip = ['recover', 'retest'].includes(key) ? 1 : 0
  const slice = bars.slice(i - 20 - skip, i - skip)
  if (['floor', 'recover', 'broken'].includes(key)) return { label: '前低', value: low(slice) }
  if (['w', 'm'].includes(key)) return { label: '中间价', value: bars[i - 10][2] }
  if (
    [
      'gap',
      'lowerGap',
      'bull',
      'bear',
      'bigUp',
      'bigDown',
      'doji',
      'upper',
      'lower',
      'hammer',
      'star',
      'full',
      'short',
      'engulf',
      'engulfDown',
      'morning',
      'three',
      'inside',
      'close',
    ].includes(key)
  )
    return { label: '昨收', value: bars[i - 1][2] }
  if (['ma', 'gold', 'dead', 'long', 'weak', 'pull', 'boll'].includes(key))
    return { label: 'MA20', value: mean(bars.slice(i - 19, i + 1), 2) }
  return { label: '前高', value: high(slice) }
}
export function explain(bars: Bar[], i: number, key: string) {
  const [, o, c, h, l, v] = bars[i],
    p = bars[i - 1][2],
    avg = mean(bars.slice(i - 5, i), 5)
  const { label, value } = reference(bars, i, key)
  const delta = c - value
  const same = '与' + label + '相同'
  const move = delta === 0 ? same : '比' + label + (delta > 0 ? '高 ' : '低 ') + price(Math.abs(delta)) + '。'
  const body = '开盘 ' + price(o) + '，收盘 ' + price(c) + '，实体长 ' + price(Math.abs(c - o)) + '。'
  const shadows = '上影长 ' + price(h - Math.max(o, c)) + '，下影长 ' + price(Math.min(o, c) - l) + '。'
  const before = bars[i - 61][2]
  const base =
    label === '昨收'
      ? ['对照昨天', '昨收 ' + price(p) + '，今天开盘相对昨收 ' + pct(100 * (o / p - 1)) + '。']
      : [
          '找到' + label,
          (label === 'MA20'
            ? '最近 20 个收盘的均值'
            : label === '中间价'
              ? '前第 10 日的收盘'
              : '此前 20 日的' + label) +
            '是 ' +
            price(value) +
            '。蓝色虚线标出这个位置。',
        ]
  const second = [
    '昨收' === label ? '量实体和影线' : '看收盘位置',
    label === '昨收'
      ? body + shadows
      : '收盘 ' + price(c) + '，' + move + ' 相对昨收 ' + pct(100 * (c / p - 1)) + '。',
  ]
  const width = h - l
  if (['bull', 'bear', 'bigUp', 'bigDown', 'full', 'doji', 'short'].includes(key)) {
    second[0] = '分开看两种变化'
    second[1] =
      '从开盘到收盘 ' +
      pct(100 * (c / o - 1)) +
      '，相对昨收 ' +
      pct(100 * (c / p - 1)) +
      '。实体占全天高低差的 ' +
      ((100 * Math.abs(c - o)) / width).toFixed(1) +
      '%。'
  }
  if (['upper', 'lower', 'star', 'hammer', 'highVol', 'lowVol'].includes(key)) {
    const upper = !['lower', 'hammer'].includes(key)
    const size = upper ? h - Math.max(o, c) : Math.min(o, c) - l
    second[0] = upper ? '量上影' : '量下影'
    second[1] =
      '影线长 ' +
      price(size) +
      '，占全天高低差的 ' +
      ((100 * size) / width).toFixed(1) +
      '%。实体长 ' +
      price(Math.abs(c - o)) +
      '。'
  }
  if (['inside', 'engulf', 'engulfDown', 'three', 'morning'].includes(key)) {
    const yesterday = bars[i - 1],
      mid = (bars[i - 2][1] + bars[i - 2][2]) / 2
    second[0] = '按时间从左往右读'
    second[1] =
      key === 'three'
        ? '三个收盘依次是 ' +
          bars
            .slice(i - 2, i + 1)
            .map((b) => price(b[2]))
            .join('、') +
          '。'
        : key === 'inside'
          ? '昨日范围 ' +
            price(yesterday[4]) +
            '～' +
            price(yesterday[3]) +
            '，今日缩至 ' +
            price(l) +
            '～' +
            price(h) +
            '。'
          : key === 'morning'
            ? '第一天实体中点 ' + price(mid) + '，昨日收 ' + price(p) + '，今日收 ' + price(c) + '。'
            : '昨日从 ' +
              price(yesterday[1]) +
              ' 到 ' +
              price(p) +
              '，今日从 ' +
              price(o) +
              ' 到 ' +
              price(c) +
              '。比较两个实体端点。'
  }
  if (['w', 'm', 'head', 'inverse', 'rising', 'range'].includes(key)) {
    const peak = key === 'head' || key === 'm'
    const n = key === 'rising' ? 5 : key === 'head' || key === 'inverse' ? 7 : 10
    const stop = i + Number(key === 'rising')
    const vals = Array.from({ length: n === 10 ? 2 : 3 }, (_, j) =>
      price((peak ? high : low)(bars.slice(stop - (j + 1) * n, stop - j * n))),
    ).reverse()
    second[0] = '核对分段极值'
    second[1] =
      '每 ' + n + ' 根分一段，各段' + (peak ? '最高' : '最低') + '价依次是 ' + vals.join('、') + '。'
    if (key === 'range') {
      const list = bars.slice(i - 19, i + 1)
      second[1] =
        '含今天的区间为 ' +
        price(low(list)) +
        '～' +
        price(high(list)) +
        '，宽度约 ' +
        ((high(list) / low(list) - 1) * 100).toFixed(2) +
        '%。'
    }
  }
  const keys: Record<string, string[]> = {
    gold: ['MA5', 'MA20'],
    dead: ['MA5', 'MA20'],
    long: ['MA5', 'MA10', 'MA20', 'MA60'],
    weak: ['MA5', 'MA10', 'MA20', 'MA60'],
    macd: ['DIF', 'DEA'],
    kdj: ['K', 'D', 'J'],
    rsi: ['RSI'],
    boll: ['上轨', 'MA20', '下轨'],
  }
  if (keys[key]) {
    const series: Record<string, number>[] = indicators(bars.slice(0, i + 1))
    second[0] = '读出指标变化'
    second[1] =
      keys[key]
        .map(
          (k) =>
            k +
            ' ' +
            (keys[key].length < 4 ? series[i - 1][k].toFixed(2) + ' → ' : '') +
            series[i][k].toFixed(2),
        )
        .join('，') +
      '。' +
      (keys[key].length < 4 ? '箭头从昨天指向今天。' : '')
  }
  return [
    base,
    second,
    [
      '比较成交量',
      '前五日均量 ' +
        vol(avg) +
        ' 万股，当日 ' +
        vol(v) +
        ' 万股，相当于均量的 ' +
        (v / avg).toFixed(2) +
        ' 倍。',
    ],
    [
      '放回趋势中',
      '截至前一天，过去 60 个交易日从 ' +
        price(before) +
        ' 到 ' +
        price(p) +
        '，变化 ' +
        pct(100 * (p / before - 1)) +
        '。' +
        body +
        shadows,
    ],
  ]
}
