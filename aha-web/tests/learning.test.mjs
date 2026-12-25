import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { learningDir } from '../tools/storage.mjs'
import {
  rules,
  stage,
  match,
  indicators,
  selectEvents,
  tally,
  start,
  end,
  periods,
} from '../src/features/learn/analysis.mjs'
const read = (k) => JSON.parse(readFileSync(join(learningDir, k + '.json'), 'utf8'))

test('16 章 74 节有独立标题、讲解、误区、问题和可计算的形态', () => {
  const lines = readFileSync(new URL('../src/features/learn/lessons.txt', import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/)
  const lessons = lines.filter((x) => !x.startsWith('#')).map((x) => x.split('|'))
  assert.equal(lines.length - lessons.length, 16)
  assert.equal(lessons.length, 74)
  assert.equal(new Set(lessons.map((x) => x[0])).size, 74)
  for (const [title, key, intro, how, risk, quiz, answer] of lessons) {
    assert.ok(key in rules, title)
    assert.ok([intro, how, risk, quiz].every(Boolean), title)
    assert.ok(['是', '否'].includes(answer))
  }
})
test('时段只影响有效事件，首次和剔除重叠在每股内独立计算', () => {
  const rows = [
    [0, 1, start, 0, 1, -1, 0],
    [0, 6, start, 1, 0, 1, 0],
    [0, 7, end, 2, 1, 0, 0],
    [1, 2, end, 1, -1, 1, null],
  ]
  const get = (mode) => selectEvents(rows, 5, start, end, mode)
  assert.deepEqual(get('first'), [rows[0], rows[3]])
  assert.deepEqual(get('skip'), [rows[0], rows[2], rows[3]])
  assert.deepEqual(tally(get('all'), 5), { n: 4, up: 2, down: 1, flat: 1, rate: '50.0%' })
  assert.equal(selectEvents(rows, 10, end, end, 'all').length, 1)
})
test('阶段忽略触发当日，量和前高窗口不含当日，也不使用未来', () => {
  const bars = Array.from({ length: 62 }, (_, i) => ['', 10, 10, 10, 10, 100])
  bars[60] = ['', 10, 11, 11, 10, 100]
  bars[61] = ['', 11, 11.1, 12, 10, 150]
  const first = match(bars, indicators(bars), 61)
  assert.ok(first.includes('breakout'))
  assert.equal(stage(bars, 61), 2)
  bars.push(['', 2, 1, 2000, 1, 9999])
  assert.deepEqual(match(bars, indicators(bars), 61), first)
  bars[60][2] = 9
  assert.equal(stage(bars, 61), 0)
  bars[61][5] = 149
  assert.ok(!match(bars, indicators(bars), 61).includes('breakout'))
})
test(
  '逐条核对真实案例的日期、阶段、未来有效收盘和横纵汇总',
  { skip: !existsSync(join(learningDir, 'stocks.json')) },
  () => {
    const universe = read('stocks')
    assert.equal(universe.length, 196)
    const data = universe.map(([code]) => read(code))
    const samples = read('samples')
    assert.equal(samples.length, 74)
    assert.equal(new Set(samples.map(s=>s.row.slice(0,2).join('/'))).size,74)
    assert.ok(new Set(samples.map(s=>s.row[0])).size >= 50)
    for (const {key, row: [id, i, date], intraday} of samples) {
      const bars = data[id].slice(0, i+1)
      assert.equal(bars.at(-1)[0],date)
      assert.ok(match(bars,indicators(bars),i).includes(key), key)
      if(intraday) assert.equal(read('minutes')[date].length,48)
    }
    for (const key in rules) {
      const events = read(key)
      for (const [id, i, d, s, ...outcomes] of events) {
        const bars = data[id]
        assert.equal(d, bars[i][0])
        assert.ok(d >= start && d <= end)
        const diff = (bars[i - 1][2] - bars[i - 61][2]) / bars[i - 61][2]
        if (Math.abs(Math.abs(diff) - 0.1) > 1e-9) assert.equal(s, diff >= 0.1 ? 2 : diff <= -0.1 ? 0 : 1)
        periods.forEach((n, j) => {
          const later = bars[i + n]?.[2]
          if (later === undefined) assert.equal(outcomes[j], null)
          else
            assert.ok(
              outcomes[j] != null &&
                Math.abs(outcomes[j] - ((later - bars[i][2]) * 100) / bars[i][2]) < 0.00000051,
            )
        })
      }
      const rows = selectEvents(events, 5, start, end, 'all')
      assert.ok(rows.some((r) => r[5] < 0) && rows.some((r) => r[5] > 0))
      const x = tally(rows, 5)
      assert.equal(x.up + x.down + x.flat, x.n)
    }
    const expected = []
    data.forEach((bars, id) => {
      bars.forEach(([d, , c, , , v], i) => {
        if (d < start || i + 5 >= bars.length) return
        const highest = Math.max(...bars.slice(i - 20, i).map((b) => b[3]))
        const amount = bars.slice(i - 5, i).reduce((t, b) => t + b[5], 0)
        if (c > highest && 10 * v >= 3 * amount) expected.push([id, i])
      })
    })
    const rows = selectEvents(read('breakout'), 5, start, end, 'all')
    assert.deepEqual(
      rows.map((r) => r.slice(0, 2)),
      expected,
    )
    const counts = [0, 1, 2].map((s) =>
      tally(
        rows.filter((r) => r[0] === 0 && r[3] === s),
        5,
      ),
    )
    assert.equal(
      counts.reduce((n, x) => n + x.n, 0),
      rows.filter((r) => r[0] === 0).length,
    )
    const minutes = read('minutes')
    for (const [d, day] of Object.entries(minutes)) {
      assert.equal(day.length, 48)
      const daily = data[2].find((x) => x[0] === d)
      assert.ok(daily && daily[6] > 0 && daily[7] > 0)
      assert.equal(Math.sign(day.at(-1)[2] - day[0][1]), Math.sign(daily[2] - daily[1]))
    }
  },
)
