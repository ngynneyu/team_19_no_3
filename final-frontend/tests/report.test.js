import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { defaultPeriod, displayMonth, apiMonth, periodErrors, validReport, money, percent } from '../src/services/report.js'

test('No14 chỉ gửi hai tháng, cookie và signal qua GET', async () => {
  const { signal } = new AbortController()
  const api = createApiClient({
    fetcher(url, options) {
      assert.equal(url.pathname, '/app/controller/report.php')
      assert.equal(url.search, '?from=2024-02&to=2024-03')
      assert.equal(options.method, 'GET')
      assert.equal(options.credentials, 'include')
      assert.equal(options.signal, signal)
      return Response.json({ success: true, code: 200, message: '', data: {}, errors: {} })
    },
  })
  await api.getReport({ from: '2024-02', to: '2024-03', user_id: 2, signal })
})

test('No14 chuyển tháng, năm và ngày 29–31 theo giờ Việt Nam', () => {
  assert.equal(displayMonth('2026-09'), '09/2026')
  assert.equal(displayMonth('2026-09', '-'), '09-2026')
  assert.equal(apiMonth(' 09/2026 '), '2026-09')
  assert.equal(apiMonth('09/2026'), '2026-09')
  assert.equal(apiMonth('2026-09'), '2026-09')
  assert.deepEqual(defaultPeriod(new Date('2024-02-29T17:00:00Z')), { from: '2023-04', to: '2024-03' })
  assert.deepEqual(defaultPeriod(new Date('2024-01-31T16:59:59Z')), { from: '2023-02', to: '2024-01' })
})

for (const [from, to, fields] of [
  ['', '', ['from', 'to']], ['', '2024-03', ['from']], ['2024-02', '', ['to']],
  ['2024-03', '2024-02', ['from']], ['2024-03', '2024-04', ['to']],
  ['2024-03', '2024-03', []], ['2023-04', '2024-03', []],
  ['2022-04', '2024-03', []], ['2022-03', '2024-03', ['to']],
  ...['2024-00', '2024-13', '2024-2', '0000-02', '2024-02-01', ['2024-02'], ' 2024-03', 'x']
    .map(value => [value, value, ['from', 'to']]),
]) {
  test('No14 lọc ' + JSON.stringify([from, to]), () => {
    assert.deepEqual(Object.keys(periodErrors({ from, to }, '2024-03')), fields)
  })
}

test('No14 từ chối phản hồi lệch kỳ, thiếu KPI, sai kiểu, thiếu ID và tiền mất chính xác', () => {
  const period = { from: '2024-02', to: '2024-02' }
  const value = '9990998990009001'
  const data = {
    months: ['2024-02'], new_customers: [1], total_customers: [2], converted: [2],
    orders: [10001], revenue: [value], paid: [0],
    kpi: {
      total_customers: 2, new_customers: 1, converted: 2, conversion: 200,
      orders: 10001, revenue: value, paid: 0, average: 998999999001, debt: value, debt_count: 10001,
      change_direction: { total_customers: 1, new_customers: null, orders: 0, revenue: -1 },
      change: { total_customers: 100, new_customers: null, orders: 0, revenue: -10 },
    },
    top_customers: [{ id: 9, name: '<b>', code: 'KH00001', orders: 10001, revenue: value, share: 100 }],
  }
  assert.ok(validReport(data, period))
  const exact = '3333333333333166.7'
  const changed = (revenue, direction) => ({ ...data, kpi: { ...data.kpi,
    change: { ...data.kpi.change, revenue },
    change_direction: { ...data.kpi.change_direction, revenue: direction },
  } })
  assert.ok(validReport(changed(exact, 1), period))
  for (const [rate, direction] of [[exact, -1], [null, 0], [0, null], [1, 0], [-1, 1], [0, 2],
    [0, undefined], ['1.2', 1], [exact + 'x', 1], [exact + '0', 1], [Infinity, 1], [NaN, 0],
    [1e14, 1], [-101, -1], [0.01, 1], ['922337203685477580700.1', 1]]) {
    assert.equal(validReport(changed(rate, direction), period), false)
  }
  assert.equal(money(value), '9.990.998.990.009.001 đ')
  assert.equal(percent(-16.7), '-16,7%')
  assert.equal(percent(null), '—')
  assert.equal(money(null), '—')
  for (const change of [
    { months: ['2023-02'] }, { converted: [] }, { orders: [1] }, { total_customers: [1] },
    { revenue: [Number(value)] }, { revenue: ['123'] }, { revenue: ['1.000 đ'] },
    { kpi: null }, { kpi: { ...data.kpi, change: {} } }, { kpi: { ...data.kpi, debt_count: undefined } },
    ...[{ id: undefined }, { id: '1' }, { share: 101 }, { revenue: -1 }]
      .map(values => ({ top_customers: [{ ...data.top_customers[0], ...values }] })),
  ]) assert.equal(validReport({ ...data, ...change }, period), false)
})

test('No14 giữ phần mười lớn và không hiện âm 0', () => {
  assert.equal(percent('3333333333333166.7'), '3.333.333.333.333.166,7%')
  assert.equal(percent('922337203685477580700.0'), '922.337.203.685.477.580.700%')
  assert.equal(percent(-0), '0%')
})
