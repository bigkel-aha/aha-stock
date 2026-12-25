<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { high, low, mean, indicators } from './analysis.mjs'
import { type Bar, price, vol, reference } from './model'
const props = withDefaults(
  defineProps<{
    bars: Bar[]
    index: number
    future?: number
    pattern?: string
    step?: number
    simple?: boolean
  }>(),
  { future: 0, pattern: '', step: 0 },
)
const wrap = ref<HTMLElement>(),
  width = ref(520),
  cursor = ref(-1)
let observer: ResizeObserver
onMounted(() => {
  observer = new ResizeObserver(([e]) => (width.value = Math.max(210, Math.floor(e.contentRect.width))))
  observer.observe(wrap.value!)
})
onUnmounted(() => observer?.disconnect())
const ma = ['MA5', 'MA10', 'MA20', 'MA60'],
  colors: Record<string, string> = {
    MA5: '#d48a0c',
    MA10: '#8b5ad6',
    MA20: '#2364ce',
    MA60: '#52657f',
    上轨: '#ac5681',
    下轨: '#ac5681',
    DIF: '#2364ce',
    DEA: '#d48a0c',
    K: '#2364ce',
    D: '#d48a0c',
    J: '#9762ca',
    RSI: '#2364ce',
  }
const active = ref<string[]>([])
watch(
  () => props.pattern,
  (k) => {
    active.value = ['gold', 'dead', 'ma', 'pull'].includes(k)
      ? ['MA5', 'MA20']
      : ['long', 'weak'].includes(k)
        ? [...ma]
        : k === 'boll'
          ? ['上轨', 'MA20', '下轨']
          : []
  },
  { immediate: true },
)
function toggle(key: string) {
  active.value = active.value.includes(key) ? active.value.filter((x) => x !== key) : [...active.value, key]
}
const extra = computed(
  () =>
    (({ macd: ['DIF', 'DEA'], kdj: ['K', 'D', 'J'], rsi: ['RSI'] }) as Record<string, string[]>)[
      props.pattern
    ] ?? [],
)
const span = ref(30)
const start = computed(() => Math.max(0, props.index - (props.simple ? 47 : span.value - 1)))
const visible = computed(() => props.bars.slice(start.value, props.index + props.future + 1))
const metrics = computed<Record<string, number>[]>(() =>
  indicators(props.bars.slice(0, props.index + props.future + 1)).slice(start.value),
)
watch(visible, () => (cursor.value = -1))
const point = computed(() =>
  cursor.value < 0 ? visible.value.length - 1 : Math.min(cursor.value, visible.value.length - 1),
)
const selected = computed(() => visible.value[point.value])
const top = 32,
  bottom = computed(() => (props.simple ? 139 : 188)),
  base = computed(() => bottom.value + 82)
const stepX = computed(() => (width.value - 59) / visible.value.length)
const x = (i: number) => 7 + (i + 0.5) * stepX.value
const w = computed(() => Math.max(1, stepX.value * 0.62))
const at = computed(() => props.index - start.value)
const guide = computed(() => (props.simple ? undefined : reference(props.bars, props.index, props.pattern)))
const bounds = computed(() => {
  const list = metrics.value.flatMap((s) => active.value.map((k) => s[k]))
  const max = Math.max(high(visible.value), guide.value?.value ?? -Infinity, ...list)
  const min = Math.min(low(visible.value), guide.value?.value ?? Infinity, ...list)
  return { max, min, diff: max - min || 1 }
})
const y = (v: number) => top + ((bounds.value.max - v) / bounds.value.diff) * (bottom.value - top)
const maxVol = computed(() => Math.max(...visible.value.map((b) => b[5]), 1))
const vy = (n: number) => base.value - (n / maxVol.value) * 55
const avg = computed(() => mean(props.bars.slice(props.index - 5, props.index), 5))
const lines = computed(() => {
  const values = metrics.value.flatMap((s) => extra.value.map((k) => s[k]))
  const min = Math.min(...values, 0),
    max = Math.max(...values, 1)
  return [...active.value, ...extra.value].map((k) => ({
    key: k,
    points: metrics.value
      .map((s, i) =>
        [x(i), extra.value.includes(k) ? base.value + 25 + (55 * (max - s[k])) / (max - min) : y(s[k])].join(
          ',',
        ),
      )
      .join(' '),
  }))
})
const dots = computed(() => {
  if (!guide.value || !props.step) return []
  const a = visible.value.findIndex((b) => b[3] === guide.value?.value || b[4] === guide.value?.value)
  return [
    [x(a >= 0 && a < at.value ? a : Math.max(0, at.value - 10)), y(guide.value.value)],
    [x(at.value), y(props.bars[props.index][2])],
    [x(at.value), vy(props.bars[props.index][5])],
  ]
})
const trend = computed(() => {
  const b = visible.value.slice(at.value - 14, at.value + 1)
  return [0, 5, 10]
    .map((offset) => {
      const sub = b.slice(offset, offset + 5),
        v = low(sub)
      return [x(at.value - 14 + offset + sub.findIndex((r) => r[4] === v)), y(v)].join(',')
    })
    .join(' ')
})
function inspect(e: PointerEvent) {
  if (e.pointerType === 'touch' && e.type === 'pointermove' && !e.buttons) return
  cursor.value = Math.min(
    visible.value.length - 1,
    Math.max(0, Math.floor((e.clientX - wrap.value!.getBoundingClientRect().left - 7) / stepX.value)),
  )
}
function shift(n: number) {
  cursor.value = Math.min(visible.value.length - 1, Math.max(0, point.value + n))
}
const color = (b: Bar) => (b[2] >= b[1] ? '#e53d55' : '#008671')
</script>
<template>
  <div ref="wrap" class="lc">
    <div class="readout">
      <b>{{ selected[0] }}</b
      ><span v-for="(key, n) in ['开', '高', '低', '收']" :key="key"
        >{{ key }} <b>{{ price(Number(selected[[1, 3, 4, 2][n]])) }}</b></span
      ><span
        >量 <b>{{ vol(selected[5]) }}</b> 万股</span
      >
    </div>
    <svg
      role="img"
      aria-label="K 线和对应成交量，左右方向键逐根查看"
      tabindex="0"
      :width="width"
      :height="base + (extra.length ? 109 : 29)"
      @pointerdown="inspect"
      @pointermove="inspect"
      @keydown.left.prevent="shift(-1)"
      @keydown.right.prevent="shift(1)"
      @pointerleave="
        (e) => {
          if (e.pointerType === 'mouse') cursor = -1
        }
      "
    >
      <g
        v-for="p in [0, 0.333, 0.667, 1]"
        :key="p"
        :transform="'translate(0 ' + (top + p * (bottom - top)) + ')'"
      >
        <path :d="'M0 0H' + (width - 49)" stroke="#e6ebf4" />
        <text :x="width - 1" y="4" text-anchor="end">{{ (bounds.max - p * bounds.diff).toFixed(2) }}</text>
      </g>
      <rect
        v-if="!simple"
        :x="x(at) - stepX / 2"
        width="1"
        :style="{ width: stepX + 'px' }"
        y="4"
        :height="base - 4"
        fill="#e9efff"
      />
      <path :d="'M0 ' + (bottom + 14) + 'H' + width" stroke="#e5ebf7" />
      <text x="2" :y="bottom + 29">成交量（万股）</text>
      <text :x="width - 1" :y="base - 45" text-anchor="end">{{ Math.round(maxVol / 10000) }}</text>
      <g v-for="(b, i) in visible" :key="b[0]" :fill="color(b)" :transform="'translate(' + x(i) + ' 0)'">
        <line :y1="y(b[3])" :y2="y(b[4])" :stroke="color(b)" stroke-width="1" />
        <rect
          :x="-w / 2"
          :width="w"
          :y="y(Math.max(b[1], b[2]))"
          :height="Math.max(1.3, Math.abs(y(b[1]) - y(b[2])))"
        />
        <rect :x="-w / 2" :width="w" :y="vy(b[5])" :height="base - vy(b[5])" :opacity="i === at ? 1 : 0.62" />
      </g>
      <polyline
        v-for="line in lines"
        :key="line.key"
        :points="line.points"
        fill="none"
        :stroke="colors[line.key]"
        stroke-width="1.35"
      />
      <polyline v-if="pattern === 'rising'" :points="trend" fill="none" stroke="#2857ed" stroke-width="1.7" />
      <g v-if="guide">
        <line
          :y1="y(guide.value)"
          :y2="y(guide.value)"
          x1="1"
          :x2="width - 49"
          stroke="#2857ed"
          stroke-width="1.1"
          stroke-dasharray="4 4"
        />
        <text x="2" y="14" style="fill: #2857ed">{{ guide.label }} {{ price(guide.value) }}</text>
        <text :x="width - 50" y="14" text-anchor="end" style="fill: #2857ed">
          信号日 {{ bars[index][0].slice(5) }}
        </text>
        <line
          :x1="x(at - 5) - stepX / 2"
          :x2="x(at)"
          :y1="vy(avg)"
          :y2="vy(avg)"
          stroke="#2857ed"
          stroke-width="1.3"
          stroke-dasharray="3 2"
        />
      </g>
      <g
        v-for="([cx, cy], i) in dots"
        :key="i"
        :transform="'translate(' + cx + ' ' + (cy - 13) + ')'"
        @click="$emit('step', i + 1)"
        style="cursor: pointer"
      >
        <circle
          :r="i + 1 === step ? 10 : 8"
          :fill="i + 1 === step ? '#2857ed' : '#fff'"
          stroke="#2857ed"
          stroke-width="1.3"
        />
        <text text-anchor="middle" y="4" :style="{ fill: i + 1 === step ? 'white' : '#2857ed' }">
          {{ i + 1 }}
        </text>
      </g>
      <text
        v-for="k in extra"
        :key="k"
        :x="extra.indexOf(k) * 80"
        :y="base + 17"
        :style="{ fill: colors[k] }"
      >
        {{ k }} {{ metrics[point][k].toFixed(2) }}
      </text>
      <line
        v-if="cursor >= 0"
        :x1="x(point)"
        :x2="x(point)"
        y1="18"
        :y2="base"
        stroke="#52657f"
        stroke-dasharray="3 2"
        stroke-width="1"
      />
      <g :transform="'translate(0 ' + (base + (extra.length ? 99 : 19)) + ')'">
        <text x="2">{{ visible[0][0] }}</text>
        <text text-anchor="end" :x="width - 49">{{ visible.at(-1)![0] }}</text>
      </g>
    </svg>
    <div v-if="!simple" class="lineTools">
      <span> <i>■</i> 阳线 <i>■</i> 阴线</span
      ><button
        v-for="k in ma"
        :key="k"
        @click="toggle(k)"
        :aria-pressed="active.includes(k)"
        :style="{ color: active.includes(k) ? colors[k] : '' }"
      >
        {{ k }}<template v-if="active.includes(k)"> {{ metrics[point][k].toFixed(2) }}</template>
      </button>
      <button @click="span = span === 30 ? 61 : 30">{{ span === 30 ? '展开 60 日' : '缩至 30 根' }}</button>
    </div>
  </div>
</template>
<style scoped>
.lc {
  min-width: 0;
  width: 100%;
}
.lc svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: auto;
  touch-action: pan-y;
  stroke-width: 1;
  user-select: none;
}
.lc svg text {
  font-size: 11px;
  fill: #576888;
}
.lineTools,
.readout {
  display: flex;
  gap: 5px 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: #536581;
  align-items: center;
}
.lineTools {
  border-top: 1px solid #edf0f6;
  padding-top: 6px;
}
.lineTools button {
  min-height: 28px;
  font-weight: 550;
}
.lineTools button:last-child {
  margin-left: auto;
  color: var(--blue);
}
.lineTools i {
  font-style: normal;
  color: #e53d55;
}
.lineTools i + i {
  color: #008671;
}
.readout {
  padding: 9px 0;
  line-height: 1.55;
}
.readout b {
  color: var(--ink);
  font-weight: 550;
}
</style>
