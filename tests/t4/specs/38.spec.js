import { errors } from '@playwright/test'
import { test, expect, call, privateApi, enter } from '../helpers/fixtures.js'
import { activity, confirmAction, money, search } from '../helpers/lists.js'
import { checkFirstCustomer, customerCards, customerPicker, hasCustomerId } from '../helpers/ui.js'

privateApi(38, 'customer', 'GET', (c) => ({ id: c.customer(c.a.id), detail: 1 }))
const detail = (ctx, id) => search(ctx, 'customer', { id, detail: 1 })
function sample(c) {
  const id = c.customer(c.a.id, 'KH00001', 2)
  c.sql(
    "UPDATE customers SET phone='0901234567',facebook_url='https://fb.com/abc',note=?,next_contact_at='2025-02-02 12:00:00' WHERE id=?",
    'Dòng 1\nDòng 2',
    id,
  )
  const oid = c.order(c.a.id, id, 1, 2, 200000)
  c.sql('UPDATE orders SET quantity=2,unit_price=100000 WHERE id=?', oid)
  const other = c.order(c.a.id, id, 2, 4, 900000, '2025-01-02')
  c.sql("UPDATE orders SET product_name='Trà sen' WHERE id=?", other)
  activity(c, id)
  activity(c, id, 2)
  return id
}
test('#38 · sáu thẻ rỗng, ID không tồn tại và sai chủ', async ({ crm: c }) => {
  const ctx = await c.actor(),
    id = c.customer(c.a.id),
    foreign = c.customer(c.b.id)
  const data = await detail(ctx, id)
  expect(data).toMatchObject({
    id,
    order_count: 0,
    last_activity_at: null,
    next_contact_at: null,
    orders: [],
    activities: [],
  })
  money(data, [0, 0, 0])
  for (const key of [foreign, 9999999]) {
    const res = await call(ctx, 'customer', 'GET', { id: key, detail: 1 }, 404)
    expect(res.message).toBe('Không tìm thấy khách hàng.')
  }
})
test('#38 · sáu thẻ và hai bảng, so No6 và cập nhật hẹn sau thêm/xóa', async ({ crm: c }) => {
  const ctx = await c.actor(),
    id = sample(c)
  const row = await detail(ctx, id)
  expect(row).toMatchObject({
    id,
    order_count: 1,
    last_activity_at: '2025-01-02 10:00:00',
    next_contact_at: '2025-02-02 12:00:00',
  })
  money(row, [200000, 50000, 150000])
  expect(row.orders.map((x) => x.order_code)).toEqual(['DH000002', 'DH000001'])
  expect(row.activities.map((x) => x.content)).toEqual(['Gọi 2', 'Gọi 1'])
  const brief = (await search(ctx, 'customers')).items[0]
  expect([brief.order_count, Number(brief.revenue)]).toEqual([1, 200000])
  await call(ctx, 'activity', 'POST', {
    customer_id: id,
    activity_type: 2,
    activity_at: '2025-01-03 10:00:00',
    content: 'Mới',
    next_contact_at: null,
  })
  const updated = await detail(ctx, id)
  expect(updated.next_contact_at).toBeNull()
  await call(ctx, 'activity', 'DELETE', { customer_id: id, id: updated.activities[0].id })
  expect((await detail(ctx, id)).next_contact_at).toBe(row.next_contact_at)
})
test('#38 · Vue liên hệ, ghi chú, tải lại và chọn sẵn khách khi tạo đơn', async ({ crm: c, page }) => {
  c.customer(c.a.id, 'AAA', 2)
  const id = sample(c)
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Khách hàng').click()
  await page.getByText('Khách KH00001', { exact: true }).click()
  await page.reload()
  await expect(page.locator('a[href="mailto:kh00001@example.test"]')).toBeVisible()
  await expect(page.locator('a[href="tel:0901234567"]')).toBeVisible()
  const fb = page.locator('a[href="https://fb.com/abc"]')
  await expect(fb).toHaveAttribute('target', '_blank')
  await expect(fb).toHaveAttribute('rel', /noopener/)
  await expect(page.getByText(/Dòng 1\s+Dòng 2/)).toBeVisible()
  for (const text of ['DH000001', 'DH000002', 'Gọi 1', 'Gọi 2'])
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible()
  await page.getByText('Tạo đơn hàng', { exact: true }).click()
  await expect(page).toHaveURL((url) => hasCustomerId(url, id))
  const picker = customerPicker(page)
  const isSelect = await picker.evaluate((el) => el.tagName === 'SELECT')
  await expect(picker).toHaveValue(isSelect ? String(id) : /\bKH00001\b/)
})
test('#38 · mở sửa khách, sửa đơn và trở về tìm kiếm khi sai chủ', async ({ crm: c, page }) => {
  const id = sample(c)
  const foreign = c.customer(c.b.id, 'OTHER')
  await enter(page, c.a.email)
  await page.goto('/#customer?id=' + id)
  await page.getByText('DH000001', { exact: true }).click()
  await expect(page.getByLabel('Tên sản phẩm')).toHaveValue('Cà phê')
  await expect(page.getByLabel('Ngày đặt hàng')).toHaveValue('2025-01-01')
  await page.goto('/#customer?id=' + id)
  await page
    .getByText(/^Sửa( khách hàng)?$/)
    .first()
    .click()
  await expect(page.getByLabel('Mã khách hàng')).toHaveValue('KH00001')
  await page.goto('/#customer?id=' + foreign)
  await expect(page.getByText('Không tìm thấy khách hàng.', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Từ khóa')).toBeVisible()
  await expect(page.getByText('Khách OTHER', { exact: true })).toHaveCount(0)
})
test('#38 · kiểm tra xác nhận và cập nhật lịch sử sau khi xóa', async ({ crm: c, page }) => {
  const id = sample(c)
  await enter(page, c.a.email)
  await page.goto('/#customer?id=' + id)
  const row = page.getByRole('row').filter({ hasText: 'Gọi 2' })
  await customerCards(page, 2)
  for (const accept of [false, true]) {
    await confirmAction(page, row.getByText('Xóa'), ['2025-01-02 10:00', 'Gọi điện'], accept)
    if (!accept) await expect(row).toBeVisible()
  }
  await customerCards(page, 1)
  await expect(row).toHaveCount(0)
  await expect(page.getByText('Gọi 1', { exact: true })).toBeVisible()
  await expect.poll(() => c.sql('SELECT id FROM customer_activities WHERE customer_id=?', id).length).toBe(1)
})
test('#38 · phản hồi chậm không ghi đè khách vừa mở', async ({ crm: c, page }) => {
  const first = c.customer(c.a.id, 'ONE'),
    second = c.customer(c.a.id, 'TWO')
  await enter(page, c.a.email)
  const ready = Promise.withResolvers()
  const hold = Promise.withResolvers()
  const settled = Promise.withResolvers()
  await page.route('**/customer.php?*', async (route) => {
    const request = route.request()
    if (new URL(request.url()).searchParams.get('id') !== String(first)) return route.continue()
    const finish = (completed) => {
      if (completed !== request) return
      page.off('requestfinished', finish)
      page.off('requestfailed', finish)
      settled.resolve(completed.failure()?.errorText ?? null)
    }
    page.on('requestfinished', finish)
    page.on('requestfailed', finish)
    let response
    try {
      response = await route.fetch({ maxRedirects: 0 })
    } catch (error) {
      ready.resolve({ error })
      return route.abort()
    }
    ready.resolve({ response })
    await hold.promise
    await route.fulfill({ response })
  })
  await page.goto('/#customer?id=' + first)
  try {
    const { response, error } = await ready.promise
    if (error) throw error
    await checkFirstCustomer(response, first)
    await page.goto('/#customer?id=' + second)
    await expect(page.getByText('Khách TWO', { exact: true })).toBeVisible()
  } finally {
    hold.resolve()
  }
  // Chromium reports ERR_ABORTED if the app cancels the obsolete request.
  expect([null, 'net::ERR_ABORTED']).toContain(await settled.promise)
  // Hash navigation can already be idle. Observe late renders after this exact request.
  const stale = page.getByText('Khách ONE', { exact: true })
  await expect(stale.waitFor({ state: 'visible', timeout: 500 })).rejects.toBeInstanceOf(errors.TimeoutError)
  await expect(stale).toHaveCount(0)
  await expect(page.getByText('Khách TWO', { exact: true })).toBeVisible()
})
