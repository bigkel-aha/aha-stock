<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, defineAsyncComponent } from 'vue'
import {
  ChartCandlestick,
  GraduationCap,
  Files,
  Upload,
  Search,
  Star,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  RotateCcw,
  Play,
  SlidersHorizontal,
  Database,
  Download,
  X,
  BookOpen,
  ChevronRight,
  Activity,
  Info,
  FileSpreadsheet,
} from 'lucide-vue-next'
import PriceChart from './components/PriceChart.vue'
import Results from './components/Results.vue'
import { api } from './api/stock'
import {
  useMarket,
  last,
  change,
  price,
  pct,
  trend,
  defaults,
  type Report,
  type Summary,
  type Rules,
} from './features/market/store'
import { readBars, download } from './csv.mjs'
const School = defineAsyncComponent(() => import('./views/School.vue'))
const route = ref(location.hash)
const studying = computed(() => route.value.startsWith('#learn'))
function study() {
  if (!studying.value) location.hash = 'learn'
}
function navigate() {
  route.value = location.hash
  if (studying.value) history.value = false
  window.scrollTo(0, 0)
}
onMounted(() => window.addEventListener('hashchange', navigate))
onUnmounted(() => window.removeEventListener('hashchange', navigate))
const m = useMarket(),
  stock = computed(() => m.current)
const search = ref(''),
  starred = ref(false),
  busy = ref(false),
  error = ref(''),
  runError = ref('')
const history = ref(false),
  reports = ref<Summary[]>([]),
  opened = ref<Report>()
const popup = ref<HTMLDialogElement>(),
  help = ref(false),
  message = ref(''),
  result = ref<HTMLElement>()
const customName = ref(''),
  symbol = ref(''),
  file = ref<File>(),
  more = ref(false),
  page = ref(0)
const list = computed(() =>
  m.items.filter(
    (s) =>
      (!starred.value || m.favorites.includes(s.symbol)) &&
      (s.name + s.symbol).toLowerCase().includes(search.value.toLowerCase().trim()),
  ),
)
const rows = computed(
  () =>
    stock.value?.bars
      .slice()
      .reverse()
      .slice(page.value * 10, page.value * 10 + 10) || [],
)
const specs: { key: keyof Rules; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: 'window', label: '观察周期', unit: '日', min: 5, max: 120, step: 1 },
  { key: 'rangePct', label: '振幅上限', unit: '%', min: 0.1, max: 200, step: 0.1 },
  { key: 'volumeRatio', label: '放量倍数', unit: '倍', min: 0.1, max: 20, step: 0.1 },
  { key: 'hold', label: '持有周期', unit: '日', min: 2, max: 120, step: 1 },
  { key: 'capital', label: '初始资金', unit: '元', min: 1000, max: 100000000, step: 1 },
  { key: 'feeBps', label: '单边费用', unit: 'bp', min: 0, max: 100, step: 0.1 },
  { key: 'slipBps', label: '单边滑点', unit: 'bp', min: 0, max: 100, step: 0.1 },
]
onMounted(() => m.init().catch((e) => (error.value = e.message)))
function dialog(isHelp = false) {
  help.value = isHelp
  file.value = undefined
  message.value = ''
  customName.value = ''
  symbol.value = ''
  const picker = popup.value?.querySelector<HTMLInputElement>('input[type=file]')
  if (picker) picker.value = ''
  popup.value?.showModal()
}
function readFile(e: Event) {
  file.value = (e.target as HTMLInputElement).files?.[0]
  if (file.value && !customName.value) customName.value = file.value.name.replace(/\.csv$/i, '').slice(0, 40)
}
async function add() {
  try {
    if (!file.value || file.value.size > 3e6) throw Error('请选择小于 3 MB 的 CSV 文件')
    if (!customName.value.trim()) throw Error('请输入名称')
    const bars = readBars(await file.value.text())
    const code = symbol.value || 'CSV' + Date.now().toString().slice(-7)
    const s = { symbol: code, name: customName.value.trim(), bars, source: '本地 CSV' }
    m.items = [s, ...m.items.filter((x) => x.symbol !== code)]
    m.choose(s)
    search.value = ''
    starred.value = false
    page.value = 0
    history.value = false
    popup.value?.close()
  } catch (e) {
    message.value = (e as Error).message
  }
}
async function backtest() {
  busy.value = true
  runError.value = ''
  const target = m.current
  try {
    const report = await api<Report>('reports', { ...target, rules: m.rules })
    if (m.current === target) {
      m.report = report
      await nextTick()
      result.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  } catch (e) {
    runError.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
async function showHistory() {
  if (studying.value) location.hash = ''
  history.value = true
  opened.value = undefined
  error.value = ''
  try {
    reports.value = await api('reports')
  } catch (e) {
    error.value = (e as Error).message
  }
}
async function openReport(id: string) {
  try {
    opened.value = await api('reports/' + id)
  } catch (e) {
    error.value = (e as Error).message
  }
}
function csv() {
  if (!stock.value) return
  download(stock.value.symbol + '-日线', [
    ['日期', '开盘', '最高', '最低', '收盘', '成交量', '可买', '可卖'],
    ...stock.value.bars.map((b) => [
      b.time,
      b.open,
      b.high,
      b.low,
      b.close,
      b.volume,
      +b.buyable,
      +b.sellable,
    ]),
  ])
}
function goHome() {
  if (studying.value) location.hash = ''
  history.value = false
  error.value = ''
}
function selectStock(s: Parameters<typeof m.choose>[0]) {
  m.choose(s)
  page.value = 0
  runError.value = ''
}
function clearResult() {
  m.report = undefined
  runError.value = ''
}
function resetRules() {
  m.rules = { ...defaults }
  clearResult()
}
</script>
<template>
  <header>
    <div class="frame row">
      <div class="brand row"><img src="./assets/mark.svg" alt="" />Aha Stock</div>
      <nav class="row">
        <button :class="{ current: !history && !studying }" @click="goHome">
          <ChartCandlestick />行情研究
        </button>
        <button :class="{ current: history }" @click="showHistory"><Files />回测报告</button>
        <button :class="{ current: studying }" @click="study"><GraduationCap />学习中心</button>
      </nav>
      <button class="push guide" aria-label="使用说明" @click="dialog(true)"><BookOpen />使用说明</button>
      <button v-if="!studying" class="outline" @click="dialog()"><Upload />导入日线</button>
    </div>
  </header>
  <main class="frame">
    <div v-if="error && !studying" class="warn">{{ error }}</div>
    <School v-if="studying" :route="route" />
    <template v-else-if="history">
      <Results
        v-if="opened"
        :key="opened.summary.id"
        :report="opened"
        history="1"
        @back="opened = undefined"
      />
      <section class="card" v-else>
        <div class="row sectionTitle">
          <h3>回测报告</h3>
          <a class="currentLesson" href="#learn/62">学习如何核对买点</a>
          <small>最近 30 次 · 打开报告可用原始日线和参数复算</small>
        </div>
        <div class="empty" v-if="!reports.length && !error">
          还没有报告。选择标的，运行一次回测后会自动保存在这里。
        </div>
        <button class="history" v-for="s in reports" :key="s.id" @click="openReport(s.id)">
          <strong>{{ s.name }} · {{ s.symbol }}</strong
          ><small>{{ s.source }}</small> <span>{{ new Date(s.created).toLocaleString() }}</span
          ><b :class="s.net >= 0 ? 'up' : 'down'">{{ pct(s.net) }}</b
          ><ChevronRight />
        </button>
      </section>
    </template>
    <template v-else-if="stock">
      <div class="workspace">
        <aside class="card watch">
          <div class="row watchTabs">
            <button :class="{ current: !starred }" @click="starred = false">全部标的</button>
            <button :class="{ current: starred }" @click="starred = true">我的自选</button>
          </div>
          <label class="finder row"
            ><Search /><input
              v-model="search"
              placeholder="搜索名称或代码"
              aria-label="搜索名称或代码" /><button v-if="search" @click="search = ''"><X /></button
          ></label>
          <div class="row columns"><span>名称 / 代码</span><span class="push">收盘 / 涨幅</span></div>
          <div class="stocks">
            <div class="ticker row" :class="{ chosen: s === stock }" v-for="s in list" :key="s.symbol">
              <button class="quote row" @click="selectStock(s)">
                <span
                  ><strong>{{ s.name }}</strong
                  ><small>{{ s.symbol }}</small></span
                >
                <svg class="spark" viewBox="0 0 62 26" :class="change(s) >= 0 ? 'up' : 'down'">
                  <polyline :points="trend(s)" stroke="currentColor" stroke-width="1.5" fill="none" />
                </svg>
                <span class="push" :class="change(s) >= 0 ? 'up' : 'down'"
                  ><strong>{{ price(last(s).close) }}</strong
                  ><small>{{ pct(change(s)) }}</small></span
                >
              </button>
            </div>
          </div>
          <p v-if="!list.length" class="empty">没有匹配的标的</p>
          <div class="watchfoot row">
            <Database /> {{ list.length }} 个标的 <button class="push" @click="dialog()">+ 导入</button>
          </div>
        </aside>
        <section class="card center">
          <div class="headline row">
            <div>
              <div class="row name">
                <h2>{{ stock.name }}</h2>
                <small>{{ stock.symbol }}</small>
                <button
                  class="icon favorite"
                  :aria-label="m.favorites.includes(stock.symbol) ? '移出自选' : '加入自选'"
                  @click="m.star(stock.symbol)"
                >
                  <Star :class="{ gold: m.favorites.includes(stock.symbol) }" />
                </button>
              </div>
              <div class="row value" :class="change(stock) >= 0 ? 'up' : 'down'">
                <b>{{ price(last(stock).close) }}</b>
                <ArrowUpRight v-if="change(stock) >= 0" /><ArrowDownRight v-else />
                {{ change(stock) > 0 ? '+' : ''
                }}{{ price(last(stock).close - stock.bars.at(-2)!.close) }}　{{ pct(change(stock)) }}
              </div>
            </div>
            <div class="stamp push">
              <span :class="{ real: stock.source !== '合成样例' }">{{ stock.source }}</span>
              <small>截至 {{ last(stock).time }}</small>
            </div>
          </div>
          <PriceChart :bars="stock.bars" :orders="m.report?.result.orders" />
        </section>
        <form class="card strategy" @submit.prevent="backtest" @input="clearResult">
          <div class="row sectionTitle">
            <SlidersHorizontal />
            <h3>策略回测</h3>
            <button type="button" class="push reset" @click="resetRules"><RotateCcw />重置</button>
          </div>
          <div class="strategyContent">
            <div class="block">
              <div class="row">
                <div class="badge"><Activity /></div>
                <strong>放量突破</strong><a class="currentLesson push" href="#learn/41">看图学习</a
                ><button type="button" class="icon" title="策略说明" @click="dialog(true)">
                  <Info />
                </button>
              </div>
              <p>
                收盘突破前 {{ m.rules.window }} 日高点，成交量达到前 5 日均量的 {{ m.rules.volumeRatio }} 倍。
              </p>
            </div>
            <fieldset :disabled="busy">
              <div class="fields">
                <label v-for="p in specs.slice(0, more ? 7 : 5)" :key="p.key">
                  {{ p.label }}
                  <span class="row"
                    ><input
                      type="number"
                      :step="p.step"
                      :min="p.min"
                      :max="p.max"
                      required
                      v-model.number="m.rules[p.key]"
                      :aria-label="p.label"
                    /><small>{{ p.unit }}</small></span
                  >
                </label>
              </div>
              <button type="button" class="cost row" @click="more = !more">
                交易成本 <small class="push">{{ m.rules.feeBps }} / {{ m.rules.slipBps }} bp</small
                ><ChevronDown :style="{ transform: more ? 'rotate(180deg)' : '' }" />
              </button>
            </fieldset>
            <div class="run">
              <div class="warn" v-if="runError">{{ runError }}</div>
              <button class="primary" :disabled="busy">
                <Play fill="currentColor" />{{ busy ? '计算中…' : '运行回测' }}
              </button>
              <small>全区间 {{ stock.bars.length }} 根日线 · 次日开盘买入</small>
            </div>
          </div>
        </form>
      </div>
      <div ref="result" class="below">
        <Results v-if="m.report" :report="m.report" />
        <section class="card details" v-else>
          <div class="row sectionTitle">
            <h3>行情明细</h3>
            <small>{{ stock.bars.length }} 条</small
            ><button class="push reset" @click="csv"><Download />导出 CSV</button>
          </div>
          <div class="scroll">
            <table>
              <thead>
                <tr>
                  <th>交易日期</th>
                  <th>开盘</th>
                  <th>最高</th>
                  <th>最低</th>
                  <th>收盘</th>
                  <th>涨跌幅</th>
                  <th>成交量（股）</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(b, i) in rows" :key="b.time">
                  <td>{{ b.time }}</td>
                  <td>{{ price(b.open) }}</td>
                  <td>{{ price(b.high) }}</td>
                  <td>{{ price(b.low) }}</td>
                  <td>{{ price(b.close) }}</td>
                  <td
                    v-if="stock.bars.at(-page * 10 - i - 2)"
                    :class="b.close >= stock.bars.at(-page * 10 - i - 2)!.close ? 'up' : 'down'"
                  >
                    {{ pct(100 * (b.close / stock.bars.at(-page * 10 - i - 2)!.close - 1)) }}
                  </td>
                  <td v-else>—</td>
                  <td>{{ b.volume.toLocaleString('en-US') }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pagination row">
            <button :disabled="page === 0" @click="page--">上一页</button>{{ page + 1 }} /
            {{ Math.ceil(stock.bars.length / 10)
            }}<button :disabled="(page + 1) * 10 >= stock.bars.length" @click="page++">下一页</button>
          </div>
        </section>
      </div>
    </template>
    <p v-else-if="!error" class="empty">正在载入日线…</p>
    <footer v-if="!studying">
      本地研究版 · 合成样例不代表真实行情　 /　
      <a href="https://www.tradingview.com/" target="_blank" rel="noopener"
        >Lightweight Charts™ © 2025 TradingView, Inc.</a
      >
    </footer>
  </main>
  <dialog ref="popup">
    <div class="row sectionTitle">
      <h3>{{ help ? '使用说明' : '导入日线 CSV' }}</h3>
      <button class="push icon" @click="popup?.close()"><X /></button>
    </div>
    <div v-if="help && studying" class="guideText">
      <strong>第一次来，从「课程目录」开始</strong>
      <p>
        先读第一章。图上点一根 K 线就能看当天的开盘、最高、最低、收盘和成交量。蓝色竖带标出本课观察的那天。
      </p>
      <strong>查一条规律有多少例外</strong>
      <p>
        在「六年统计」中切换同股阶段、年度、不同股票和相同日期。点分组名看明细，分别放入 A 和 B
        就能对照两次真实走势。
      </p>
      <strong>自己先试一次</strong>
      <p>
        「盲测练习」会另选一次触发，先选方向再逐日揭晓。课程笔记、进度及最近 30 次练习只保存在当前浏览器。
      </p>
      <strong>学习与回测的区别</strong>
      <p>
        学习中心使用固定的真实历史样本，按收盘变化做统计。行情研究另有合成样例和自有
        CSV，策略会加入振幅、成交与费用条件，结果不能直接比较。
      </p>
    </div>
    <div v-else-if="help" class="guideText">
      <strong>数据与图表</strong>
      <p>
        内置 6
        组虚构价格，仅用来试用。星标添加自选。滚轮缩放，拖动平移，点击均线或成交量可隐藏。时间按钮只改变可见范围，回测使用全部导入数据。
      </p>
      <strong>放量突破</strong>
      <p>
        此前观察期内最高价 ÷ 最低价 − 1 小于振幅上限，且当日收盘严格高于前高，成交量达到前 5
        日均量的设定倍数。所有参考窗口都排除当日。
      </p>
      <strong>成交与费用</strong>
      <p>
        次行开盘尝试整手满仓买入，零量或不可买则跳过。买入日计第 1
        日，达到持有期按收盘价卖出。零量日不计，无法卖出时延期。费用与不利滑点按买卖两边分别计入，1 bp =
        0.01%。
      </p>
      <strong>数据保留</strong>
      <p>
        导入只保留在本页内存。运行回测时会把完整日线、参数和结果保存到配置的数据库（离线模式保存到本机文件），历史列表显示最近
        30 份。自选星标保存在当前浏览器。
      </p>
    </div>
    <form v-else class="guideText" @submit.prevent="add">
      <p>
        按日期升序排列，成交量以股为单位。可买、可卖为可选列，填 1 或
        0。运行回测会将完整日线保存到配置的数据库或离线文件。
      </p>
      <button type="button" class="reset" @click="csv" :disabled="!stock">
        <Download />下载当前日线作为模板
      </button>
      <label class="drop"
        ><FileSpreadsheet />{{ file?.name || '选择 CSV 文件'
        }}<input type="file" accept=".csv" required @change="readFile"
      /></label>
      <label>标的名称<input v-model="customName" required maxlength="40" /></label>
      <label
        >标的代码（可选，同代码替换本页数据）<input
          v-model="symbol"
          maxlength="20"
          pattern="[A-Za-z0-9_.\-]+"
      /></label>
      <div v-if="message" class="warn">{{ message }}</div>
      <button class="primary">确认导入</button>
    </form>
  </dialog>
</template>
