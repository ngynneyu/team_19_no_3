import { test, expect, call, enter, origin, password } from '../helpers/fixtures.js'
import { signup, register, activation, picture, messages } from '../helpers/mail.js'

const success = 'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.'
const expired = 'Liên kết kích hoạt đã hết hạn. Vui lòng đăng ký lại.'
const invalid = 'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.'
async function open(page, link, port = 8000) {
  // Prevent Playwright from including the URL or token in failure output.
  try {
    // Only clock and concurrency cases swap the port of the verified link.
    await page.goto(port === 8000 ? link : link.replace(origin(8000), origin(port)))
    await page
      .getByText(/Kích hoạt tài khoản thành công|Liên kết kích hoạt/)
      .first()
      .waitFor()
    const text = await page.locator('body').innerText()
    if (/[a-f0-9]{64}|@example\.test/.test(text)) throw Error()
    return [success, expired, invalid].find((s) => text.includes(s))
  } catch {
    throw Error('Không mở được trang kích hoạt an toàn')
  }
}
async function issue(c) {
  const form = { ...signup(c.email()), avatar: picture() }
  await register(await c.client(), form)
  return activation(form)
}
test('#29 · mở thư ở trình duyệt mới, dùng một lần, không tự đăng nhập', async ({ crm: c, page }) => {
  const link = await issue(c)
  await call(page.request, 'login', 'POST', { identifier: c.email(), password }, 403)
  expect(await open(page, link)).toBe(success)
  expect(
    c.one("SELECT status,activation_token='' AS used,token_expired FROM users WHERE email=?", c.email()),
  ).toEqual({ status: 1, used: 1, token_expired: null })
  await call(page.request, 'session', 'GET', {}, 401)
  expect(await open(page, link)).toBe(invalid)
  await enter(page, c.email())
  await page.reload()
  await expect(page.getByRole('button', { name: /An Nguyễn/ })).toBeVisible()
  const avatar = c.one('SELECT avatar FROM users WHERE email=?', c.email()).avatar
  expect(avatar).toBeTruthy()
  await expect(page.locator('header img')).toBeVisible()
  expect((await page.locator('header img').getAttribute('src')).endsWith(avatar)).toBe(true)
})

for (const late of [false, true])
  test('#29 · ' + (late ? 'quá hạn một giây' : 'đúng hạn vẫn kích hoạt'), async ({ crm: c, page }) => {
    const link = await issue(c)
    c.sql(
      'UPDATE users SET token_expired=? WHERE email=?',
      late ? '2030-01-02 11:59:59' : '2030-01-02 12:00:00',
      c.email(),
    )
    const state = () => JSON.stringify(c.one('SELECT * FROM users WHERE email=?', c.email()))
    const before = state()
    expect(await open(page, link, 8003)).toBe(late ? expired : success)
    if (late) expect(state() === before).toBe(true)
    expect(c.one('SELECT status FROM users WHERE email=?', c.email()).status).toBe(late ? 0 : 1)
    await expect(page.getByText(late ? 'Đăng ký' : 'Đăng nhập', { exact: true }).first()).toBeVisible()
    expect(await messages(c.email())).toHaveLength(1)
  })
test('#29 · thiếu, rỗng, sai kiểu, đã khóa và đã xóa', async ({ crm: c, page }) => {
  const link = await issue(c)
  for (const query of ['', '?token=', '?token[]=x', '?token=' + '0'.repeat(64)])
    expect(await open(page, origin(8000) + '/user/activate.php' + query)).toBe(invalid)
  expect(c.one('SELECT status FROM users WHERE email=?', c.email()).status).toBe(0)
  c.sql('UPDATE users SET status=2 WHERE email=?', c.email())
  expect(await open(page, link)).toBe(invalid)
  c.sql('DELETE FROM users WHERE email=?', c.email())
  expect(await open(page, link)).toBe(invalid)
})
test('#29 · hai tab chỉ kích hoạt thành công một lần', async ({ crm: c, context }) => {
  const link = await issue(c)
  const pages = await Promise.all([context.newPage(), context.newPage()])
  const outcomes = await Promise.all(pages.map((page, i) => open(page, link, 8000 + i)))
  expect(outcomes.sort()).toEqual([success, invalid].sort())
})
