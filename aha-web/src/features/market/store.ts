import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../../api/stock'

export type Bar = {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  buyable: boolean
  sellable: boolean
}
export type Stock = { symbol: string; name: string; source: string; bars: Bar[] }
export type Rules = {
  window: number
  rangePct: number
  volumeRatio: number
  hold: number
  capital: number
  feeBps: number
  slipBps: number
}
export type Order = {
  signal: string
  status: string
  entry?: string
  exit?: string
  buy?: number
  sell?: number
  shares?: number
  fees?: number
  pnl?: number
  close: number
  pct?: number
}
export type Summary = {
  id: string
  name: string
  symbol: string
  source: string
  net: number
  created: string
}
export type Report = {
  summary: Summary
  input: Stock & { rules: Rules }
  result: {
    net: number
    closed: number
    drawdown: number
    winRate: number | null
    orders: Order[]
    equity: { time: string; value: number }[]
  }
}
export const defaults: Rules = {
  window: 20,
  rangePct: 10,
  volumeRatio: 2,
  hold: 10,
  capital: 500000,
  feeBps: 5,
  slipBps: 2,
}
export function pct(x: number) {
  return (x > 0 ? '+' : '') + x.toFixed(2) + '%'
}
export const price = (x: number) =>
  x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
export const last = (s: Stock) => s.bars[s.bars.length - 1]
export function change(s: Stock) {
  return 100 * (last(s).close / s.bars.at(-2)!.close - 1)
}
export function trend(s: Stock) {
  const v = s.bars.slice(-35).map((b) => b.close)
  const min = Math.min(...v),
    range = Math.max(...v) - min || 1
  return v.map((n, i) => [(i * 62) / (v.length - 1), 24 - (22 * (n - min)) / range].join(',')).join(' ')
}
export const useMarket = defineStore('market', () => {
  const items = ref<Stock[]>([]),
    selected = ref(''),
    report = ref<Report>(),
    rules = ref({ ...defaults })
  const current = computed(() => items.value.find((x) => x.symbol === selected.value))
  const favorites = ref<string[]>(
    JSON.parse(localStorage.getItem('aha.stock.stars') || '["600519","300750","600036"]'),
  )
  function star(code: string) {
    const list = favorites.value
    if (list.includes(code)) list.splice(list.indexOf(code), 1)
    else list.push(code)
    localStorage.setItem('aha.stock.stars', JSON.stringify(list))
  }
  function choose(s: Stock) {
    report.value = undefined
    selected.value = s.symbol
    localStorage.setItem('aha.stock.selected', s.symbol)
  }
  async function init() {
    const data = await api<{ items: { name: string; symbol: string }[]; source: string }>('market')
    items.value = await Promise.all(
      data.items.map(async (s) => ({
        ...s,
        source: data.source,
        bars: await api<Bar[]>('market/' + s.symbol),
      })),
    )
    choose(items.value.find((s) => s.symbol === localStorage.getItem('aha.stock.selected')) || items.value[0])
  }
  return { items, selected, current, report, rules, favorites, star, choose, init }
})
