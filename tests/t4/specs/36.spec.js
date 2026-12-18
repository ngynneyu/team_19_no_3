import { test, expect, call, day, privateApi } from '../helpers/fixtures.js'
import { activity, search, removeUI, lastPage } from '../helpers/lists.js'

test('#36 · xóa khách duy nhất trang 2 trở lại trang 1', ({ crm: c, page }) => lastPage(page, c, 'customers'))

privateApi(36, 'customers', 'GET', () => ({}))
privateApi(36, 'customer', 'DELETE', (c) => ({ id: c.customer(c.a.id) }))
const list = (ctx, filters) => search(ctx, 'customers', filters)
const remove = (ctx, id, status = 200) => call(ctx, 'customer', 'DELETE', { id }, status)

test('#36 · seed hai chủ, tìm bốn trường, phân trang và đếm', async ({ crm: c }) => {
  const names = ['Nguyễn Văn An', 'Nguyễn Hải An']
  for (const [index, name] of names.entries()) {
    const ctx = await c.client('user0' + (index + 1) + '@example.test')
    const first = await list(ctx, {})
    expect(first.total).toBe(24)
    expect(first.items).toHaveLength(10)
    const last = await list(ctx, { page: 2, per_page: 20, customer_type: [1, 2] })
    expect(last.items.map((x) => x.id)).toEqual([4, 3, 2, 1].map((x) => x + 24 * index))
    for (const q of ['KH00001', name, 'customer001@', '900000001']) {
      const result = await list(ctx, { q })
      expect(result.total).toBe(1)
      expect(result.items.map((x) => x.id)).toEqual([1 + 24 * index])
    }
    expect(await list(ctx, { q: names[1 - index] })).toMatchObject({ total: 0, items: [] })
    expect((await list(ctx, { q: 'NONE-123' })).total).toBe(0)
  }
})
test('#36 · lọc kết hợp, hẹn giờ Việt Nam, hai biên ngày và NULL', async ({ crm: c }) => {
  const ctx = await c.actor(),
    ids = []
  for (const [i, at] of [day(-1) + ' 16:00:00', day() + ' 23:59:59', day(1) + ' 00:00:00', null].entries()) {
    const id = c.customer(c.a.id, 'DATE-' + i, i === 3 ? 2 : 1)
    c.sql(
      'UPDATE customers SET next_contact_at=?,created=? WHERE id=?',
      at,
      ['2025-03-01 00:00:00', '2025-03-01 23:59:59', '2025-03-02 00:00:00', '2025-02-28 23:59:59'][i],
      id,
    )
    ids.push(id)
  }
  const matches = async (filters) => (await list(ctx, filters)).items.map((x) => x.id)
  const date = '2025-03-01'
  expect(await matches({ due: 1 })).toEqual([ids[1], ids[0]])
  expect(
    await matches({ q: 'DATE', created_from: date, created_to: date, customer_type: [1], due: 1 }),
  ).toEqual([ids[1], ids[0]])
  expect(await matches({ created_from: date })).toEqual([ids[2], ids[1], ids[0]])
  expect(await matches({ created_to: date })).toEqual([ids[3], ids[1], ids[0]])
  expect(await matches({ customer_type: [2] })).toEqual([ids[3]])
  await call(ctx, 'customers', 'GET', { created_from: date, created_to: '2025-02-28' }, 422)
})
test('#36 · không nhân tổng theo lịch sử, không xóa khách có đơn kể cả hủy', async ({ crm: c }) => {
  const ctx = await c.actor()
  const id = c.customer(c.a.id, 'A', 2),
    empty = c.customer(c.a.id, 'B'),
    cancelled = c.customer(c.a.id, 'C')
  c.order(c.a.id, id, 1, 2, 200000)
  c.order(c.a.id, id, 2, 4)
  c.order(c.a.id, cancelled, 3, 4)
  activity(c, id, 1)
  activity(c, id, 2)
  const rows = (await list(ctx)).items
  expect(rows.map((x) => [x.id, x.order_count, Number(x.revenue)])).toEqual([
    [cancelled, 0, 0],
    [empty, 0, 0],
    [id, 1, 200000],
  ])
  for (const key of [id, cancelled])
    expect((await remove(ctx, key, [409, 422])).message).toBe('Khách hàng đã có đơn hàng, không thể xóa.')
  expect((await list(ctx)).total).toBe(3)
})
test('#36 · rollback xóa, đúng chủ và dọn lịch sử', async ({ crm: c }) => {
  const ctx = await c.actor(),
    id = c.customer(c.a.id)
  activity(c, id)
  await remove(await c.client(c.b.email), id, 404)
  c.sql(
    'CREATE TABLE IF NOT EXISTS t4_hold (id INT PRIMARY KEY, FOREIGN KEY (id) REFERENCES customers(id)) ENGINE=InnoDB',
  )
  c.sql('INSERT INTO t4_hold VALUES (?)', id)
  try {
    await remove(ctx, id, [409, 422, 500])
    expect((await list(ctx)).total).toBe(1)
    expect(c.sql('SELECT id FROM customer_activities WHERE customer_id=?', id)).toHaveLength(1)
  } finally {
    c.sql('DELETE FROM t4_hold WHERE id=?', id)
  }
  await remove(ctx, id)
  expect((await list(ctx)).total).toBe(0)
  expect(c.sql('SELECT id FROM customer_activities WHERE customer_id=?', id)).toHaveLength(0)
})
test('#36 · Vue lỗi mạng, thử lại, hủy rồi xóa', async ({ crm: c, page }) => {
  c.customer(c.a.id)
  c.sql("UPDATE customers SET facebook_url='https://fb.com/example' WHERE user_id=?", c.a.id)
  await removeUI(page, c, 'customers', 'KH00001')
})
