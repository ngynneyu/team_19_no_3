import assert from 'node:assert/strict'
import test from 'node:test'
import { chartConfig, charts, hasReportActivity } from '../src/services/reportCharts.js'

test('report chart gives exact Vietnamese currency tooltips even for 1 đồng or an unsafe integer', () => {
  const report = Object.freeze({
    months: Object.freeze(['2026-10', '2026-11', '2026-12']),
    revenue: Object.freeze([1, 2000000, '9990998990009001']),
    paid: Object.freeze([0, 500000, '9990998990009001']),
  })
  const config = chartConfig(report, charts[2])
  assert.deepEqual(config.data.labels, ['10/2026', '11/2026', '12/2026'])
  assert.deepEqual(config.data.datasets[0].data.slice(0, 2), [0.000001, 2])
  assert.deepEqual(config.data.datasets[1].data.slice(0, 2), [0, 0.5])
  const label = (datasetIndex, dataIndex) => config.options.plugins.tooltip.callbacks.label({
    datasetIndex, dataIndex, dataset: config.data.datasets[datasetIndex],
  })
  assert.equal(label(0, 0), '10/2026 · Doanh thu: 0,000001 triệu đồng')
  assert.equal(label(1, 1), '11/2026 · Đã thu: 0,5 triệu đồng')
  assert.equal(label(0, 2), '12/2026 · Doanh thu: 9.990.998.990,009001 triệu đồng')
  assert.ok(Number.isFinite(config.data.datasets[0].data[2]))
  config.data.datasets[0].data[0] = 0
  assert.equal(report.revenue[0], 1)
})

test('opening balance alone is empty and a valid zero-price order still enables charts', () => {
  const kpi = { new_customers: 0, converted: 0, orders: 0, total_customers: 6, debt: 150000 }
  assert.equal(hasReportActivity({ kpi }), false)
  assert.equal(hasReportActivity({ kpi: { ...kpi, orders: 1 } }), true)
  assert.equal(hasReportActivity({ kpi: { ...kpi, converted: 1 } }), true)
})
