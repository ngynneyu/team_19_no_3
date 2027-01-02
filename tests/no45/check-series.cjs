// Offline, read-only replay of the three independently captured sources.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const keys = ['new_customers', 'converted', 'total_customers', 'revenue', 'paid', 'orders']
const money = key => ['revenue', 'paid', 'debt', 'average'].includes(key)
const format = (v, key) => v === null ? '—' : key === 'conversion' ? v.toLocaleString('vi-VN') + '%'
  : BigInt(v).toLocaleString('vi-VN') + (money(key) ? ' đ' : '')
const million = v => (v / 1000000n + ',' + String(v % 1000000n).padStart(6, '0')).replace(/0+$/, '').replace(/,$/, '')
const title = ['case', 'owner', 'from', 'to', 'ym', 'field', 'SQL_50', 'JSON_47', 'Vue_BB',
  'expected', 'unit', 'chart', 'delta_JSON', 'delta_Vue', 'result'].join('\t')

function exact(v, key, loc) {
  if (Number.isSafeInteger(v) && v >= 0) return BigInt(v)
  if (money(key) && typeof v === 'string' && /^[1-9]\d{15,18}$/.test(v)
    && BigInt(v) > BigInt(Number.MAX_SAFE_INTEGER) && BigInt(v) <= 9223372036854775807n) return BigInt(v)
  throw Error(loc + ' invalid ' + JSON.stringify(v))
}
function timeline(from, to) {
  for (const ym of [from, to]) assert.match(ym, /^[1-9]\d{3}-(0[1-9]|1[012])$/)
  const months = []
  const d = new Date(from + '-01T00:00:00Z')
  while (d.toISOString().slice(0, 7) <= to) {
    months.push(d.toISOString().slice(0, 7))
    assert.ok(months.length <= 24)
    d.setUTCMonth(d.getUTCMonth() + 1)
  }
  assert.ok(months.length)
  return months
}
function check({ id, owner, from, to, today, sql, json, vue, charts }) {
  const tag = `${id} U${owner} ${from}..${to}`
  for (const [name, source] of Object.entries({ sql, json, vue })) {
    assert.ok(source && typeof source === 'object', tag + ' missing ' + name)
  }
  const months = timeline(from, to)
  const p = sql.params
  assert.deepEqual([p.status, p.owner_id, p.from_ym, p.to_ym, p.today, p.n],
    ['OK', owner, from, to, today, months.length], tag + ' params')
  assert.deepEqual(Object.keys(json).sort(), ['code', 'data', 'errors', 'message', 'success'])
  assert.deepEqual([json.code, json.success, json.message, json.errors], [200, true, 'OK', {}])
  const data = json.data
  assert.ok(data?.kpi && Array.isArray(data.top_customers), tag + ' JSON KPI/top')
  assert.deepEqual(data.months, months, tag + ' JSON months')
  assert.deepEqual(sql.months.map(m => m.ym), months, tag + ' SQL months')
  assert.ok(Array.isArray(vue.rows) && vue.rows.length === months.length, tag + ' Vue rows')
  const k = data.kpi
  const empty = k.new_customers === 0 && k.converted === 0 && k.orders === 0
  const lines = []
  let running = exact(sql.opening, 'opening', tag)
  for (const [j, key] of keys.entries()) {
    const a = data[key]
    assert.ok(Array.isArray(a) && a.length === months.length, tag + ' ' + key + ' length')
    let sum = 0n
    for (const [i, ym] of months.entries()) {
      const loc = tag + ' ' + ym + ' ' + key
      const ref = exact(sql.months[i][key], key, loc + ' SQL')
      const actual = exact(a[i], key, loc + ' JSON')
      const row = vue.rows[i]
      assert.ok(Array.isArray(row) && row.length === 7, loc + ' Vue length')
      assert.equal(row[0], ym.slice(5) + '-' + ym.slice(0, 4), loc + ' Vue month')
      const cell = row[j + 1]
      if (actual !== ref || cell !== format(ref, key)) {
        throw Error(`${loc} SQL=${ref} JSON=${actual} Δ=${actual - ref} Vue=${cell} expected=${format(ref, key)}`)
      }
      if (key === 'total_customers') {
        running += BigInt(data.new_customers[i])
        assert.equal(ref, running, loc + ' opening + new')
      } else sum += actual
      const expected = empty ? 'Không vẽ' : money(key) ? million(ref) : ref
      const unit = money(key) ? 'triệu đồng' : key === 'orders' ? 'đơn' : 'khách'
      let rendered = 'Chưa triển khai'
      if (charts !== undefined) {
        if (empty) {
          assert.equal(charts, null, loc + ' chart in empty period')
          rendered = 'Không vẽ'
        } else {
          const series = charts[key]
          assert.equal(series.values.length, months.length, loc + ' chart length')
          assert.equal(series.tooltips.length, months.length, loc + ' tooltip length')
          assert.equal(series.values[i], money(key) ? Number(ref) / 1e6 : Number(ref), loc + ' chart value')
          rendered = series.tooltips[i]
        }
      }
      lines.push([id, owner, from, to, ym, key, ref, actual, cell, expected, unit, rendered, 0, 0, 'OK'].join('\t'))
    }
    assert.equal(exact(k[key], key, tag), key === 'total_customers' ? running : sum, tag + ' KPI ' + key)
  }
  assert.deepEqual(k, sql.kpi, tag + ' KPI vs SQL')
  assert.deepEqual(data.top_customers, sql.top, tag + ' top vs SQL')
  assert.ok(Array.isArray(sql.top) && sql.top.length <= 5 && !!sql.top.length === !!k.orders)
  const cards = ['total_customers', 'new_customers', 'conversion', 'revenue', 'orders', 'average', 'debt']
  assert.deepEqual(vue.cards, Object.fromEntries(cards.map(key => [key, format(k[key], key)])), tag + ' cards')
  assert.deepEqual(vue.top, sql.top.map(c => [c.code, c.name, format(c.orders, 'orders'), format(c.revenue, 'revenue'),
    format(c.share, 'conversion'), '#customer?id=' + c.id]), tag + ' No9')
  assert.equal(vue.empty, Number(empty), tag + ' empty')
  return lines
}
function table(samples) {
  assert.ok(Array.isArray(samples) && samples.length > 0)
  assert.equal(new Set(samples.map(s => s.id)).size, samples.length)
  return [title, ...samples.flatMap(check)].join('\n') + '\n'
}
// Historical SQL exports are a separate contract check, never extra HTTP or Vue observations.
function compareExport(samples) {
  const file = path.resolve(__dirname, '../../../crm50/docs/testing/issue-50-sql/samples.jsonl')
  const raw = fs.readFileSync(file, 'utf8')
  console.log('#50 samples SHA-256', require('node:crypto').createHash('sha256').update(raw).digest('hex'))
  const exports = raw.trim().split(/\r?\n/).map(line => JSON.parse(line))
  assert.ok(exports.length > 0)
  const common = new Map([['U1', 'seed-1'], ['U2', 'seed-2'], ['24m', 'long-1']])
  for (const { label, owner, from, to, report, period } of exports) {
    const months = timeline(from, to)
    assert.deepEqual(report.months, months, label)
    for (const key of keys) {
      const tag = label + ' ' + key
      assert.equal(report[key].length, months.length, tag)
      const values = report[key].map(v => exact(v, key, tag))
      const total = key === 'total_customers' ? values.at(-1) : values.reduce((a, b) => a + b, 0n)
      assert.equal(total, exact(report.kpi[key], key, tag), tag)
    }
    const { orders, revenue, paid } = report.kpi
    assert.deepEqual([orders, revenue, paid], [period.valid_count, period.revenue, period.paid], label)
    if (!common.has(label)) continue
    const s = samples.find(x => x.id === common.get(label))
    assert.deepEqual([owner, from, to], [s.owner, s.from, s.to], label + ' different seed or period')
    assert.deepEqual(report, s.json.data, label + ' full report')
    common.delete(label)
  }
  assert.equal(common.size, 0, 'missing #50 seed samples')
  console.log(exports.length, 'static SQL reports OK. U1, U2 and 24m match captured JSON.')
}
if (require.main === module) {
  const dir = path.resolve(__dirname, '../../docs/testing/issue-45-no14')
  const compare = process.argv[2] === '--samples50'
  const integrated = process.argv[2] === '--integrated'
  const folder = integrated ? path.join(dir, 'integrated') : dir
  const input = compare || integrated ? undefined : process.argv[2]
  const samples = JSON.parse(fs.readFileSync(input || path.join(folder, 'observations.json'), 'utf8'))
  const result = table(samples)
  if (!input) assert.equal(result, fs.readFileSync(path.join(folder, 'series.tsv'), 'utf8'), 'series.tsv stale')
  if (compare) compareExport(samples)
  const three = samples.find(s => s.id === 'three')
  const controls = {
    'wrong order': s => s.json.data.months.reverse(),
    'missing entry': s => s.json.data.converted.pop(),
    'one dong': s => s.json.data.paid[1]++,
    'wrong cell': s => { s.vue.rows[1][4] = '1 đ' },
    'invalid zero': s => { s.json.data.orders[1] = null },
    'SQL opening': s => { s.sql.opening++ },
    'missing Vue': s => { delete s.vue },
  }
  if (three) for (const [label, mutate] of Object.entries(controls)) {
    const copy = structuredClone(three)
    mutate(copy)
    assert.throws(() => check(copy))
    console.log('Rejected:', label)
  }
  const large = samples.find(s => s.id === 'large')
  if (large) {
    const copy = structuredClone(large)
    const [amount] = copy.json.data.revenue
    assert.ok(BigInt(amount) > BigInt(Number.MAX_SAFE_INTEGER))
    copy.json.data.revenue[0] = Number(amount)
    assert.throws(() => check(copy), /revenue JSON invalid/)
    console.log('Rejected: unsafe money converted to Number')
  }
  console.log(samples.length, 'cases,', result.trimEnd().split('\n').length - 1, 'points OK')
}
module.exports = { check, table }
