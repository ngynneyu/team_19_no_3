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
    VALUES (?,?,1,?,?,?)`,
    c.a.id,
    id,
    '2025-01-0' + n + ' 10:00:00',
    'Gọi ' + n,
    '2025-02-0' + n + ' 12:00:00',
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
  if (!isOrder) {
    await expect(row).toContainText('Lead')
    const fb = row.locator('a[href="https://fb.com/example"]')
    await expect(fb).toHaveAttribute('rel', /noopener/)
    await expect(fb).toHaveAttribute('target', '_blank')
  }
  const button = row.getByText('Xóa')
  await confirmAction(page, button, [code], false)
  await expect(row).toBeVisible()
  await confirmAction(page, button, [code], true)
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
  await confirmAction(page, rows.first().getByText('Xóa'), [orders ? 'DH000001' : 'KH00001'], true)
  await expect(rows).toHaveCount(10)
  await expect(rows.first().locator('td').first()).toHaveText('1')
  expect(c.sql('SELECT id FROM ' + key + ' WHERE user_id=?', c.a.id)).toHaveLength(10)
}

export async function confirmAction(page, button, texts, accept) {
  let message
  const handler = async (dialog) => {
    message = dialog.message()
    if (accept) await dialog.accept()
    else await dialog.dismiss()
  }
  page.once('dialog', handler)
  try {
    await button.click()
    const modal = page.getByRole('dialog')
    await expect.poll(async () => message !== undefined || (await modal.isVisible())).toBe(true)
    if (message !== undefined) {
      for (const text of texts) expect(message).toContain(text)
    } else {
      for (const text of texts) await expect(modal).toContainText(text)
      await modal.getByRole('button', { name: accept ? /Xóa|Đồng ý|OK|Xác nhận/ : /Hủy/ }).click()
    }
  } finally {
    page.off('dialog', handler)
  }
}
