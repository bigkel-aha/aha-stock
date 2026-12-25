<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch, computed } from 'vue'
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  createSeriesMarkers,
  type IChartApi,
  type Time,
  type SeriesMarker,
} from 'lightweight-charts'
import { Maximize2, Minimize2, RotateCcw } from 'lucide-vue-next'
import { price, type Bar, type Order } from '../features/market/store'
const props = defineProps<{ bars: Bar[]; orders?: Order[] }>()
const host = ref<HTMLDivElement>(),
  expanded = ref(false),
  period = ref(120),
  vol = ref(true),
  candle = ref(true)
const periods = [
  { label: '1月', n: 22 },
  { label: '3月', n: 65 },
  { label: '6月', n: 120 },
  { label: '1年', n: 250 },
  { label: '全部', n: 0 },
]
const lines = ref([
  { n: 5, color: '#ed9f1c', on: true },
  { n: 10, color: '#8753dc', on: true },
  { n: 20, color: '#267ee9', on: true },
])
let chart: IChartApi
let observer: ResizeObserver
const index = ref(-1)
const cursor = computed(() => (index.value < 0 ? props.bars.length - 1 : index.value))
const bar = computed(() => props.bars[cursor.value] || props.bars.at(-1)!)
function average(n: number, i: number) {
  return props.bars.slice(i + 1 - n, i + 1).reduce((s, b) => s + b.close, 0) / n
}
function reset() {
  const n = props.bars.length
  chart.timeScale().setVisibleLogicalRange({ from: Math.max(-0.5, n - (period.value || n) - 0.5), to: n + 2 })
}
function draw() {
  index.value = -1
  chart?.remove()
  chart = createChart(host.value!, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: '#fff' },
      textColor: '#77849a',
      fontSize: 11,
      fontFamily: 'Arial',
    },
    grid: { vertLines: { color: '#f2f4f8' }, horzLines: { color: '#edf0f5' } },
    timeScale: { borderColor: '#edf0f5', minBarSpacing: 0.05, fixLeftEdge: true },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.07, bottom: vol.value ? 0.27 : 0.07 } },
    localization: { locale: 'zh-CN', dateFormat: 'yyyy-MM-dd' },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { style: LineStyle.Dashed },
      horzLine: { style: LineStyle.Dashed },
    },
  })
  const red = '#ed4654',
    green = '#08a27c'
  const main = candle.value
    ? chart.addSeries(CandlestickSeries, {
        upColor: red,
        downColor: green,
        wickUpColor: red,
        wickDownColor: green,
        borderVisible: false,
      })
    : chart.addSeries(LineSeries, { color: '#2857ed', lineWidth: 2 })
  const data = props.bars.map((b) => ({ ...b, value: b.close }))
  main.setData(data)
  const markers: SeriesMarker<Time>[] = []
  for (const o of props.orders || []) {
    if (o.entry)
      markers.push({ time: o.entry, position: 'belowBar', color: '#2857ed', shape: 'arrowUp', text: '买' })
    if (o.exit)
      markers.push({ time: o.exit, position: 'aboveBar', color: '#e28110', shape: 'arrowDown', text: '卖' })
  }
  if (markers.length) createSeriesMarkers(main, markers)
  for (const l of lines.value.filter((x) => x.on)) {
    const line = chart.addSeries(LineSeries, {
      color: l.color,
      lineWidth: 1,
      lastValueVisible: false,
      priceLineVisible: false,
      crosshairMarkerVisible: false,
    })
    line.setData(data.slice(l.n - 1).map((b, i) => ({ time: b.time, value: average(l.n, i + l.n - 1) })))
  }
  if (vol.value) {
    const hist = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    })
    hist.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
    hist.setData(
      data.map((b) => ({ time: b.time, value: b.volume, color: b.close >= b.open ? '#f6949a' : '#6acbb4' })),
    )
  }
  chart.subscribeCrosshairMove((p) => {
    index.value = p.time ? props.bars.findIndex((b) => b.time === p.time) : -1
  })
  reset()
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') expanded.value = false
}
onMounted(() => {
  draw()
  // 窗口变窄后仍保留选中的观察范围。
  observer = new ResizeObserver(reset)
  observer.observe(host.value!)
  window.addEventListener('keydown', key)
})
watch(() => [props.bars, props.orders, vol.value, candle.value, lines.value.map((l) => l.on)], draw)
watch(period, reset)
onBeforeUnmount(() => {
  observer.disconnect()
  chart.remove()
  window.removeEventListener('keydown', key)
})
</script>
<template>
  <div class="chart" :class="{ expanded }">
    <div class="controls row">
      <div class="segments">
        <button :class="{ active: candle }" @click="candle = true">日 K</button
        ><button :class="{ active: !candle }" @click="candle = false">收盘线</button>
      </div>
      <div class="periods">
        <button v-for="p in periods" :key="p.n" :class="{ active: period === p.n }" @click="period = p.n">
          {{ p.label }}
        </button>
      </div>
      <button title="恢复区间" class="icon push" @click="reset"><RotateCcw /></button>
      <button title="切换全屏图表" class="icon" @click="expanded = !expanded">
        <Minimize2 v-if="expanded" /><Maximize2 v-else />
      </button>
    </div>
    <div class="legend row">
      <span>{{ bar.time }}</span
      ><span
        >开 <b>{{ price(bar.open) }}</b></span
      ><span
        >高 <b>{{ price(bar.high) }}</b></span
      ><span
        >低 <b>{{ price(bar.low) }}</b></span
      ><span
        >收 <b>{{ price(bar.close) }}</b></span
      >
    </div>
    <div class="averages row">
      <button
        v-for="l in lines"
        :key="l.n"
        @click="l.on = !l.on"
        :style="{ color: l.on ? l.color : '#aab3c4' }"
      >
        <i :style="{ background: 'currentColor' }"></i>MA{{ l.n }}
        {{ l.on && cursor >= l.n - 1 ? average(l.n, cursor).toFixed(2) : '' }}
      </button>
      <button @click="vol = !vol" :class="{ muted: !vol }">
        VOL {{ vol ? (bar.volume / 10000).toFixed(1) + '万' : '' }}
      </button>
    </div>
    <div class="plot" ref="host"></div>
  </div>
</template>
