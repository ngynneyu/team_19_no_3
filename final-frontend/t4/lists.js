import { expect, enter, call } from './fixtures.js'

export const search = async (ctx, key, filters = {}) => (await call(ctx, key, 'GET', filters)).data
export const money = (data, expected) => {
  const fields = ['revenue', 'paid', 'debt']
  for (const field of fields) expect(String(data[field])).toMatch(/^\d+$/)
  expect(fields.map((k) => Number(data[k]))).toEqual(expected)
}
export function activity(c, id, n = 1) {
  return c.sql(
    `INSERT INTO customer_activities(user_id,customer_id,activity_type,activity_at,content,next_contact_at)
    VALUES (?,?,1,?,?,'2025-02-01 12:00:00')`,
    c.a.id,
    id,
    '2025-01-0' + n + ' 10:00:00',
    'Gọi ' + n,
  )
}
export async function removeUI(page, c, key, code) {
  const isOrder = key === 'orders'
  await enter(page, c.a.email)
  await page.route('**/app/controller/' + key + '.php*', (route) => route.abort(), { times: 1 })
  await page
    .getByRole('navigation')
    .getByText(isOrder ? 'Đơn hàng' : 'Khách hàng')
    .click()
  await page.getByRole('button', { name: 'Thử lại' }).click()
  const row = page.getByRole('row').filter({ hasText: code })
  const button = row.getByText('Xóa')
  const dialog = page.getByRole('dialog')
  await button.click()
  await expect(dialog).toContainText(code)
  await dialog.getByText('Hủy').click()
  await expect(row).toBeVisible()
  await button.click()
  await dialog.getByRole('button', { name: /Xóa|Đồng ý|OK/ }).click()
  await expect(row).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/chưa có|không tìm thấy/i).first()).toBeVisible()
  expect(c.sql('SELECT id FROM ' + key + ' WHERE user_id=?', c.a.id)).toHaveLength(0)
}

export async function lastPage(page, c, key) {
  const orders = key === 'orders'
  const cid = orders ? c.customer(c.a.id, 'KH00001', 2) : null
  for (let i = 1; i <= 11; i++) {
    if (orders) c.order(c.a.id, cid, i)
    else c.customer(c.a.id, 'KH' + String(i).padStart(5, '0'))
  }
  await enter(page, c.a.email)
  await page
    .getByRole('navigation')
    .getByText(orders ? 'Đơn hàng' : 'Khách hàng')
    .click()
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(10)
  await page.getByRole('button', { name: /^(Trang )?2$/i }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first().locator('td').first()).toHaveText('11')
  await expect(rows.first()).toContainText(orders ? 'DH000001' : 'KH00001')
  await rows.first().getByText('Xóa').click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Xóa|Đồng ý|OK/ })
    .click()
  await expect(rows).toHaveCount(10)
  await expect(rows.first().locator('td').first()).toHaveText('1')
  expect(c.sql('SELECT id FROM ' + key + ' WHERE user_id=?', c.a.id)).toHaveLength(10)
}
