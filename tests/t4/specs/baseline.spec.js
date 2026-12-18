import { test, expect, call, enter, clock, rejectUpdate } from '../helpers/fixtures.js'

test('Hạ tầng T4 · PHP, hai tiến trình độc lập, MySQL, đồng hồ và Mailpit', async ({ crm: c }) => {
  const ctx = await c.actor()
  const id = c.customer(c.a.id)
  c.order(c.a.id, id, 1)
  for (const port of [8000, 8001]) {
    const result = await call(ctx, 'customers', 'GET', { q: 'KH00001' }, 200, port)
    expect(result.data.items.map((row) => row.id)).toEqual([id])
  }
  await rejectUpdate(c, 'customer_type <> 2 OR code <> "TEST-ROLLBACK"', async () => {
    expect(() => c.sql("UPDATE customers SET code='TEST-ROLLBACK', customer_type=2 WHERE id=?", id)).toThrow()
    expect(c.one('SELECT customer_type FROM customers WHERE id=?', id).customer_type).toBe(1)
  })
  clock('2030-01-02 12:10:01')
  const [, php, mysql] = await (await fetch('http://127.0.0.1:8003/t4-ready.php')).json()
  expect([php, mysql]).toEqual(['2030-01-02 12:10:01', '2030-01-02 12:10:01'])
  expect((await fetch('http://127.0.0.1:8025/api/v1/messages')).ok).toBe(true)
})

test('Hạ tầng T4 · Vue đăng nhập với tài khoản tạm, không lẫn dữ liệu seed', async ({ crm: c, page }) => {
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Khách hàng').click()
  await expect(page.getByText(/chưa có khách hàng/i)).toBeVisible()
})
