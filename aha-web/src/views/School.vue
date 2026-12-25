<script setup lang="ts">
import { ref, computed, shallowRef, watch, nextTick } from 'vue'
import {
  List,
  BookOpen,
  Columns2,
  ChartColumn,
  Play,
  ArrowRight,
  X,
  Lightbulb,
  ChevronRight,
  Check,
} from 'lucide-vue-next'
import LearnChart from '../features/learn/LearnChart.vue'
import Case from '../features/learn/Case.vue'
import Statistics from '../features/learn/Statistics.vue'
import {
  chapters,
  lessons,
  patterns,
  type Stocks,
  type Signal,
  type Bar,
  load,
  read,
  save,
  groupBars,
  explain,
  price,
  pct,
} from '../features/learn/model'
import { periods } from '../features/learn/analysis.mjs'
import '../features/learn/school.css'
const props = defineProps<{ route: string }>()
const lesson = computed(
  () => lessons[(Number(props.route.split('/')[1]) || read('last', 1)) - 1] || lessons[0],
)
const tab = ref(0),
  directory = ref<HTMLDialogElement>(),
  search = ref(''),
  step = ref(1),
  answer = ref('')
const done = ref<number[]>(read('done', [])),
  notes = ref<Record<number, string>>(read('notes', {})),
  noStore = ref(false)
const tabs = ['看图拆解', '正反案例', '六年统计', '盲测练习']
const menu = computed(() =>
  chapters.map((title, j) => ({
    title,
    list: lessons.filter(
      (l) =>
        l.chapter === j + 1 &&
        (title + l.title + l.id + l.intro).toLowerCase().includes(search.value.trim().toLowerCase()),
    ),
  })),
)
function mark() {
  const id = lesson.value.id
  done.value = done.value.includes(id) ? done.value.filter((n) => n !== id) : [...done.value, id]
  if (!save('done', done.value)) noStore.value = true
}
watch(
  notes,
  () => {
    if (!save('notes', notes.value)) noStore.value = true
  },
  { deep: true },
)
async function openDirectory() {
  search.value = ''
  directory.value?.showModal()
  await nextTick()
  directory.value?.querySelector('.islesson')?.scrollIntoView({ block: 'center' })
}
const stocks = shallowRef<Stocks>([]),
  events = shallowRef<Signal[]>([]),
  bars = shallowRef<Bar[]>([]),
  minutes = shallowRef<Bar[]>([])
const example = shallowRef<Signal>(),
  pair = shallowRef<Signal[]>([]),
  focusStock = ref(0),
  period = ref(5),
  rule = ref('')
const problem = ref(''),
  retry = ref(0),
  visited = ref(false)
const blind = shallowRef<Signal>(),
  guess = ref(''),
  count = ref(0),
  reason = ref('')
const log = ref<
  {
    date: string
    stock: string
    guess: string
    actual: string
    pattern: string
    reason: string
    change: string
  }[]
>(read('log', []))
const reading = computed(() => (example.value ? explain(bars.value, example.value[1], lesson.value.key) : []))
const sample = computed(() => bars.value[example.value![1]])
const dayBars = computed(() => bars.value.slice(0, example.value![1] + 1))
const col = computed(() => 4 + periods.indexOf(period.value))
function pickPair() {
  if (!events.value.length) return
  const usable = events.value.filter((x) => x[col.value] != null)
  const pool = usable.filter((x) => x[0] === focusStock.value)
  const pick = (positive: boolean) => {
    const same = (x: Signal) => (positive ? Number(x[col.value]) > 0 : Number(x[col.value]) < 0)
    return pool.filter(same).at(-1) ?? usable.find(same) ?? usable[0]
  }
  pair.value = [pick(true), pick(false)]
}
function randomCase() {
  const choices = events.value.filter(
    (x) =>
      x[5] != null &&
      x !== blind.value &&
      (x[0] !== example.value?.[0] || x[1] !== example.value?.[1]) &&
      !pair.value.includes(x),
  )
  blind.value = choices[Math.floor(Math.random() * choices.length)]
  guess.value = ''
  reason.value = ''
  count.value = 0
}
function reveal(n: number) {
  if (!guess.value || !blind.value || count.value >= 5) return
  count.value = n
  if (n === 5) {
    const row = blind.value,
      v = row[5]!
    log.value = [
      {
        date: row[2],
        stock: stocks.value[row[0]][1],
        guess: guess.value,
        actual: v > 0 ? '上涨' : v < 0 ? '下跌' : '持平',
        pattern: patterns[rule.value][0],
        reason: reason.value,
        change: pct(v),
      },
      ...log.value,
    ].slice(0, 30)
    if (!save('log', log.value)) noStore.value = true
  }
}
function closeDirectory() {
  directory.value?.close()
  switchTab(0)
}
function switchTab(n: number) {
  tab.value = n
  if (n === 2) visited.value = true
  if (n !== 0 && !events.value.length) void changeRule(rule.value)
  else if (n === 3 && !blind.value) randomCase()
  window.scrollTo(0, 0)
}
function choose(row: Signal, i: number) {
  const next = [...pair.value]
  next[i] = row
  pair.value = next
  switchTab(1)
}
watch(period, pickPair)
let request = 0
async function changeRule(key: string) {
  const id = ++request
  rule.value = key
  problem.value = ''
  events.value = []
  blind.value = undefined
  try {
    const rows = await load<Signal[]>(key)
    if (id !== request) return
    events.value = rows
    pickPair()
    if (tab.value === 3) randomCase()
  } catch {
    if (id === request) problem.value = '形态索引读取失败。'
  }
}
watch(
  [lesson, retry],
  async ([l], _, cleanup) => {
    let stale = false
    cleanup(() => (stale = true))
    if (!save('last', l.id)) noStore.value = true
    tab.value = 0
    step.value = 1
    answer.value = ''
    example.value = undefined
    minutes.value = []
    visited.value = false
    request++
    period.value = 5
    events.value = []
    pair.value = []
    blind.value = undefined
    problem.value = ''
    rule.value = l.key
    try {
      const [names, samples] = await Promise.all([
        stocks.value.length ? stocks.value : load<Stocks>('stocks'),
        load<{ key: string; intraday: boolean; row: Signal }[]>('samples'),
      ])
      if (stale) return
      stocks.value = names
      const { row: r, key, intraday } = samples[l.id - 1]
      if (key !== l.key) throw Error()
      focusStock.value = r[0]
      const [data, minuteData] = await Promise.all([
        load<Bar[]>(names[r[0]][0]),
        intraday ? load<Record<string, Bar[]>>('minutes') : undefined,
      ])
      if (stale) return
      if (data[r[1]][0] !== r[2]) throw Error()
      bars.value = data
      minutes.value = minuteData?.[r[2]] ?? []
      example.value = r
    } catch {
      if (!stale) problem.value = '无法读取学习行情，请检查本机学习数据是否已生成。'
    }
  },
  { immediate: true },
)
</script>
<template>
  <div class="school">
    <div class="pathline">
      <button class="link" @click="openDirectory"><List /> 课程目录</button><ChevronRight /> 第
      {{ lesson.chapter }} 章　{{ chapters[lesson.chapter - 1] }}
      <span class="push">{{ done.length }} / {{ lessons.length }} 已学</span>
    </div>
    <h1>{{ lesson.title }}</h1>
    <div class="ltabs">
      <button
        v-for="(title, i) in tabs"
        :key="title"
        :disabled="!example"
        :class="{ active: tab === i }"
        @click="switchTab(i)"
      >
        <component :is="[BookOpen, Columns2, ChartColumn, Play][i]" />{{ title }}
      </button>
    </div>
    <div v-if="problem" class="warn">
      {{ problem }} <button class="link" @click="retry++">重新加载</button>
    </div>
    <template v-else-if="example">
      <template v-if="tab === 0">
        <div class="reading">
          <section class="sheet">
            <div class="flexline">
              <h3>{{ stocks[example[0]][1] }} · {{ example[2] }}</h3>
              <span class="tag push">{{ stocks[example[0]][0] }} · 后复权日线</span>
            </div>
            <LearnChart
              :key="lesson.id"
              :bars="bars"
              :index="example[1]"
              :pattern="lesson.key"
              :step="step"
              @step="step = $event"
            />
          </section>
          <section class="sheet steps">
            <div class="flexline">
              <h3>一起读这张图</h3>
              <small class="push">第 {{ step }} / 3 步</small>
            </div>
            <button
              v-for="([title, body], i) in reading.slice(0, 3)"
              :key="i"
              :class="{ on: step === i + 1 }"
              @click="step = i + 1"
            >
              <b>{{ i + 1 }}</b
              ><span
                ><strong>{{ title }}</strong
                >{{ body }}</span
              >
            </button>
            <button class="cta" @click="switchTab(1)">对照两种后续走势 <ArrowRight /></button>
          </section>
        </div>
        <section class="sheet takeaway">
          <Lightbulb />
          <div>
            <h3>{{ patterns[lesson.key][0] }} · 怎么理解？</h3>
            <p>{{ lesson.intro }}</p>
          </div>
          <button class="link push" @click="switchTab(3)">先猜再看 <ArrowRight /></button>
        </section>
        <div class="duo">
          <section class="sheet prose">
            <h3>跟着图做一遍</h3>
            <p>{{ lesson.how }}</p>
            <p>{{ reading[3][1] }}</p>
            <p v-if="lesson.id === 20 && sample[7] != null">
              凯莱英这一天的换手率为 {{ sample[7] }}%（BaoStock
              流通股口径）。下方统计按缩量筛选，未按换手率筛选。
            </p>
            <p v-if="lesson.id === 21 && sample[6]">
              这一天实际成交约 {{ (sample[6] / 1e8).toFixed(2) }} 亿元，按图示成交量估算平均每股约
              {{ price(sample[6] / sample[5]) }} 元（成交额来自 BaoStock）。
            </p>
            <p class="note">
              图中筛选条件　{{ patterns[lesson.key][1] }}。点按或滑动查看某一根，数字对应右侧读图步骤。
            </p>
          </section>
          <section class="sheet prose">
            <h3>容易看错的地方</h3>
            <p>{{ lesson.risk }}</p>
            <h3>随堂判断 · {{ lesson.quiz }}</h3>
            <div class="flexline">
              <button
                class="chip"
                v-for="v in ['是', '否']"
                :class="{ chosen: answer === v }"
                :key="v"
                @click="answer = v"
              >
                {{ v }}</button
              ><strong aria-live="polite" v-if="answer">{{
                answer === lesson.answer ? '答对了' : '再想一想'
              }}</strong>
            </div>
            <p v-if="answer" class="note">{{ answer === lesson.answer ? lesson.intro : lesson.risk }}</p>
          </section>
        </div>
        <section class="sheet" v-if="minutes.length">
          <h3>拆开这一天 · {{ example[2] }} 的五分钟图</h3>
          <p class="note">
            BaoStock · 不复权 ·
            每根按时段结束时间标记，午休不画柱。请在本图内比较价格。没有盘中挂单和撤单记录。
          </p>
          <LearnChart simple :bars="minutes" :index="minutes.length - 1" />
          <a
            class="link"
            href="https://investor.szse.cn/institute/rules/t20230629_601434.html"
            target="_blank"
            rel="noopener"
            >深交所投教 · 交易时段</a
          >　<a
            class="link"
            href="https://www.szse.cn/www/investor/knowledge/stock/deal/t20171016_538498.html"
            target="_blank"
            rel="noopener"
            >竞价撤单规则</a
          >
        </section>
        <div v-if="lesson.chapter === 13" class="duo">
          <section v-for="week in [true, false]" :key="String(week)" class="sheet">
            <h3>{{ week ? '周' : '月' }} K · 截至 {{ example[2] }}</h3>
            <p class="note">日期为周期内最后一根日线。最后一个周期可能尚未结束。</p>
            <LearnChart
              simple
              :bars="groupBars(dayBars, week)"
              :index="groupBars(dayBars, week).length - 1"
            />
          </section>
        </div>
      </template>
      <div v-if="tab !== 0 && tab !== 2" class="sheet flexline">
        <strong>{{ patterns[rule][0] }}</strong
        ><span>{{ patterns[rule][1] }}。</span
        ><button v-if="rule !== lesson.key" class="link" @click="changeRule(lesson.key)">恢复本课形态</button>
      </div>
      <p v-if="tab !== 0 && !events.length">正在载入历史事件…</p>
      <template v-if="tab === 1 && events.length">
        <div class="flexline">
          <h3>信号后第 {{ period }} 个交易日</h3>
          <button
            v-for="p in periods"
            :key="p"
            class="chip"
            :class="{ chosen: p === period }"
            @click="period = p"
          >
            {{ p }} 日</button
          ><button class="link push" @click="switchTab(2)">自选两个案例 <ArrowRight /></button>
        </div>
        <div class="duo">
          <Case
            v-for="(row, i) in pair"
            :key="i"
            :event="row"
            :stocks="stocks"
            :pattern="rule"
            :future="period"
            >{{ i ? 'B' : 'A' }}　</Case
          >
        </div>
        <section class="sheet prose">
          <h3>从信号日往右数 {{ period }} 根</h3>
          <p>
            默认各选一例上涨和下跌，优先同股。蓝色竖带是触发日，右侧为真实后续。切换期限会重选样本。两例只用于读图，完整比例见六年统计。
          </p>
          <button class="link" @click="pickPair">重选正反案例</button>
        </section>
      </template>
      <Statistics
        v-if="visited"
        v-show="tab === 2"
        :events="events"
        :stocks="stocks"
        :pattern="rule"
        :target="focusStock"
        v-model="period"
        @choose="choose"
        @change="changeRule"
      />
      <div v-if="tab === 3 && blind" class="reading">
        <Case :event="blind" :stocks="stocks" :pattern="rule" :future="count" :blind="count < 5" />
        <section class="sheet prose">
          <h3>第 5 根收盘相对信号日会怎样？</h3>
          <p>先写理由，再锁定方向。右侧行情会按交易日逐根展开。</p>
          <textarea
            aria-label="盲测理由"
            :disabled="!!guess"
            placeholder="我观察到… 如果出现… 就推翻判断"
            v-model="reason"
            maxlength="500"
          ></textarea>
          <div class="flexline">
            <button
              v-for="s in ['上涨', '下跌', '持平']"
              :key="s"
              :disabled="!!guess"
              :class="['chip', { chosen: s === guess }]"
              @click="guess = s"
            >
              {{ s }}
            </button>
          </div>
          <p v-if="guess">已选{{ guess }} · 已揭晓 {{ count }} / 5 根</p>
          <div v-if="guess && count < 5" class="flexline">
            <button class="cta" @click="reveal(count + 1)">下一交易日</button
            ><button class="link" @click="reveal(5)">看第 5 日</button>
          </div>
          <p v-if="count === 5">
            {{ guess === log[0].actual ? '方向一致' : '方向不同' }}，实际{{ log[0].actual }}
            {{ log[0].change }}。复查中间出现过的高低点，哪一天最考验你的判断？
          </p>
          <button class="link" @click="randomCase">换一道题</button>
        </section>
      </div>
      <section v-if="tab === 3 && log.length" class="sheet prose">
        <h3>本机复盘 · 最近 {{ log.length }} 次</h3>
        <p v-for="(r, i) in log" :key="i">
          {{ r.date }} {{ r.stock }} · {{ r.pattern }}　判断{{ r.guess }}，实际{{ r.actual }}
          {{ r.change }}　{{ r.reason }}
        </p>
      </section>
      <section class="sheet prose">
        <h3>我的笔记 · 第 {{ lesson.id }} 节</h3>
        <textarea
          v-model="notes[lesson.id]"
          aria-label="我的笔记"
          placeholder="写下看图依据和可能看错的地方，自动保存在本机浏览器"
          maxlength="3000"
        ></textarea>
        <div class="flexline">
          <button class="chip" @click="mark">
            <Check v-if="done.includes(lesson.id)" />{{
              done.includes(lesson.id) ? '已学完' : '标记学完'
            }}</button
          ><a class="link push" v-if="lesson.id > 1" :href="'#learn/' + (lesson.id - 1)">上一节</a
          ><a class="link" v-if="lesson.id < lessons.length" :href="'#learn/' + (lesson.id + 1)">下一节 →</a>
        </div>
        <p v-if="noStore">浏览器未能保存本机记录，请检查可用空间和隐私设置。</p>
      </section>
    </template>
    <p v-else>正在载入课程与历史行情…</p>
    <details class="source">
      <summary>
        数据与口径 · 腾讯证券后复权日线 · 2020-12-09 至 2026-12-08 · {{ stocks.length }} 只股票
      </summary>
      <p>
        从 2020 年 12 月沪深 300
        名单中抽样，补入四只课程指定股票，要求有足够数据且覆盖分段边界。使用样本名单中的简称。数据完整性筛选可能排除退市及长期停牌股票，存在选择偏差。日线从
        2020-06-01 开始预热。
      </p>
      <p>
        价格经过后复权调整，不能当作当时真实成交价。量由手换算成股，精度受来源限制。按触发日收盘至第 N
        根有效日线收盘的变化统计，剔除零成交记录，不补停牌日。显示数值会四舍五入。阶段只用信号前数据。
      </p>
      <p>
        每次事件等权，上涨占比为上涨次数除以涨跌平总次数。结果未扣成本，也没有模拟成交。历史占比不代表未来概率，课程只用于学习。分时、换手率与成交额补充数据来自
        <a href="https://baostock.com/mainContent?file=pythonAPI.md" target="_blank" rel="noopener"
          >BaoStock</a
        >。
      </p>
    </details>
    <dialog ref="directory" aria-label="课程目录" class="courseDialog">
      <div class="catalogHead">
        <div class="flexline">
          <h3>{{ chapters.length }} 章 · {{ lessons.length }} 节课</h3>
          <button class="push" aria-label="关闭目录" @click="directory?.close()"><X /></button>
        </div>
        <input type="search" v-model="search" placeholder="搜索课名、概念或章节" />
      </div>
      <div class="catalogList">
        <template v-for="(c, i) in menu" :key="i"
          ><template v-if="c.list.length"
            ><h3>{{ i + 1 }}　{{ c.title }}</h3>
            <a
              v-for="l in c.list"
              :key="l.id"
              :href="'#learn/' + l.id"
              :class="{ islesson: l.id === lesson.id }"
              @click="closeDirectory"
              ><span>{{ String(l.id).padStart(2, '0') }}</span
              >{{ l.title }}<Check v-if="done.includes(l.id)" class="push" /></a></template
        ></template>
        <p v-if="!menu.some((c) => c.list.length)">没有找到匹配课程。</p>
      </div>
    </dialog>
  </div>
</template>
