import { call, expect, invalid, enter, day, rejectUpdate } from './fixtures.js'

export const order = (customer_id, id) => ({
  customer_id,
  ...(id ? { id } : {}),
  order_date: '2025-03-01',
  product_name: 'Cà phê',
  quantity: 2,
  unit_price: 100000,
  payment_status: 2,
  paid_amount: 50000,
  total_amount: 1,
  note: 'Thử',
  step: 'save',
})
export const save = (ctx, data, status = 200, port = 8000) => call(ctx, 'order', 'POST', data, status, port)
export const rows = (c) => c.sql('SELECT * FROM orders WHERE user_id=? ORDER BY id', c.a.id)
export const customer = (c, id) => c.one('SELECT customer_type,converted_at FROM customers WHERE id=?', id)
export async function validateOrder(c, edit) {
  const ctx = await c.actor(),
    cid = c.customer(c.a.id)
  const form = order(cid, edit ? c.order(c.a.id, cid, 1, 4) : undefined)
  const before = rows(c)
  const cases = [
    ['customer_id', { customer_id: null }],
    ['order_date', { order_date: '' }],
    ['order_date', { order_date: '2025-02-29' }],
    ['order_date', { order_date: '03/01/2025' }],
    ['order_date', { order_date: day(1) }],
    ['product_name', { product_name: '' }],
    ['product_name', { product_name: 'Đ'.repeat(201) }],
    ['note', { note: 'Đ'.repeat(1001) }],
    ['*', { quantity: 1000, unit_price: 1000000000 }],
    ['*', { unit_price: 0, paid_amount: 1 }],
    ['payment_status', { payment_status: 0 }],
    ['payment_status', { payment_status: 5 }],
    ['payment_status', { payment_status: null }],
  ]
  for (const [field, values] of Object.entries({
    quantity: [null, 0, 1.1, 100001],
    unit_price: [null, -1, 0.5, 1000000001],
    paid_amount: [null, 0, -1, 1.5, 200000, 200001],
  }))
    for (const v of values) cases.push([field, { [field]: v }])
  for (const step of ['confirm', 'save']) await invalid(ctx, 'order', { ...form, step }, cases)
  expect(rows(c)).toEqual(before)
  expect(customer(c, cid).customer_type).toBe(1)
  for (const [quantity, unit_price, total] of [
    [1, 0, 0],
    [100000, 1, 100000],
    [999, 1000000000, 999000000000],
  ]) {
    await save(ctx, {
      ...form,
      quantity,
      unit_price,
      payment_status: 3,
      product_name: 'Đ'.repeat(200),
      note: 'Á'.repeat(1000),
    })
    const row = rows(c).at(-1)
    expect([Number(row.total_amount), Number(row.paid_amount)]).toEqual([total, total])
  }
}
export async function failedConversion(c, edit) {
  const ctx = await c.actor(),
    cid = c.customer(c.a.id, 'ROLLBACK')
  const form = order(cid, edit ? c.order(c.a.id, cid, 1, 4) : undefined)
  const before = rows(c)
  await rejectUpdate(c, "code <> 'ROLLBACK' OR customer_type=1", async () => {
    await save(ctx, form, 500)
    expect(rows(c)).toEqual(before)
    expect(customer(c, cid)).toEqual({ customer_type: 1, converted_at: null })
  })
}
export async function orderUI(page, c, edit) {
  const cid = c.customer(c.a.id)
  c.customer(c.a.id, 'ABC')
  if (edit) c.order(c.a.id, cid, 1)
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Đơn hàng').click()
  if (edit) await page.getByRole('row').filter({ hasText: 'DH000001' }).getByText('Sửa').click()
  else
    await page
      .getByText(/Thêm mới|Thêm đơn|Tạo đơn/)
      .first()
      .click()
  const picker = page.getByLabel('Khách hàng', { exact: true })
  if (!edit) {
    await expect(page.getByLabel('Ngày đặt hàng')).toHaveValue(day())
    await expect(page.getByLabel('Trạng thái thanh toán')).toHaveValue('1')
    if (await picker.evaluate((el) => el.tagName === 'SELECT')) {
      const labels = (await picker.locator('option').allTextContents()).filter((s) => /KH00001|ABC/.test(s))
      expect(labels).toMatchObject(
        [/ABC.*Khách ABC/, /KH00001.*Khách KH00001/].map((x) => expect.stringMatching(x)),
      )
      await picker.selectOption(String(cid))
    } else {
      await picker.fill('KH00001')
      await page.getByRole('option', { name: /KH00001.*Khách KH00001/ }).click()
    }
  }
  await expect(picker).toHaveValue(new RegExp('^' + cid + '$|KH00001'))
  await page.getByLabel('Tên sản phẩm').fill('Gạo')
  await page.getByLabel('Số lượng').fill('2')
  await page.getByLabel(/Đơn giá/).fill('100000')
  await expect(page.getByText(/200[., ]000/).first()).toBeVisible()
  const paid = page.getByLabel(/Số tiền đã thanh toán/)
  await expect(paid).toBeHidden()
  await page.getByLabel('Trạng thái thanh toán').selectOption('2')
  await paid.fill('50000')
  const next = page.getByRole('button', { name: 'Xác nhận' })
  await next.click()
  await page.getByText('Sửa lại', { exact: true }).click()
  await expect(paid).toHaveValue(/50[., ]?000/)
  await next.click()
  await page.getByRole('button', { name: edit ? 'Cập nhật' : 'Đăng ký' }).click()
  await expect(page.getByText(/thành công/i)).toBeVisible()
  expect(rows(c)).toHaveLength(1)
  expect(Number(rows(c)[0].paid_amount)).toBe(50000)
}
