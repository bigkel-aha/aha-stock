<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, ArrowLeft, RefreshCw } from 'lucide-vue-next'
import { api } from '../api/stock'
import { type Report, price, pct } from '../features/market/store'
import { download } from '../csv.mjs'
const props = defineProps<{ report: Report }>()
defineEmits(['back'])
const r = computed(() => props.report.result)
const checking = ref(false)
const verified = ref(false)
const notice = ref('')
const labels: Record<string, string> = {
  orders: '订单明细',
  equity: '资产曲线',
  net: '累计收益',
  drawdown: '最大回撤',
  closed: '平仓数',
  winRate: '胜率',
}
async function verify() {
  checking.value = true
  notice.value = ''
  verified.value = false
  try {
    const { differences } = await api<{ differences: string[] }>(
      'reports/' + props.report.summary.id + '/verify',
      {},
    )
    verified.value = differences.length === 0
    notice.value = verified.value
      ? '复算一致 · 订单、每日资产和统计指标均与原报告相符'
      : '复算存在差异 · ' + differences.map((field) => labels[field] || field).join('、')
  } catch (e) {
    notice.value = (e as Error).message
  } finally {
    checking.value = false
  }
}
const curve = computed(() => {
  const values = r.value.equity.map((x) => x.value)
  const min = Math.min(...values),
    spread = Math.max(...values) - min
  return values
    .map((n, i) => [(i * 300) / (values.length - 1), spread ? 56 - (52 * (n - min)) / spread : 30].join(','))
    .join(' ')
})
function save() {
  const { input, summary } = props.report
  const { rules } = input
  download(input.symbol + '-交易记录', [
    [
      '报告编号',
      '标的',
      '数据来源',
      '信号日期',
      '信号收盘',
      '买入日',
      '买入价',
      '股数',
      '卖出日',
      '卖出价',
      '费用',
      '损益',
      '状态',
      '观察期',
      '振幅上限%',
      '量倍数',
      '持有天数',
      '初始资金',
      '单边费率bp',
      '滑点bp',
    ],
    ...r.value.orders.map((o) => [
      summary.id,
      input.symbol,
      input.source,
      o.signal,
      o.close,
      o.entry,
      o.buy,
      o.shares,
      o.exit,
      o.sell,
      o.fees,
      o.pnl,
      o.status,
      rules.window,
      rules.rangePct,
      rules.volumeRatio,
      rules.hold,
      rules.capital,
      rules.feeBps,
      rules.slipBps,
    ]),
  ])
}
</script>
<template>
  <section class="card results">
    <div class="row sectionTitle">
      <button v-if="$attrs.history" class="icon" @click="$emit('back')" title="返回报告">
        <ArrowLeft />
      </button>
      <h3>{{ report.summary.name }} · 放量突破</h3>
      <small>{{ report.input.source }}</small>
      <button v-if="$attrs.history" class="reset push" :disabled="checking" @click="verify">
        <RefreshCw />{{ checking ? '正在复算…' : '复算核对' }}
      </button>
      <button class="outline" :class="{ push: !$attrs.history }" @click="save"><Download />导出明细</button>
    </div>
    <div v-if="notice" role="status" :class="verified ? 'verified' : 'warn'">{{ notice }}</div>
    <a class="currentLesson" href="#learn/62">学习中心 · 为什么信号日与成交日不同？</a>
    <div class="params">
      {{ report.input.bars[0].time }} 至 {{ report.input.bars.at(-1)?.time }}　·　{{
        report.input.rules.window
      }}
      日观察　·　振幅 &lt; {{ report.input.rules.rangePct }}%　·　{{
        report.input.rules.volumeRatio
      }}
      倍量　·　持有 {{ report.input.rules.hold }} 日　·　本金
      {{ price(report.input.rules.capital) }} 元　·　单边费用 / 滑点 {{ report.input.rules.feeBps }} /
      {{ report.input.rules.slipBps }} bp
    </div>
    <div class="metrics">
      <div>
        累计收益<b :class="r.net >= 0 ? 'up' : 'down'">{{ pct(r.net) }}</b>
      </div>
      <div>
        最大回撤<b>{{ pct(r.drawdown) }}</b>
      </div>
      <div>
        已平仓胜率<b>{{ r.winRate === null ? '—' : pct(r.winRate).replace('+', '') }}</b>
      </div>
      <div>
        平仓 / 信号<b>{{ r.closed }} / {{ r.orders.length }}</b>
      </div>
      <div>
        期末资产（元）<b>{{ price(r.equity.at(-1)!.value) }}</b>
      </div>
      <div>
        资产走势<svg viewBox="0 0 300 60" preserveAspectRatio="none">
          <polyline
            :points="curve"
            fill="none"
            stroke="#2857ed"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th>信号日</th>
            <th>信号收盘</th>
            <th>买入日</th>
            <th>买价</th>
            <th>股数</th>
            <th>卖出日</th>
            <th>卖价</th>
            <th>费用</th>
            <th>净损益</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in r.orders" :key="o.signal">
            <td>{{ o.signal }}</td>
            <td>{{ price(o.close) }}</td>
            <td>{{ o.entry || '—' }}</td>
            <td>{{ o.buy ? price(o.buy) : '—' }}</td>
            <td>{{ o.shares || '—' }}</td>
            <td>{{ o.exit || '—' }}</td>
            <td>{{ o.sell ? price(o.sell) : '—' }}</td>
            <td>{{ o.fees ?? '—' }}</td>
            <td :class="(o.pnl || 0) > 0 ? 'up' : (o.pnl || 0) < 0 ? 'down' : ''">
              {{ o.pnl == null ? '—' : price(o.pnl) }}
            </td>
            <td>{{ o.status }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!r.orders.length" class="empty">该区间没有符合条件的信号，可调整振幅上限或成交量倍数。</p>
    <div class="params">
      未平仓按最后收盘价估值。按每手 100 股模拟，费用按成交金额计算，未模拟分红、最低佣金或历史税率变动。
    </div>
  </section>
</template>
