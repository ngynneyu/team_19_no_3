import { test, expect, privateApi } from '../helpers/fixtures.js'
import { form, save, validateCustomer, customerUI } from '../helpers/customer.js'

privateApi(32, 'customer', 'POST', () => form)
test('#32 · giới hạn No7, liên hệ và trùng ở hai bước', ({ crm: c }) => validateCustomer(c, false))
test('#32 · mỗi loại liên hệ, chuẩn hóa, phạm vi chủ và phân loại', async ({ crm: c }) => {
  const ctx = await c.actor()
  for (const [i, contact] of [
    { email: 'SALE@EXAMPLE.TEST' },
    { phone: '0901.234-567' },
    { facebook_url: 'https://facebook.com/a' },
    { facebook_url: 'https://www.facebook.com/b' },
    { facebook_url: 'https://fb.com/c' },
  ].entries()) {
    const data = { email: '', ...contact, code: 'ABC-' + i, customer_type: i === 0 ? 2 : 1, user_id: c.b.id }
    const start = c.one('SELECT NOW() AS t').t
    await save(ctx, data)
    const row = c.one('SELECT * FROM customers WHERE code=? AND user_id=?', data.code, c.a.id)
    const end = c.one('SELECT NOW() AS t').t
    for (const t of i === 0 ? [row.created, row.converted_at] : [row.created])
      expect(t >= start && t <= end).toBe(true)
    expect(row.email).toBe(contact.email?.toLowerCase() ?? null)
    expect(row.phone).toBe(contact.phone ? '0901234567' : null)
    expect(row.facebook_url).toBe(contact.facebook_url ?? null)
    expect(row.customer_type).toBe(data.customer_type)
    expect(row.converted_at !== null).toBe(i === 0)
  }
  expect(c.sql('SELECT id FROM customers WHERE user_id=?', c.b.id)).toHaveLength(0)
  await save(await c.client(c.b.email), { code: 'ABC-0', phone: '0901 234 567' })
})
test('#32 · KH00004 theo hậu tố, tự sinh đồng thời và kiểm lại trùng trước ghi', async ({ crm: c }) => {
  for (const code of ['KH00001', 'KH00003', 'ABC-99']) c.customer(c.a.id, code)
  c.customer(c.b.id, 'KH99999')
  const a = await c.actor(),
    b = await c.actor()
  await save(a, { step: 'confirm' })
  expect(c.sql('SELECT id FROM customers WHERE user_id=?', c.a.id)).toHaveLength(3)
  await save(b, {})
  await save(a, {}, 422)
  await Promise.all([a, b].map((ctx, i) => save(ctx, { email: c.email(i) }, 200, 8000 + i)))
  expect(
    c.sql('SELECT code FROM customers WHERE user_id=? ORDER BY code', c.a.id).map((x) => x.code),
  ).toEqual(['ABC-99', 'KH00001', 'KH00003', 'KH00004', 'KH00005', 'KH00006'])
})
test('#32 · Vue thêm, sửa lại và hoàn tất', ({ page, crm: c }) => customerUI(page, c, false))
