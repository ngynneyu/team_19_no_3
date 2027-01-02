const assert = require('node:assert/strict')
const fs = require('node:fs')

function dateAt(ym, offset, day = 1) {
  const [year, month] = ym.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, day)).toISOString().slice(0, 10)
}
const monthAt = (ym, offset) => dateAt(ym, offset).slice(0, 7)
const select = (row, fields) => Object.fromEntries(fields.split(' ').map(k => [k,row[k]]))
const numeric = v => typeof v === 'string' && /^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)
  && Math.abs(Number(v)) <= Number.MAX_SAFE_INTEGER ? Number(v) : v
// Keep money above 2^53-1 in the same lossless string form as the API.
const exact = n => numeric(String(n))
const series = ['new_customers','converted','total_customers','revenue','paid','orders']
const source = 'SOURCE database/tests/05_reconcile.sql\n'
const params = (owner, from, to, today) => `SET @owner=${owner}, @from_ym='${from}', @to_ym='${to}', @today_vn='${today}';\n`

function checkParams(sql, today) {
  const m = today.slice(0,7)
  const missing = ['owner','today_vn','from_ym','to_ym'].map(field =>
    params(1,m,m,today)+'SET @'+field+'=NULL;\n')
  for (const input of ['', ...missing, params("'1x'",m,m,today), params(0,m,m,today),params(9999,m,m,today),params(1,'2024-13',m,today),
    params(1,m,m,'2026-02-29'),params(1,m,monthAt(m,-1),today),params(1,m,monthAt(m,1),today),
    params(1,monthAt(m,-24),m,today)]) {
    const lines = sql(input + source).split('\n')
    assert.equal(lines.length,1)
    assert.match(lines[0],/^params\tINVALID\t/)
  }
  const two = sql(params(1,m,m,today) + source + 'SET @owner=2;\n' + source)
  assert.deepEqual(two.split('\n').filter(l => l.startsWith('params')).map(l => l.split('\t')[2]),['1','2'])
  console.log('PARAMS 13 invalid refused, U1 -> U2 same session')
}

function snapshot(sql, uid, from, to, today) {
  const input = params(uid,from,to,today)
  const raw = sql(input + source, true)
  const data = { customers:[], visits:[], orders:[], appointments:[], debts:[], months:[], top:[] }
  let fields
  for (const line of raw.split('\n')) {
    const [section,...cells] = line.split('\t')
    if (section === 'section') { fields = cells; continue }
    assert.equal(fields.length, cells.length, section)
    const row = Object.fromEntries(fields.map((field,i) => [field,cells[i] === 'NULL' ? null : numeric(cells[i])]))
    if (Array.isArray(data[section])) data[section].push(row)
    else data[section] = row
  }
  const { params:p, kpi:k, due, balance, customers, appointments, orders, debts, months } = data
  assert.equal(p.status, 'OK')
  assert.deepEqual([p.owner_id,p.from_ym,p.to_ym,p.today],[uid,from,to,today])
  assert.equal(p.previous_start,dateAt(from,-p.n))
  assert.equal(p.exclusive_end,dateAt(to,1))
  const report = { months: months.map(v => v.ym), top_customers:data.top,
    kpi:{ ...select(k,'total_customers new_customers converted conversion orders revenue paid average debt debt_count'),
      change_direction:{ total_customers:k.dir_total, new_customers:k.dir_new, orders:k.dir_orders, revenue:k.dir_revenue },
      change:{ total_customers:k.change_total, new_customers:k.change_new, orders:k.change_orders, revenue:k.change_revenue } } }
  assert.deepEqual(report.months,Array.from({length:p.n}, (_,i) => monthAt(from,i)))
  for (const key of series) {
    const a = report[key] = months.map(v => v[key])
    assert.equal(key === 'total_customers' ? a.at(-1) : exact(a.reduce((x,y) => x+BigInt(y),0n)), k[key], key)
  }
  let closing = k.opening
  for (const c of months) assert.equal(c.total_customers,closing += c.new_customers)
  for (const c of customers) assert.equal(c.next_contact_at,c.last_appointment,'latest visit ' + c.id)
  assert.deepEqual(balance,select(k,'debt_count debt'))
  assert.equal(data.no11.outstanding,k.debt)
  const range = data.period_orders
  assert.deepEqual([range.valid_count,range.revenue,range.paid,range.outstanding],
    [k.orders,k.revenue,k.paid,exact(BigInt(k.revenue)-BigInt(k.paid))])
  assert.equal(data.no11.total,orders.length)
  assert.equal(due.due_count,customers.filter(c => c.needs_care).length)
  assert.equal(appointments.length,Math.min(10,due.due_count))
  assert.equal(debts.length,Math.min(10,k.debt_count))
  const home = { today,...due,...balance,customers:appointments,orders:debts }
  return { ...data, report, home, input }
}

// Run the two independent draft SQL files on the same paused fixture.
function drafts(sql, s, apps) {
  const { kpi:k, params:p, input, orders, months, top, home:h } = s
  const outside = orders.filter(o => o.payment_status<3 && (o.order_date<p.period_start || o.order_date>=p.exclusive_end))
  const rows = arr => arr.map(r => Object.values(r))
  const compare = (file, expected) => {
    const query = fs.readFileSync(file,'utf8').replace(/^SET @(owner|from_ym|to_ym) = .*$/gm,'')
    assert.doesNotMatch(query,/^\s*(UPDATE|DELETE|INSERT|CREATE|ALTER|DROP|TRUNCATE|CALL|SOURCE|REPLACE)\b/im)
    const actual = sql(input + query).split('\n').map(line => line.split('\t').map(v => v === 'NULL' ? null : numeric(v)))
    assert.deepEqual(actual,expected)
  }
  compare(apps.find(a=>a.key==='pr78').reconciliation, [
    [k.opening,k.prev_new,k.prev_orders,k.prev_revenue,
      orders.filter(o => o.order_date>=p.period_start && o.order_date<p.exclusive_end).length,
      exact(outside.reduce((a,o) => a+BigInt(o.total_amount)-BigInt(o.paid_amount),0n))],
    Object.values(select(k,'total_customers new_customers converted conversion revenue paid orders average debt debt_count change_total change_new change_revenue change_orders')),
    ...rows(months),...rows(top),
  ])
  const groups = [...new Set(orders.map(o => o.payment_status))].sort().map(status => {
    const items = orders.filter(o => o.payment_status===status)
    return [status,items.length,status<3 ? exact(items.reduce((x,o)=>x+BigInt(o.total_amount)-BigInt(o.paid_amount),0n)) : 0]
  })
  compare(apps.find(a=>a.key==='pr79').reconciliation,[
    [h.due_count,h.overdue_count],...rows(h.customers),[h.debt_count,h.debt],...rows(h.orders),...groups,
    [orders.filter(o => o.payment_status!==4).length,s.no11.revenue,s.no11.paid,s.no11.outstanding],
  ])
}
module.exports = { exact, dateAt, monthAt, select, numeric, series, snapshot, checkParams, drafts }
