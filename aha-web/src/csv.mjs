import Papa from 'papaparse'

export function readBars(text) {
  const parsed = Papa.parse(text.trim(), { skipEmptyLines: 'greedy' })
  if (parsed.errors.length) throw Error('CSV 格式错误，请检查分隔符和引号')
  const [header, ...rows] = parsed.data
  const names = ['date', 'open', 'high', 'low', 'close', 'volume', 'buyable', 'sellable']
  const cn = ['日期', '开盘', '最高', '最低', '收盘', '成交量', '可买', '可卖']
  const cols = header?.map((s) => s.trim().toLowerCase()) || []
  const indices = names.map((key, i) => cols.findIndex((s) => s === key || s === cn[i]))
  if (indices.slice(0, 6).includes(-1)) throw Error('缺少日期、开盘、最高、最低、收盘或成交量列')
  if (rows.length < 2 || rows.length > 10000) throw Error('请导入 2 至 10000 行日线')
  let prev = ''
  return rows.map((row, i) => {
    const fields = indices.map((j) => (j < 0 ? '1' : row[j]?.trim()))
    const [time, ...values] = fields
    const [open, high, low, close, volume, buy, sell] = values.map(Number)
    function fail(msg) {
      throw Error('第 ' + (i + 2) + ' 行 · ' + msg)
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(time) ||
      isNaN(Date.parse(time)) ||
      new Date(time).toISOString().slice(0, 10) !== time
    )
      fail('请使用有效日期 YYYY-MM-DD')
    if (time <= prev) fail('日期须从早到晚且不重复')
    prev = time
    if (
      !values
        .slice(0, 4)
        .every((x) => /^\d+(\.\d{1,4})?$/.test(x) && Number(x) > 0 && Number(x) <= 1000000) ||
      high < Math.max(open, close) ||
      low > Math.min(open, close)
    )
      fail('开高低收价格不合法')
    if (!/^\d+$/.test(values[4]) || volume > 1e15) fail('成交量须为非负整数')
    if (!values.slice(5).every((x) => /^[01]$/.test(x))) fail('可买、可卖只能为 0 或 1')
    return { time, open, high, low, close, volume, buyable: !!buy, sellable: !!sell }
  })
}

export function download(name, rows) {
  const content = Papa.unparse(rows, { escapeFormulae: /^[=+@\t\r]/ })
  const url = URL.createObjectURL(new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
