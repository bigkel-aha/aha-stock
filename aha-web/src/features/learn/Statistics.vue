<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { patterns, type Stocks, type Signal, pct } from './model'
import { start, end, periods, stages, selectEvents, tally } from './analysis.mjs'
import { download } from '../../csv.mjs'
const props = defineProps<{ stocks: Stocks; events: Signal[]; pattern: string; target: number }>()
const emit = defineEmits<{ choose: [Signal, number]; change: [string] }>()
const stock = ref(props.target),
  period = defineModel<number>({ required: true }),
  mode = ref('all'),
  from = ref(start),
  to = ref(end)
const group = ref('阶段'),
  date = ref(''),
  filter = ref(''),
  selected = ref(''),
  page = ref(0),
  rowPage = ref(0)
const col = computed(() => 4 + periods.indexOf(period.value))
const label = (id: number) => props.stocks[id][1] + ' ' + props.stocks[id][0].slice(3)
const filtered = computed<Signal[]>(() =>
  from.value < start || to.value > end || from.value > to.value
    ? []
    : selectEvents(props.events, period.value, from.value, to.value, mode.value),
)
const days = computed(() =>
  Array.from(new Set(filtered.value.map((x) => x[2])))
    .sort()
    .reverse(),
)
const byStock = computed(() => group.value === '股票' || group.value === '同日')
const scoped = computed(() =>
  filtered.value.filter(
    (r) => (byStock.value || r[0] === stock.value) && (group.value !== '同日' || r[2] === date.value),
  ),
)
const aggregate = computed(() => {
  const groups = new Map<string, Signal[]>()
  const init = (k: string) => groups.set(k, [])
  if (group.value === '阶段') stages.forEach(init)
  if (group.value === '股票') props.stocks.forEach((_, id) => init(label(id)))
  if (group.value === '年度')
    for (let i = +from.value.slice(0, 4); i <= +to.value.slice(0, 4) && i >= 2020 && i <= 2026; i++)
      init(String(i))
  for (const r of scoped.value) {
    const k = byStock.value ? label(r[0]) : group.value === '阶段' ? stages[r[3]] : r[2].slice(0, 4)
    if (!groups.has(k)) init(k)
    groups.get(k)!.push(r)
  }
  return [...groups]
    .map(([k, rows]) => ({ k, rows, ...tally(rows, col.value) }))
    .filter((x) => !byStock.value || x.k.includes(filter.value.trim()))
})
const total = computed(() => tally(scoped.value, col.value))
const records = computed(() =>
  [
    ...(selected.value ? (aggregate.value.find((x) => x.k === selected.value)?.rows ?? []) : scoped.value),
  ].sort((a, b) => b[2].localeCompare(a[2])),
)
const detail = ref<HTMLElement>()
watch([filtered, stock, group, date, filter], () => {
  page.value = 0
  rowPage.value = 0
  selected.value = ''
})
watch(
  [days, group],
  () => {
    if (group.value === '同日' && !days.value.includes(date.value)) date.value = days.value[0] ?? ''
  },
  { immediate: true },
)
function focus(k: string) {
  selected.value = k
  rowPage.value = 0
  detail.value?.scrollIntoView({ block: 'nearest' })
}
function same(d: string) {
  date.value = d
  group.value = '同日'
  window.scrollTo(0, 0)
}
function exportRows() {
  download(patterns[props.pattern][0] + '-' + period.value + '日', [
    ['证券', '信号日', '此前阶段', '规则', '观察日数', '变化%', '筛选', '起始日', '终止日', '行情来源'],
    ...records.value.map((r) => [
      label(r[0]),
      r[2],
      stages[r[3]],
      patterns[props.pattern][1],
      period.value,
      r[col.value],
      mode.value,
      from.value,
      to.value,
      '腾讯证券后复权',
    ]),
  ])
}
</script>
<template>
  <section class="sheet">
    <div class="flexline">
      <label
        >形态<select
          aria-label="技术形态"
          :value="pattern"
          @change="emit('change', ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="(item, k) in patterns" :key="k" :value="k">{{ item[0] }}</option>
        </select></label
      >
      <label
        >观察期<select v-model.number="period">
          <option v-for="p in periods" :key="p" :value="p">{{ p }} 个交易日</option>
        </select></label
      >
      <label
        >计数<select v-model="mode">
          <option value="all">全部事件</option>
          <option value="first">每股首次</option>
          <option value="skip">剔除重叠</option>
        </select></label
      >
      <label>从<input type="date" v-model="from" :min="start" :max="end" /></label>
      <label>至<input type="date" v-model="to" :min="start" :max="end" /></label>
    </div>
    <p class="note">
      {{ patterns[pattern][1] }}。按信号日期筛选，期末不足 {{ period }} 根的不计入。{{
        mode === 'skip'
          ? '同股入选后的 ' + period + ' 根内忽略重复信号。'
          : mode === 'first'
            ? '每只股票仅保留筛选期内首次有效事件。'
            : '连续触发会重复计入同一段行情。'
      }}
    </p>
    <p v-if="!from || !to || from > to || from < start || to > end" class="warn">
      日期应在 {{ start }} 至 {{ end }} 内，请检查起止顺序。
    </p>
    <div class="flexline">
      <button
        v-for="(g, i) in ['阶段', '年度', '股票', '同日']"
        :key="g"
        class="chip"
        :class="{ chosen: g === group }"
        @click="group = g"
      >
        {{ ['同股分阶段', '同股分年', '跨股票', '同日触发'][i] }}
      </button>
      <select v-if="!byStock" v-model="stock" aria-label="纵向股票">
        <option v-for="(_, i) in stocks" :value="i" :key="i">{{ label(i) }}</option>
      </select>
      <template v-else
        ><select v-if="group === '同日'" aria-label="触发日" v-model="date">
          <option v-for="d in days" :key="d">{{ d }}</option></select
        ><input type="search" v-model="filter" placeholder="查找股票名称或代码"
      /></template>
    </div>
    <p class="note">
      {{
        byStock
          ? '横向比较同一规则下各股的有效事件。搜索只筛选分组行，点击组名查看对应明细。'
          : '纵向比较同一只股票。用信号前一日相对再往前 60 个交易日的变化划分，达到 +10% 为上涨，达到 −10% 为下跌，其余为震荡。'
      }}
    </p>
    <table>
      <thead>
        <tr>
          <th>{{ group }}</th>
          <th>次数</th>
          <th>涨</th>
          <th>跌</th>
          <th>平</th>
          <th>上涨占比</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="g in aggregate.slice(page * 8, page * 8 + 8)"
          :key="g.k"
          :class="{ highlight: selected === g.k }"
        >
          <td>
            <button @click="focus(g.k)">{{ g.k }}</button>
          </td>
          <td>{{ g.n }}</td>
          <td class="up">{{ g.up }}</td>
          <td class="down">{{ g.down }}</td>
          <td>{{ g.flat }}</td>
          <td>{{ g.rate }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td><button @click="focus('')">合计</button></td>
          <td>{{ total.n }}</td>
          <td>{{ total.up }}</td>
          <td>{{ total.down }}</td>
          <td>{{ total.flat }}</td>
          <td>{{ total.rate }}</td>
        </tr>
      </tfoot>
    </table>
    <div class="pager" v-if="aggregate.length > 8">
      <button :disabled="!page" @click="page--">上一页</button>{{ page + 1 }} /
      {{ Math.ceil(aggregate.length / 8)
      }}<button :disabled="(page + 1) * 8 >= aggregate.length" @click="page++">下一页</button>
    </div>
    <div ref="detail" class="flexline">
      <h3>{{ selected || '全部' }} · {{ records.length }} 次触发</h3>
      <button class="link push" :disabled="!records.length" @click="exportRows">导出明细 CSV</button>
    </div>
    <p v-if="!records.length" class="note">当前条件下没有有效事件，可调整日期、形态或股票。</p>
    <div class="event" v-for="r in records.slice(rowPage * 6, rowPage * 6 + 6)" :key="r[0] + '-' + r[1]">
      <span>{{ stocks[r[0]][1] }} · {{ r[2] }} · {{ stages[r[3]] }}阶段</span>
      <b :class="Number(r[col]) > 0 ? 'up' : Number(r[col]) < 0 ? 'down' : ''">{{ pct(Number(r[col])) }}</b>
      <div class="flexline">
        <button class="link" @click="same(r[2])">同日</button
        ><button v-for="i in [0, 1]" :key="i" class="link" @click="emit('choose', r, i)">
          放入 {{ i ? 'B' : 'A' }}
        </button>
      </div>
    </div>
    <div class="pager" v-if="records.length > 6">
      <button :disabled="!rowPage" @click="rowPage--">上一页</button>{{ rowPage + 1 }} /
      {{ Math.ceil(records.length / 6)
      }}<button :disabled="(rowPage + 1) * 6 >= records.length" @click="rowPage++">下一页</button>
    </div>
  </section>
</template>
