import { test, expect, privateApi } from '../helpers/fixtures.js'
import { order, save, rows, customer, validateOrder, failedConversion, orderUI } from '../helpers/order.js'

privateApi(35, 'order', 'POST', (c) => order(c.customer(c.a.id)))
test('#35 · biên No12 và trần tiền', ({ crm: c }) => validateOrder(c, false))
test('#35 · rollback nếu không chuyển được Lead', ({ crm: c }) => failedConversion(c, false))
test('#35 · bốn trạng thái, bỏ tổng giả, chuyển Lead đúng một lần', async ({ crm: c }) => {
  const ctx = await c.actor(),
    cid = c.customer(c.a.id)
  for (const [status, paid] of [
    [4, 0],
    [2, 50000],
    [1, 0],
    [3, 200000],
  ]) {
    const data = { ...order(cid), payment_status: status, user_id: c.b.id }
    const before = rows(c)
    await save(ctx, { ...data, step: 'confirm' })
    expect(rows(c)).toEqual(before)
    const start = c.one('SELECT NOW() AS t').t
    await save(ctx, data)
    expect(rows(c)).toHaveLength(before.length + 1)
    const row = rows(c).at(-1)
    expect(row).toMatchObject({
      customer_id: cid,
      user_id: c.a.id,
      payment_status: status,
      quantity: 2,
      product_name: 'Cà phê',
    })
    expect([Number(row.total_amount), Number(row.paid_amount)]).toEqual([200000, paid])
    const current = customer(c, cid)
    if (status === 4) expect(current).toEqual({ customer_type: 1, converted_at: null })
    else {
      expect(current.customer_type).toBe(2)
      expect(current.converted_at).not.toBeNull()
      if (status === 2)
        expect(current.converted_at >= start && current.converted_at <= c.one('SELECT NOW() AS t').t).toBe(
          true,
        )
      if (status === 2) c.sql("UPDATE customers SET converted_at='2025-02-01' WHERE id=?", cid)
      else expect(current.converted_at).toBe('2025-02-01 00:00:00')
    }
  }
})
test('#35 · cấp mã theo chủ và hậu tố lớn nhất khi ghi song song', async ({ crm: c }) => {
  const cid = c.customer(c.a.id),
    other = c.customer(c.b.id)
  c.order(c.a.id, cid, 3, 4)
  c.order(c.b.id, other, 4, 4)
  const clients = await Promise.all([c.actor(), c.actor()])
  await Promise.all(clients.map((ctx, i) => save(ctx, { ...order(cid), note: 'Đơn ' + i }, 200, 8000 + i)))
  expect(
    rows(c)
      .map((x) => x.order_code)
      .sort(),
  ).toEqual(['DH000003', 'DH000004', 'DH000005'])
})
test('#35 · sai chủ hoặc khách bị xóa sau khi xác nhận', async ({ crm: c }) => {
  const ctx = await c.actor(),
    cid = c.customer(c.a.id),
    foreign = c.customer(c.b.id)
  for (const step of ['confirm', 'save']) await save(ctx, { ...order(foreign), step }, [404, 422])
  await save(ctx, { ...order(cid), step: 'confirm' })
  c.sql('DELETE FROM customers WHERE id=?', cid)
  await save(ctx, order(cid), [404, 422])
  expect(rows(c)).toHaveLength(0)
  expect(customer(c, foreign).customer_type).toBe(1)
})
test('#35 · Vue mặc định và ba bước tạo đơn', ({ page, crm: c }) => orderUI(page, c, false))
