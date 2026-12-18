import { test, expect, call, clock, invalid } from '../helpers/fixtures.js'
import { messages } from '../helpers/mail.js'

const notice =
  'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.'
const send = (ctx, email, status = 200) => call(ctx, 'forgot', 'POST', { email }, status, 8003)
test('#30 · email bắt buộc và đúng định dạng', async ({ crm: c }) => {
  await invalid(await c.client(), 'forgot', {}, [
    ['email', { email: '' }],
    ['email', { email: 'abc' }],
  ])
  expect(c.one('SELECT reset_requested FROM users WHERE id=?', c.a.id).reset_requested).toBe(0)
})
test('#30 · phản hồi giống nhau, chỉ ghi một cờ cho user hoạt động, không gửi thư', async ({ crm: c }) => {
  const pending = c.user('pending', 0),
    locked = c.user('locked', 2)
  const before = (await messages()).length
  const admin = c.tag + '@a.test'
  c.sql('INSERT INTO admins(login_id,password) SELECT ?,password FROM admins WHERE id=1', admin)
  try {
    const ctx = await c.client()
    const credentials = () =>
      JSON.stringify(
        c.sql(
          'SELECT id,password,activation_token,token_expired,status FROM users WHERE email LIKE ? ORDER BY id',
          c.tag + '%',
        ),
      )
    const previous = credentials()
    const first = await send(ctx, c.a.email)
    expect(first.message).toBe(notice)
    expect(first.data).toBeNull()
    for (const address of [pending.email, locked.email, c.email('unknown'), admin])
      expect(await send(ctx, address)).toEqual(first)
    expect(c.sql('SELECT id FROM users WHERE email LIKE ? AND reset_requested=1', c.tag + '%')).toEqual([
      { id: c.a.id },
    ])
    expect((await messages()).length).toBe(before)
    expect(credentials() === previous).toBe(true)
    await c.actor()
  } finally {
    c.sql('DELETE FROM admins WHERE login_id=?', admin)
  }
})
test('#30 · giới hạn lần sáu, đổi email, phiên độc lập và hết 10 phút', async ({ crm: c }) => {
  const ctx = await c.client()
  const at = () => c.one('SELECT reset_requested_at FROM users WHERE id=?', c.a.id).reset_requested_at
  await send(ctx, c.a.email)
  const old = at()
  clock('2030-01-02 12:00:03')
  await send(ctx, c.a.email)
  expect(at() > old).toBe(true)
  for (let i = 0; i < 3; i++) await send(ctx, c.email(i))
  const time = at()
  clock('2030-01-02 12:01:00')
  expect((await send(ctx, c.a.email, 429)).message).toBe('Vui lòng thử lại sau.')
  expect(at()).toBe(time)
  await send(await c.client(), c.a.email)
  expect(at() > time).toBe(true)
  clock('2030-01-02 12:09:59')
  await send(ctx, c.b.email, 429)
  clock('2030-01-02 12:10:01')
  await send(ctx, c.b.email)
  expect(c.one('SELECT reset_requested FROM users WHERE id=?', c.b.id).reset_requested).toBe(1)
})
test('#30 · F5 không đặt lại giới hạn trong cùng phiên', async ({ crm: c, page }) => {
  await page.goto('/')
  for (let i = 0; i < 5; i++) await call(page.request, 'forgot', 'POST', { email: c.email(i) })
  await page.reload()
  const result = await call(page.request, 'forgot', 'POST', { email: c.a.email }, 429)
  expect(result.message).toBe('Vui lòng thử lại sau.')
  expect(c.one('SELECT reset_requested,reset_requested_at FROM users WHERE id=?', c.a.id)).toEqual({
    reset_requested: 0,
    reset_requested_at: null,
  })
})

test('#30 · Vue hiện lỗi, giữ email và thông báo chung', async ({ crm: c, page }) => {
  await page.goto('/')
  await page.getByText('Quên mật khẩu', { exact: true }).click()
  const email = page.getByLabel('Email', { exact: true })
  const submit = page.getByRole('button', { name: 'Gửi yêu cầu' })
  await expect(email).toHaveValue('')
  await submit.click()
  await expect(page.getByText('Hãy nhập email.', { exact: true })).toBeVisible()
  await email.fill(c.a.email)
  await submit.click()
  await expect(page.getByText(notice)).toBeVisible()
})
