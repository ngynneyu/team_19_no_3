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
