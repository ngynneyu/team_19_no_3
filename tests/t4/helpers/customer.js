import { call, expect, invalid, enter } from './fixtures.js'

export const form = {
  code: '',
  name: 'Khách Đà Nẵng',
  email: 'Sale@Example.Test',
  customer_type: 1,
  phone: '',
  facebook_url: '',
  note: '',
  step: 'save',
}
export const save = (ctx, patch, status = 200, port = 8000) =>
  call(ctx, 'customer', 'POST', { ...form, ...patch }, status, port)

export function checkDuplicate(errors, field) {
  const label = field === 'email' ? 'Email' : 'Số điện thoại'
  expect(errors[field]).toMatch(new RegExp('^' + label + ' đã có ở khách hàng DUP\\s*[-–—]\\s*Mai Linh\\.$'))
}

export async function validateCustomer(c, edit) {
  const ctx = await c.actor()
  const original = edit ? { id: c.customer(c.a.id), code: 'KH00001' } : {}
  c.customer(c.a.id, 'DUP')
  c.sql("UPDATE customers SET name='Mai Linh',phone='0901234567' WHERE code='DUP' AND user_id=?", c.a.id)
  const snapshot = () => c.sql('SELECT * FROM customers WHERE user_id=? ORDER BY id', c.a.id)
  const before = snapshot()
  const cases = [
    ['name', { name: '' }],
    ['name', { name: 'Đ'.repeat(101) }],
    ['code', { code: 'a!' }],
    ['code', { code: 'A'.repeat(21) }],
    ['customer_type', { customer_type: 0 }],
    ['customer_type', { customer_type: 3 }],
    ['note', { note: 'á'.repeat(1001) }],
    ['email', { email: 'abc' }],
    ['email', { email: 'a'.repeat(60) + '@' + 'b'.repeat(35) + '.test' }],
    ['*', { email: '' }],
    ['facebook_url', { facebook_url: 'https://facebook.com.example.test/x' }],
    ['facebook_url', { facebook_url: 'https://fb.com/' + 'x'.repeat(241) }],
    ['code', { code: 'DUP' }],
  ]
  for (const phone of ['1234567890', '01234a5678', '012345678', '012345678912', '0901/234567'])
    cases.push(['phone', { phone }])
  if (edit) cases.push(['code', { code: '' }])
  for (const step of ['confirm', 'save']) {
    await invalid(ctx, 'customer', { ...form, ...original, step }, cases)
    for (const [field, value] of Object.entries({ email: 'DUP@EXAMPLE.TEST', phone: '0901 234 567' })) {
      const res = await save(ctx, { ...original, [field]: value, step }, 422)
      checkDuplicate(res.errors, field)
    }
  }
  expect(snapshot()).toEqual(before)
  await save(ctx, {
    ...original,
    code: 'X'.repeat(20),
    name: 'Đ'.repeat(100),
    note: 'ộ'.repeat(1000),
    email: 'a'.repeat(60) + '@' + 'b'.repeat(34) + '.test',
    phone: '01234567891',
    facebook_url: 'https://fb.com/' + 'x'.repeat(240),
  })
}
export async function customerUI(page, c, edit) {
  if (edit) c.customer(c.a.id)
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Khách hàng').click()
  if (edit) await page.getByRole('row').filter({ hasText: 'KH00001' }).getByText('Sửa').click()
  else
    await page
      .getByText(/Thêm.*khách hàng|Thêm mới/i)
      .first()
      .click()
  const name = page.getByLabel('Tên khách hàng', { exact: true })
  if (edit) await expect(name).toHaveValue('Khách KH00001')
  else await expect(page.getByLabel(/Lead/)).toBeChecked()
  await name.fill('Khách thử 32')
  await page.getByLabel('Email', { exact: true }).fill('sale@example.test')
  const confirm = page.getByRole('button', { name: 'Xác nhận' })
  await confirm.click()
  await expect(page.getByText('Khách thử 32', { exact: true })).toBeVisible()
  await page.getByText('Sửa lại', { exact: true }).click()
  await expect(name).toHaveValue('Khách thử 32')
  await confirm.click()
  await page.getByRole('button', { name: edit ? 'Cập nhật' : 'Đăng ký' }).click()
  await expect(page.getByText(/thành công/i)).toBeVisible()
  expect(c.sql("SELECT id FROM customers WHERE user_id=? AND name='Khách thử 32'", c.a.id)).toHaveLength(1)
}
