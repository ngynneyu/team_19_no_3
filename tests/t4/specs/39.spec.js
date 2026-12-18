import { confirmAction } from '../helpers/lists.js'
import { test, expect, call, privateApi, enter } from '../helpers/fixtures.js'
import { money, search, removeUI, lastPage } from '../helpers/lists.js'

test('#39 · xóa đơn duy nhất trang 2 trở lại trang 1', ({ crm: c, page }) => lastPage(page, c, 'orders'))

privateApi(39, 'orders', 'GET', () => ({}))
privateApi(39, 'order', 'DELETE', (c) => ({ id: c.order(c.a.id, c.customer(c.a.id), 1) }))
const list = (ctx, filters) => search(ctx, 'orders', filters)
const remove = (ctx, id, status = 200) => call(ctx, 'order', 'DELETE', { id }, status)
test('#39 · 14 đơn, tổng mọi trang, chỉ hủy, sau xóa và đối chiếu No9', async ({ crm: c, page }) => {
  const ctx = await c.actor(),
    id = c.customer(c.a.id, 'KH00001', 2)
  for (let i = 1; i <= 11; i++) c.order(c.a.id, id, i)
  const partial = c.order(c.a.id, id, 12, 2, 200000)
  c.order(c.a.id, id, 13, 3, 300000)
  c.order(c.a.id, id, 14, 4)
  c.order(c.b.id, c.customer(c.b.id), 12, 3, 999999)
  for (const page of [1, 2]) {
    const rows = await list(ctx, { page })
    expect(rows.total).toBe(14)
    expect(rows.items).toHaveLength(page === 1 ? 10 : 4)
    money(rows, [1600000, 350000, 1250000])
  }
  const cancelled = await list(ctx, { payment_status: [4] })
  expect(cancelled.total).toBe(1)
  money(cancelled, [0, 0, 0])
  await remove(await c.client(c.b.email), partial, 404)
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Đơn hàng').click()
  async function totals(values) {
    for (const [i, key] of ['revenue', 'paid', 'debt'].entries()) {
      await expect
        .poll(async () => (await page.getByTestId('orders-' + key).innerText()).replace(/[^0-9]/g, ''))
        .toBe(String(values[i]))
    }
  }
  await totals([1600000, 350000, 1250000])
  for (const number of [2, 1]) {
    await page.getByRole('button', { name: new RegExp('^(Trang )?' + number + '$', 'i') }).click()
    await expect(page.locator('tbody tr')).toHaveCount(number === 2 ? 4 : 10)
    await totals([1600000, 350000, 1250000])
  }
  const row = page.getByRole('row').filter({ hasText: 'DH000012' })
  await confirmAction(page, row.getByText('Xóa'), ['DH000012'], true)
  await totals([1400000, 300000, 1100000])
  await remove(ctx, partial, 404)
  const result = await list(ctx)
  expect(result.total).toBe(13)
  money(result, [1400000, 300000, 1100000])
  money(await search(ctx, 'customer', { id, detail: 1 }), [1400000, 300000, 1100000])
})
test('#39 · tìm gần đúng, AND, nhiều trạng thái, ngày đặt và phân trang ổn định', async ({ crm: c }) => {
  const ctx = await c.actor(),
    cid = c.customer(c.a.id)
  const ids = []
  for (let i = 1; i <= 22; i++)
    ids.push(c.order(c.a.id, cid, i, i % 2 ? 1 : 4, 100000, i === 1 ? '2025-02-01' : '2025-01-01'))
  const other = c.customer(c.a.id, 'BETA', 2)
  const extra = c.order(c.a.id, other, 23)
  for (const customer of ['BET', 'Khách BE'])
    expect((await list(ctx, { customer })).items.map((x) => x.id)).toEqual([extra])
  const query = {
    customer: 'Khách KH00',
    product: 'phê',
    payment_status: [1, 4],
    from: '2025-01-01',
    to: '2025-01-01',
    per_page: 20,
  }
  const result = await list(ctx, query)
  expect(result.total).toBe(21)
  expect(result.items.map((x) => x.id)).toEqual(ids.slice(2).reverse())
  expect((await list(ctx, { ...query, page: 2 })).items.map((x) => x.id)).toEqual([ids[1]])
  expect((await list(ctx, { from: '2025-02-01' })).items.map((x) => x.id)).toEqual([ids[0]])
  expect((await list(ctx, { to: '2025-01-01' })).total).toBe(22)
  expect((await list(ctx, { customer: 'KH00001', product: 'không khớp' })).total).toBe(0)
  expect((await list(ctx)).items[0].id).toBe(ids[0])
  for (const filters of [
    { from: '2025-02-29' },
    { from: '2025-03-01', to: '2025-02-01' },
    { payment_status: [5] },
    { product: ['a'] },
  ])
    await call(ctx, 'orders', 'GET', filters, 422)
})
test('#39 · xóa đơn cuối giữ phân loại và ngày chuyển đổi', async ({ crm: c }) => {
  const ctx = await c.actor(),
    id = c.customer(c.a.id, 'KH00001', 2)
  await remove(ctx, c.order(c.a.id, id, 1))
  expect(c.one('SELECT customer_type,converted_at FROM customers WHERE id=?', id)).toEqual({
    customer_type: 2,
    converted_at: '2025-01-01 00:00:00',
  })
  money(await list(ctx), [0, 0, 0])
})
test('#39 · Vue lỗi mạng, hủy rồi xóa đơn cuối', async ({ crm: c, page }) => {
  c.order(c.a.id, c.customer(c.a.id, 'KH00001', 2), 1)
  await removeUI(page, c, 'orders', 'DH000001')
})
test('#39 · Vue liên kết tên khách mở đúng No9', async ({ crm: c, page }) => {
  c.order(c.a.id, c.customer(c.a.id, 'KH00001', 2), 1)
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Đơn hàng').click()
  const link = page.getByText('Khách KH00001', { exact: true })
  await expect(link).toHaveAttribute('title', /KH00001/)
  await link.click()
  await expect(page.getByText('Tạo đơn hàng', { exact: true })).toBeVisible()
})
