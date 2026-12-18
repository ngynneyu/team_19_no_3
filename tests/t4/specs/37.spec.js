import { test, expect, call, privateApi } from '../helpers/fixtures.js'
import { order, save, rows, customer, validateOrder, failedConversion, orderUI } from '../helpers/order.js'

privateApi(37, 'order', 'GET', (c) => ({ id: c.order(c.a.id, c.customer(c.a.id), 1) }))
privateApi(37, 'order', 'POST', (c) => {
  const cid = c.customer(c.a.id)
  return order(cid, c.order(c.a.id, cid, 1))
})
test('#37 · kiểm lại biên No12 ở cả hai bước', ({ crm: c }) => validateOrder(c, true))
test('#37 · rollback đơn khi lỗi ghi khách', ({ crm: c }) => failedConversion(c, true))
test('#37 · giữ mã, ngày tạo, đổi tổng, khách đích và không chuyển ngược', async ({ crm: c }) => {
  const ctx = await c.actor(),
    cid = c.customer(c.a.id),
    dest = c.customer(c.a.id, 'NEXT')
  const id = c.order(c.a.id, cid, 3, 4)
  const [before] = rows(c)
  const data = { ...order(cid, id), order_code: 'DH999999', user_id: c.b.id }
  expect((await call(ctx, 'order', 'GET', { id })).data).toMatchObject({
    id,
    customer_id: cid,
    order_code: 'DH000003',
  })
  await save(ctx, data)
  expect(customer(c, cid).customer_type).toBe(2)
  expect(Number(rows(c)[0].paid_amount)).toBe(50000)
  const reduced = {
    ...data,
    quantity: 1,
    unit_price: 50000,
    customer_id: dest,
    note: 'Chuyển khách',
    order_date: '2025-04-02',
  }
  const original = rows(c)
  const converted = customer(c, cid)
  await save(ctx, reduced, 422)
  expect(rows(c)).toEqual(original)
  let moved
  expect(customer(c, dest).customer_type).toBe(1)
  for (const [status, paid] of [
    [3, 50000],
    [1, 0],
    [4, 0],
  ]) {
    await save(ctx, { ...reduced, payment_status: status })
    expect(customer(c, cid)).toEqual(converted)
    if (!moved) moved = customer(c, dest)
    expect(customer(c, dest)).toEqual(moved)
    const list = rows(c)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id,
      order_code: before.order_code,
      created: before.created,
      customer_id: dest,
      order_date: reduced.order_date,
      note: reduced.note,
      payment_status: status,
    })
    expect([Number(list[0].total_amount), Number(list[0].paid_amount)]).toEqual([50000, paid])
    for (const i of [cid, dest])
      expect(customer(c, i)).toMatchObject({ customer_type: 2, converted_at: expect.any(String) })
  }
})
test('#37 · đơn và khách khác chủ, đơn biến mất giữa hai bước', async ({ crm: c }) => {
  const ctx = await c.actor(),
    a = c.customer(c.a.id),
    b = c.customer(c.b.id)
  const id = c.order(c.a.id, a, 1),
    foreign = c.order(c.b.id, b, 1)
  await call(ctx, 'order', 'GET', { id: foreign }, 404)
  for (const step of ['confirm', 'save']) {
    await save(ctx, { ...order(a, foreign), step }, 404)
    await save(ctx, { ...order(b, id), step }, [404, 422])
  }
  expect(c.one('SELECT customer_id FROM orders WHERE id=?', foreign).customer_id).toBe(b)
  const before = rows(c)
  const lead = customer(c, a)
  await save(ctx, { ...order(a, id), step: 'confirm' })
  expect(rows(c)).toEqual(before)
  expect(customer(c, a)).toEqual(lead)
  c.sql('DELETE FROM orders WHERE id=?', id)
  await save(ctx, order(a, id), 404)
  expect(rows(c)).toEqual([])
})
test('#37 · Vue tải đúng đơn, sửa lại và cập nhật', ({ page, crm: c }) => orderUI(page, c, true))
