import { displayMonth } from './report.js'

const integer = new Intl.NumberFormat('vi-VN')
const million = 1_000_000n
const blue = '#2B8ADB'
const orange = '#C25E1C'

export const charts = [
  { title: 'Khách hàng mới & chuyển đổi', type: 'bar', unit: 'khách hàng',
    series: [['new_customers', 'Khách hàng mới'], ['converted', 'Chuyển đổi']] },
  { title: 'Tổng số khách hàng (lũy kế)', type: 'line', unit: 'khách hàng',
    series: [['total_customers', 'Tổng số khách hàng']] },
  { title: 'Doanh thu & đã thu', type: 'bar', unit: 'triệu đồng',
    series: [['revenue', 'Doanh thu'], ['paid', 'Đã thu']] },
  { title: 'Số đơn hàng', type: 'line', unit: 'đơn hàng',
    series: [['orders', 'Số đơn hàng']] },
]

export function hasReportActivity({ kpi }) {
  return Boolean(kpi.new_customers || kpi.converted || kpi.orders)
}

function formatMillions(value) {
  const amount = BigInt(value)
  const fraction = String(amount % million).padStart(6, '0').replace(/0+$/, '')
  const whole = integer.format(amount / million)
  return fraction ? whole + ',' + fraction : whole
}

export function chartConfig(report, { type, unit, series }) {
  const money = unit === 'triệu đồng'
  const labels = report.months.map(month => displayMonth(month))
  const amounts = series.map(([key]) => [...report[key]])
  return {
    type,
    data: { labels, datasets: series.map(([, label], index) => {
      const color = index === 0 ? blue : orange
      return {
        label,
        data: amounts[index].map(value => money ? Number(value) / Number(million) : value),
        backgroundColor: color,
        borderColor: color,
        pointRadius: 3,
        pointHitRadius: 10,
      }
    }) },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: series.length > 1, position: 'bottom' },
        tooltip: { callbacks: {
          title: () => '',
          label: ({ dataIndex, datasetIndex, dataset }) => {
            const raw = amounts[datasetIndex][dataIndex]
            const value = money ? formatMillions(raw) : integer.format(raw)
            return labels[dataIndex] + ' · ' + dataset.label + ': ' + value + ' ' + unit
          },
        } },
      },
      scales: {
        x: { stacked: false, ticks: { maxRotation: 0 } },
        y: { stacked: false, beginAtZero: true, title: { display: true, text: unit },
          ticks: money ? {} : { precision: 0 } },
      },
    },
  }
}
