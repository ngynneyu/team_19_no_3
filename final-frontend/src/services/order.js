export const paymentStatusLabels = Object.freeze({
  1: 'Chưa thanh toán',
  2: 'Thanh toán một phần',
  3: 'Đã thanh toán',
  4: 'Đã hủy',
})

// HTML error pages and interrupted response bodies can still carry an HTTP status.
export function orderErrorStatus(error) {
  return error.kind === 'http' && error.code === error.status ? error.status : null
}

export function formatOrderDate(iso) {
  return validDate(iso) ? iso.split('-').reverse().join('-') : ''
}

export function parseOrderDate(text) {
  if (text === '') return ''
  if (typeof text !== 'string' || !/^\d{2}-\d{2}-\d{4}$/.test(text)) return null
  const iso = text.split('-').reverse().join('-')
  return validDate(iso) ? iso : null
}

function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function orderFilterErrors(filters) {
  const errors = {}
  for (const field of ['customer', 'product']) {
    if (typeof filters[field] !== 'string' || [...filters[field]].length > 100) {
      errors[field] = 'Từ khóa phải là chuỗi tối đa 100 ký tự.'
    }
  }
  if (!Array.isArray(filters.payment_status)
    || filters.payment_status.some(s => typeof s !== 'string' || !Object.hasOwn(paymentStatusLabels, s))) {
    errors.payment_status = 'Hãy chọn trạng thái thanh toán từ 1 đến 4.'
  }
  for (const field of ['order_date_from', 'order_date_to']) {
    if (filters[field] !== '' && !validDate(filters[field])) errors[field] = 'Ngày đặt không hợp lệ.'
  }
  if (!errors.order_date_from && !errors.order_date_to && filters.order_date_to
    && filters.order_date_from > filters.order_date_to) {
    errors.order_date_to = 'Ngày đặt từ phải trước hoặc bằng Ngày đặt đến.'
  }
  return errors
}

const positiveInt = value => Number.isSafeInteger(value) && value > 0 && value <= 2147483647
const dong = value => typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value)

function validOrder(row) {
  return positiveInt(row?.id) && positiveInt(row.customer_id) && positiveInt(row.quantity)
    && validDate(row.order_date)
    && typeof row.payment_status === 'number' && Object.hasOwn(paymentStatusLabels, row.payment_status)
    && typeof row.customer_name === 'string' && typeof row.product_name === 'string'
    && ['order_code', 'customer_code'].every(key =>
      typeof row[key] === 'string' && row[key].trim() !== '')
    && dong(row.unit_price) && dong(row.total_amount) && dong(row.paid_amount)
    && BigInt(row.unit_price) * BigInt(row.quantity) === BigInt(row.total_amount)
    && BigInt(row.paid_amount) <= BigInt(row.total_amount)
}

export function validOrderPage(data, request) {
  if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.total) || data.total < 0
    || data.per_page !== request.per_page || ![10, 20].includes(data.per_page)) return false
  const { page, per_page: size, total, items, totals } = data
  const last = Math.max(1, Math.ceil(total / size))
  return page === Math.min(last, request.page)
    && items.length === Math.min(size, total - (page - 1) * size)
    && items.every(validOrder) && new Set(items.map(row => row.id)).size === items.length
    && [totals?.revenue, totals?.paid, totals?.outstanding].every(dong)
    && BigInt(totals.revenue) - BigInt(totals.paid) === BigInt(totals.outstanding)
    && (total > 0 || totals.revenue === '0')
}
