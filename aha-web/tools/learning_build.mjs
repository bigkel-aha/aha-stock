import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { learningDir, marketData } from './storage.mjs'
import { rules, indicators, match, stage, start, end, periods } from '../src/features/learn/analysis.mjs'
const read = (p) => JSON.parse(readFileSync(join(marketData, p + '.json'), 'utf8'))
const write = (p, x) => writeFileSync(join(learningDir, p + '.json'), JSON.stringify(x))
const names = readFileSync(new URL('../../aha-quant/learning/learning.csv', import.meta.url), 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((line) => line.split(','))
const stocks = names.filter(([code]) => existsSync(join(marketData, 'learning-qq', code + '.json'))).slice(0, 196)
if (stocks.length !== 196 || stocks.slice(0, 4).some(([code], i) => code !== names[i][0]))
  throw Error('请先下载完整日线')
const minutes = read('learning/minutes')
const supplement = Object.fromEntries(read('learning/sz.002821').map((b) => [b[0], b.slice(6)]))
const registry = Object.fromEntries(Object.keys(rules).map((key) => [key, []]))
mkdirSync(learningDir, { recursive: true })
let total = 0
stocks.forEach(([code], id) => {
  const bars = read('learning-qq/' + code)
  const data = indicators(bars)
  if (bars.at(-1)[0] !== end) throw Error(code)
  for (let i = 0; i < bars.length; i++) {
    const [date, o, c, h, l, v] = bars[i]
    if ((i && date <= bars[i - 1][0]) || !(0 < l && l <= Math.min(o, c) && Math.max(o, c) <= h && v > 0))
      throw Error(code + ' ' + date)
    if (id === 2 && supplement[date]) bars[i].push(...supplement[date])
    if (date < start || i < 61) continue
    const row = [
      id,
      i,
      date,
      stage(bars, i),
      ...periods.map((n) => (bars[i + n] ? +(100 * (bars[i + n][2] / c - 1)).toFixed(6) : null)),
    ]
    for (const key of match(bars, data, i)) registry[key].push(row)
  }
  total += bars.length
  write(code, bars)
})
for (const [key, events] of Object.entries(registry)) {
  if (!events.some((r) => r[5] > 0) || !events.some((r) => r[5] < 0)) throw Error(key)
  write(key, events)
  console.log(key, events.length)
}
write('minutes', minutes)
write('stocks', stocks)
// Keep the initial lesson independent of the full cross-sectional event files.
const featured = { 54: '2024-09-27', 57: '2024-09-23', 68: '2026-04-30', 69: '2024-10-08' }
const taken = new Set()
const signalsPerDay = new Map()
for (const r of registry.breakout) signalsPerDay.set(r[2], (signalsPerDay.get(r[2]) || 0) + 1)
const samples = readFileSync(new URL('../src/features/learn/lessons.txt', import.meta.url), 'utf8')
  .trim()
  .split(/\r?\n/)
  .filter((l) => !l.startsWith('#'))
  .map((line, index) => {
    const id = index + 1,
      key = line.split('|')[1]
    const intraday = [54, 55, 56, 57, 69].includes(id)
    const target = { 41: 0, 67: 0, 68: 1, 69: 2, 70: 3 }[id] ?? (intraday || [20, 21].includes(id) ? 2 : id + 4)
    const rows = registry[key].filter((r) => {
      if (r[6] === null || taken.has(r[0] + '/' + r[1])) return false
      if (intraday && !(r[0] === 2 && minutes[r[2]])) return false
      if (featured[id] && r[2] !== featured[id]) return false
      if (id === 70 && signalsPerDay.get(r[2]) < 2) return false
      return true
    })
    const local = rows.filter((r) => r[0] === target)
    const pool = local.length || id >= 67 && id <= 70 ? local : rows
    if (id === 2) {
      const bars = read('learning-qq/' + stocks[target][0])
      const gapDown = local.filter(([, i]) => bars[i][2] < bars[i-1][2])
      if (gapDown.length) pool.splice(0, pool.length, ...gapDown)
    }
    if (!pool.length) throw Error('缺少课程样本 ' + id)
    const row = pool[pool.length - 1 - ((id * 7) % pool.length)]
    taken.add(row[0] + '/' + row[1])
    return { key, intraday, row }
  })
write('samples', samples)
console.log(total, stocks.length, Object.keys(registry).length)
