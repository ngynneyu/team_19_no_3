import { activityTypes } from './activity.js'

const id = value => Number.isInteger(value) && value > 0 && value <= 2147483647
const text = value => typeof value === 'string' && value.trim() !== ''
const count = value => Number.isSafeInteger(value) && value >= 0
const amount = value => typeof value === 'string' && /^\d+$/.test(value)
const formatMoney = new Intl.NumberFormat('vi-VN')

export function money(value) {
  return formatMoney.format(BigInt(value)) + ' đ'
}

export function untilMidnight(serverTime) {
  const [hours, minutes, seconds] = serverTime.slice(11).split(':').map(Number)
  return (86400 - hours * 3600 - minutes * 60 - seconds) * 1000
}

// Round trip the server's wall time without applying the browser's timezone.
function dateTime(value) {
  if (typeof value !== 'string' || value.length !== 19) return false
  const stamp = Date.parse(value.replace(' ', 'T') + 'Z')
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 19).replace('T', ' ') === value
}

function rows(items, total) {
  return Array.isArray(items) && items.length === Math.min(10, total)
    && new Set(items.map(item => item?.id)).size === items.length
}

export function validReminders(data) {
  return text(data?.session_marker) && dateTime(data.server_time) && data.today === data.server_time.slice(0, 10)
    && count(data.due_count) && count(data.overdue_count) && data.overdue_count <= data.due_count
    && count(data.debt_count) && amount(data.debt) && (data.debt_count > 0 || data.debt === '0')
    && rows(data.customers, data.due_count) && data.customers.every(customer =>
      id(customer?.id) && text(customer.code) && text(customer.name) && count(customer.days)
      && dateTime(customer.next_contact_at) && customer.next_contact_at.slice(0, 10) <= data.today
      && (customer.activity_type === null || (Number.isInteger(customer.activity_type)
        && customer.activity_type >= 1 && customer.activity_type <= activityTypes.length)))
    && rows(data.orders, data.debt_count) && data.orders.every(order =>
      id(order?.id) && text(order.order_code) && id(order.customer_id) && text(order.customer_name)
      && text(order.order_date) && dateTime(order.order_date + ' 00:00:00')
      && amount(order.total_amount) && amount(order.remaining) && BigInt(order.remaining) <= BigInt(order.total_amount))
}
