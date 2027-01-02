
const assert = require('node:assert/strict')
const { expect } = require('@playwright/test')
const canvas = '.report-charts canvas'
const fields = [
  ['bar', 'khách hàng', [['new_customers', 'Khách hàng mới'], ['converted', 'Chuyển đổi']]],
  ['line', 'khách hàng', [['total_customers', 'Tổng số khách hàng']]],
  ['bar', 'triệu đồng', [['revenue', 'Doanh thu'], ['paid', 'Đã thu']]],
  ['line', 'đơn hàng', [['orders', 'Số đơn hàng']]],
]
const alive = page => page.evaluate(() => Object.keys(window.Chart?.instances ?? {}))

async function checkCharts(page, months) {
  const active = months.some(m => m.new_customers || m.converted || m.orders)
  if (!active) {
    await expect(page.locator(canvas)).toHaveCount(0)
    assert.deepEqual(await alive(page), [])
    return null
  }
  await page.waitForFunction(selector => document.querySelectorAll(selector).length === 4 &&
    [...document.querySelectorAll(selector)].every(c => window.Chart?.getChart(c)?.chartArea), canvas)
  assert.equal((await alive(page)).length, 4)
  const actual = await page.locator(canvas).evaluateAll(canvases => canvases.map(c => {
    const chart = window.Chart.getChart(c)
    const { data, options, config } = chart
    return {
      version: window.Chart.version,
      type: config.type,
      labels: data.labels,
      scales: Object.keys(chart.scales),
      unit: options.scales.y.title.text,
      zero: options.scales.y.beginAtZero,
      stacked: [options.scales.x.stacked, options.scales.y.stacked],
      legend: options.plugins.legend.display,
      series: data.datasets.map((dataset, datasetIndex) => ({
        color: dataset.backgroundColor,
        values: dataset.data,
        labels: dataset.data.map((_, dataIndex) => options.plugins.tooltip.callbacks.label({
          dataset, datasetIndex, dataIndex,
        })),
        points: chart.getDatasetMeta(datasetIndex).data.length,
      })),
    }
  }))
  const labels = months.map(m => m.ym.slice(5) + '/' + m.ym.slice(0, 4))
  const observed = {}
  fields.forEach(([type, unit, series], i) => {
    const chart = actual[i]
    assert.deepEqual(
      [chart.version, chart.type, chart.labels, chart.scales, chart.unit, chart.zero, chart.stacked, chart.legend],
      ['4.4.1', type, labels, ['x', 'y'], unit, true, [false, false], series.length > 1],
    )
    series.forEach(([key, name], j) => {
      const { values, labels: tooltips, color, points } = chart.series[j]
      assert.equal(points, months.length)
      assert.equal(color, j === 0 ? '#2B8ADB' : '#C25E1C')
      assert.deepEqual(values, months.map(m => unit === 'triệu đồng' ? Number(m[key]) / 1e6 : m[key]))
      assert.deepEqual(tooltips, months.map((m, index) => {
        let amount = BigInt(m[key]).toLocaleString('vi-VN')
        if (unit === 'triệu đồng') {
          const digits = String(m[key]).padStart(7, '0')
          const decimal = digits.slice(-6).replace(/0+$/, '')
          amount = BigInt(digits.slice(0, -6)).toLocaleString('vi-VN') + (decimal ? ',' + decimal : '')
        }
        return labels[index] + ' · ' + name + ': ' + amount + ' ' + unit
      }))
      observed[key] = { values, tooltips }
    })
  })
  return observed
}

async function checkResponsive(page, evidence, id) {
  const original = page.viewportSize()
  const target = page.locator(canvas).nth(2)
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 950 })
    await page.waitForFunction(selector => [...document.querySelectorAll(selector)].every(c =>
      c.width > 0 && Math.abs(window.Chart.getChart(c).width - c.parentElement.clientWidth) < 2), canvas)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (id === 'pair-a' && [1440, 390].includes(width)) {
      const point = await target.evaluate(c => {
        const bar = window.Chart.getChart(c).getDatasetMeta(1).data[0]
        return { x: bar.x, y: (bar.y + bar.base) / 2 }
      })
      await target.scrollIntoViewIfNeeded()
      if (width === 390) {
        const box = await target.boundingBox()
        await page.touchscreen.tap(box.x + point.x, box.y + point.y)
      } else {
        await target.hover({ position: point })
      }
      await expect.poll(() => target.evaluate(c => window.Chart.getChart(c).tooltip.body?.flatMap(b => b.lines)))
        .toEqual(expect.arrayContaining([expect.stringContaining('Đã thu: 0,5 triệu đồng')]))
      if (evidence) await target.screenshot({ path: evidence + '/tooltip-' + width + '.png' })
    }
    if (evidence && width === 390 && id === 'pair-a') {
      await page.locator('.report-charts').screenshot({ path: evidence + '/mobile.png' })
    }
  }
  await page.setViewportSize(original)
}

module.exports = { alive, canvas, checkCharts, checkResponsive }
