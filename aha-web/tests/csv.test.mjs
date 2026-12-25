import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readBars } from '../src/csv.mjs'
const sample =
  '日期,开盘,最高,最低,收盘,成交量,可买\n2025-01-01,10,12,9,11,200,0\n2025-01-02,11,12,10,10,500,1'
test('中文列及交易状态', () => {
  assert.equal(readBars(sample)[0].buyable, false)
})
test('定位错行和重复日期', () => {
  assert.throws(() => readBars(sample.replace('01-02', '01-01')), /第 3 行/)
  assert.throws(() => readBars(sample.replace('10,12', '10,5')), /第 2 行/)
  assert.throws(() => readBars(sample.replace('500', '-1')), /成交量/)
})
