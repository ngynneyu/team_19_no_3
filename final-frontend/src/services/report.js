const monthFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', month: '2-digit', year: 'numeric',
})
const monthIndex = month => Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1
const monthAt = i => Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0')

export const displayMonth = (ym, separator = '/') => ym.replace(/^(\d{4})-(\d{2})$/, '$2' + separator + '$1')
export const apiMonth = text => text.trim().replace(/^(\d{2})\/(\d{4})$/, '$2-$1')

export function defaultPeriod(now = new Date()) {
  const parts = monthFormat.formatToParts(now)
  const part = type => parts.find(item => item.type === type).value
  const to = part('year') + '-' + part('month')
  return { from: monthAt(monthIndex(to) - 11), to }
}

export function periodErrors({ from, to }, current = defaultPeriod().to) {
  const errors = {}
  for (const [field, value] of Object.entries({ from, to })) {
    if (value == null || value === '') {
      errors[field] = field === 'from' ? 'Hãy chọn từ tháng.' : 'Hãy chọn đến tháng.'
    } else if (typeof value !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)) {
      errors[field] = 'Tháng không hợp lệ. Vui lòng dùng dạng MM/YYYY.'
    }
  }
  if (!errors.from && !errors.to) {
    if (from > to) errors.from = 'Từ tháng phải trước hoặc bằng Đến tháng.'
    if (to > current) errors.to = 'Không chọn tháng trong tương lai.'
    else if (monthIndex(to) - monthIndex(from) >= 24) errors.to = 'Chỉ xem tối đa 24 tháng.'
  }
  return errors
}

const count = n => Number.isSafeInteger(n) && n >= 0
const amount = n => count(n) || (typeof n === 'string' && /^[1-9]\d{15,18}$/.test(n)
  && BigInt(n) > BigInt(Number.MAX_SAFE_INTEGER) && BigInt(n) <= 9223372036854775807n)
// At most 14 integer digits and one decimal as a JSON number.
const rate = n => typeof n === 'string'
  ? /^[1-9]\d{14,20}\.\d$/.test(n) && BigInt(n.replace('.', '')) <= 9223372036854775807000n
  : Number.isFinite(n) && Math.abs(n) < 1e14 && /^-?\d+(\.\d)?$/.test(String(n))

function validChange(value, direction) {
  if (value === null) return direction === null
  if (!rate(value) || ![-1, 0, 1].includes(direction)) return false
  if (typeof value === 'string') return direction === 1
  return value >= -100 && (value === 0 || Math.sign(value) === direction)
}

const nonNegativeRate = n => rate(n) && (typeof n === 'string' || n >= 0)
const nonEmpty = s => typeof s === 'string' && s.trim().length > 0

export function validReport(data, { from, to }) {
  const n = monthIndex(to) - monthIndex(from) + 1
  const { months, kpi, top_customers: top } = data ?? {}
  if (!Array.isArray(months) || months.length !== n || n < 1 || n > 24
    || !months.every((m, i) => m === monthAt(monthIndex(from) + i))
    || !count(kpi?.debt_count) || !amount(kpi.debt)
    || !(kpi.orders === 0 ? kpi.average === null : amount(kpi.average))
    || !(kpi.new_customers === 0 ? kpi.conversion === null : nonNegativeRate(kpi.conversion))
    || !['total_customers', 'new_customers', 'orders', 'revenue']
      .every(key => validChange(kpi.change?.[key], kpi.change_direction?.[key]))) {
    return false
  }
  for (const key of ['new_customers', 'converted', 'orders', 'revenue', 'paid', 'total_customers']) {
    const valid = key === 'revenue' || key === 'paid' ? amount : count
    const values = data[key]
    if (!valid(kpi[key]) || !Array.isArray(values) || values.length !== n || !values.every(valid)) return false
    if (key !== 'total_customers' && values.reduce((sum, x) => sum + BigInt(x), 0n) !== BigInt(kpi[key])) return false
  }
  let running = kpi.total_customers - kpi.new_customers
  if (running < 0) return false
  for (let i = 0; i < n; i++) {
    running += data.new_customers[i]
    if (data.total_customers[i] !== running || BigInt(data.paid[i]) > BigInt(data.revenue[i])) return false
  }

  return Array.isArray(top) && top.length <= 5 && Boolean(top.length) === Boolean(kpi.orders)
    && top.every(c => count(c?.id) && c.id > 0 && c.id <= 2147483647 && typeof c.name === 'string' && nonEmpty(c.code)
      && count(c.orders) && c.orders > 0 && c.orders <= kpi.orders
      && amount(c.revenue) && BigInt(c.revenue) <= BigInt(kpi.revenue)
      && (kpi.revenue === 0 ? c.share === null : typeof c.share === 'number' && rate(c.share) && c.share >= 0 && c.share <= 100))
    && new Set(top.map(c => c.id)).size === top.length
}

const decimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
export const number = value => decimal.format(typeof value === 'string' ? BigInt(value) : value)
export const money = value => value === null ? '—' : number(value) + ' đ'
export function percent(value) {
  if (value === null) return '—'
  if (typeof value !== 'string') return number(value === 0 ? 0 : value) + '%'
  const [whole, tenth] = value.split('.')
  return number(whole) + (tenth === '0' ? '' : ',' + tenth) + '%'
}
