import { test, expect, call, privateApi } from '../helpers/fixtures.js'
import { form, save, validateCustomer, customerUI } from '../helpers/customer.js'

privateApi(33, 'customer', 'GET', (c) => ({ id: c.customer(c.a.id) }))
privateApi(33, 'customer', 'POST', (c) => ({ ...form, id: c.customer(c.a.id), code: 'KH00001' }))
test('#33 · biên No7 và bắt buộc mã khi sửa', ({ crm: c }) => validateCustomer(c, true))
test('#33 · giữ liên hệ của mình, chuyển loại hai chiều, giữ ngày tạo và hẹn', async ({ crm: c }) => {
  const ctx = await c.actor(),
    id = c.customer(c.a.id)
  c.sql("UPDATE customers SET next_contact_at='2030-02-01 10:00:00' WHERE id=?", id)
  const row = () => c.one('SELECT * FROM customers WHERE id=?', id)
  const old = row()
  const data = (await call(ctx, 'customer', 'GET', { id })).data
  for (const k of ['code', 'name', 'email', 'phone', 'facebook_url', 'customer_type', 'note'])
    expect(data[k]).toBe(old[k])
  const patch = { id, code: old.code, email: old.email, name: old.name, note: 'Chỉ sửa ghi chú' }
  await save(ctx, patch)
  expect(row()).toMatchObject({ ...patch, converted_at: null })
  await save(ctx, { ...patch, customer_type: 2 })
  expect(row().converted_at).not.toBeNull()
  c.sql("UPDATE customers SET converted_at='2025-02-01' WHERE id=?", id)
  await save(ctx, { ...patch, customer_type: 2 })
  expect(row().converted_at).toBe('2025-02-01 00:00:00')
  await save(ctx, patch)
  expect(row()).toMatchObject({
    user_id: c.a.id,
    converted_at: null,
    created: old.created,
    next_contact_at: old.next_contact_at,
  })
  const order = c.order(c.a.id, id, 1, 4)
  c.sql(
    "INSERT INTO customer_activities(user_id,customer_id,activity_type,activity_at,content) VALUES(?,?,1,NOW(),'Chào')",
    c.a.id,
    id,
  )
  await save(ctx, { ...patch, note: 'Mới' })
  expect(c.one('SELECT customer_id FROM orders WHERE id=?', order).customer_id).toBe(id)
  expect(c.one('SELECT content FROM customer_activities WHERE customer_id=?', id).content).toBe('Chào')
})
test('#33 · sai chủ như không tồn tại, xóa hoặc trùng giữa hai bước', async ({ crm: c }) => {
  const ctx = await c.actor(),
    id = c.customer(c.a.id),
    other = c.customer(c.b.id)
  const foreign = { id: other, code: 'FOREIGN', user_id: c.b.id }
  await call(ctx, 'customer', 'GET', { id: other }, 404)
  for (const step of ['confirm', 'save']) await save(ctx, { ...foreign, step }, 404)
  expect(c.one('SELECT code FROM customers WHERE id=?', other).code).toBe('KH00001')
  c.customer(c.b.id, 'EXTERNAL')
  await save(ctx, { id, code: 'EXTERNAL', email: 'external@example.test' })
  const patch = { id, code: 'NEXT' }
  await save(ctx, { id, code: 'OTHER', step: 'confirm' })
  await save(ctx, foreign, 404)
  expect(c.one('SELECT code FROM customers WHERE id=?', id).code).toBe('EXTERNAL')
  await save(ctx, { ...patch, step: 'confirm' })
  c.customer(c.a.id, 'NEXT')
  const before = c.one('SELECT * FROM customers WHERE id=?', id)
  await save(ctx, patch, 422)
  expect(c.one('SELECT * FROM customers WHERE id=?', id)).toEqual(before)
  c.sql('DELETE FROM customers WHERE id=?', id)
  await save(ctx, { id, code: 'NEW' }, 404)
  expect(c.sql('SELECT id FROM customers WHERE id=?', id)).toHaveLength(0)
})
test('#33 · Vue nạp khách, quay lại rồi cập nhật', ({ page, crm: c }) => customerUI(page, c, true))
