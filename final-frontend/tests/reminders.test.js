import test from 'node:test'
import assert from 'node:assert/strict'
import { validReminders, money, untilMidnight } from '../src/services/reminders.js'

test('Home định dạng đồng chính xác cả khi tổng tiền lớn hơn Number.MAX_SAFE_INTEGER', () => {
  assert.equal(money('0'), '0 đ')
  assert.equal(money('1500000'), '1.500.000 đ')
  assert.equal(money('9007199254740993'), '9.007.199.254.740.993 đ')
})

test('Home lên lịch đổi ngày theo giờ PHP, không theo ngày hoặc múi giờ máy khách', () => {
  assert.equal(untilMidnight('2026-12-31 23:59:59'), 1000)
  assert.equal(untilMidnight('2027-01-01 00:00:00'), 86400000)
  assert.equal(untilMidnight('2028-02-29 15:30:02'), 30598000)
})

const empty = {
  today: '2027-01-01', server_time: '2027-01-01 00:00:01', session_marker: 'session-a',
  due_count: 0, overdue_count: 0, debt_count: 0, debt: '0', customers: [], orders: [],
}

test('Home chỉ hiện trạng thái rỗng khi có đủ dữ liệu và đúng ngày của máy chủ', () => {
  assert.equal(validReminders(empty), true)
  for (const key of Object.keys(empty)) {
    const data = { ...empty }
    delete data[key]
    assert.equal(validReminders(data), false, key)
  }
  for (const patch of [
    { session_marker: '' }, { server_time: '2026-12-31 23:59:59' },
    { today: '2027-02-29', server_time: '2027-02-29 00:00:00' },
    { server_time: '2027-01-01 24:00:00' }, { customers: null }, { orders: {} },
    { due_count: '0' }, { overdue_count: 1 }, { debt_count: -1 }, { debt: 0 }, { debt: '3.5' },
  ]) assert.equal(validReminders({ ...empty, ...patch }), false, JSON.stringify(patch))
  assert.equal(validReminders(null), false)
})

const customer = {
  id: 25, code: 'KH00001', name: 'Hoa <An>', next_contact_at: '2027-01-01 23:59:59',
  activity_type: null, days: 0,
}

test('Home giữ hẹn chưa có lịch sử, từ chối khách thiếu trường, sai ID hoặc hẹn ngoài ngày', () => {
  const check = patch => validReminders({ ...empty, due_count: 1, customers: [{ ...customer, ...patch }] })
  for (const activity_type of [null, 1, 2, 3, 4, 5]) assert.equal(check({ activity_type }), true)
  for (const patch of [
    { id: 0 }, { id: '25' }, { id: 2147483648 }, { code: null }, { name: ' ' },
    { activity_type: undefined }, { activity_type: '1' }, { activity_type: 6 }, { days: -1 },
    { days: '0' }, { next_contact_at: '2027-01-02 00:00:00' }, { next_contact_at: '2027-01-01 07:05' },
  ]) assert.equal(check(patch), false, JSON.stringify(patch))
  assert.equal(validReminders({ ...empty, due_count: 1, customers: [null] }), false)
})

const order = {
  id: 9, order_code: 'DH000001', customer_id: 25, customer_name: 'Hoa <An>',
  order_date: '2024-02-29', total_amount: '200000', remaining: '150000',
}

test('Home kiểm tra liên kết và tiền của từng đơn, không loại trạng thái chưa thu giá 0', () => {
  const check = patch => validReminders({ ...empty, debt_count: 1, debt: '150000', orders: [{ ...order, ...patch }] })
  assert.equal(check({}), true)
  assert.equal(validReminders({ ...empty, debt_count: 1, orders: [{ ...order, total_amount: '0', remaining: '0' }] }), true)
  for (const patch of [
    { id: '9' }, { order_code: '' }, { customer_id: -1 }, { customer_name: null },
    { order_date: '2025-02-29' }, { order_date: ['2024-02-29'] }, { total_amount: '2e5' },
    { remaining: 150000 }, { remaining: '200001' }, { remaining: '-1' },
  ]) assert.equal(check(patch), false, JSON.stringify(patch))
})

test('Home nhận tối đa 10 dòng mỗi bảng và số đếm toàn tập, không nhận danh sách thiếu hoặc trùng ID', () => {
  const customers = Array.from({ length: 10 }, (_, i) => ({ ...customer, id: i + 1 }))
  const orders = Array.from({ length: 10 }, (_, i) => ({ ...order, id: i + 1 }))
  const data = { ...empty, due_count: 12, customers, debt_count: 14, debt: '2100000', orders }
  assert.equal(validReminders(data), true)
  for (const rows of [[], customers.slice(1), [...customers, customer], [...customers.slice(1), customers[1]]]) {
    assert.equal(validReminders({ ...data, customers: rows }), false)
  }
  assert.equal(validReminders({ ...data, orders: [] }), false)
  assert.equal(validReminders({ ...empty, debt: '150000' }), false)
})
