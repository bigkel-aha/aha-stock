<script setup lang="ts">
import { ref, watch, shallowRef, computed } from 'vue'
import { type Signal, type Stocks, type Bar, pct, price, load } from './model'
import LearnChart from './LearnChart.vue'
import { stages } from './analysis.mjs'
const props = defineProps<{
  event: Signal
  stocks: Stocks
  pattern: string
  future: number
  blind?: boolean
}>()
const bars = shallowRef<Bar[]>([]),
  error = ref(false)
const stock = computed(() => props.stocks[props.event[0]])
const i = computed(() => props.event[1])
watch(
  () => props.event,
  async (r, _, cleanup) => {
    let stale = false
    cleanup(() => (stale = true))
    bars.value = []
    error.value = false
    try {
      const data = await load<Bar[]>(stock.value[0])
      if (data[r[1]][0] !== r[2]) throw Error()
      if (!stale) bars.value = data
    } catch {
      if (!stale) error.value = true
    }
  },
  { immediate: true },
)
const result = computed(() => 100 * (bars.value[i.value + props.future][2] / bars.value[i.value][2] - 1))
</script>
<template>
  <section class="sheet">
    <div class="flexline">
      <h3><slot /> {{ blind ? '未知标的' : stock[1] + ' · ' + stock[0] }}</h3>
      <span class="tag">{{ stages[event[3]] }}阶段</span>
    </div>
    <p class="note">{{ event[2] }} 触发 · 后复权日线</p>
    <template v-if="bars.length">
      <LearnChart :bars="bars" :index="i" :future="future" :pattern="pattern" />
      <p class="note" v-if="future">
        {{ bars[i + future][0] }} · 第 {{ future }} 根收盘　{{ price(bars[i][2]) }} →
        {{ price(bars[i + future][2]) }}　<b :class="result > 0 ? 'up' : result < 0 ? 'down' : ''">{{
          pct(result)
        }}</b>
      </p>
    </template>
    <p v-else>{{ error ? '无法核对这段日线，请重新加载' : '正在载入日线…' }}</p>
  </section>
</template>
