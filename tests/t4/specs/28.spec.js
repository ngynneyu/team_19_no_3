import { test, expect, call, password, invalid } from '../helpers/fixtures.js'
import { signup, register, activation, picture, files, messages } from '../helpers/mail.js'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

test('#28 · kiểm tra cả xác nhận và lưu, sai dữ liệu không tạo user hay thư', async ({ crm: c, page }) => {
  const form = signup(c.email())
  const jpg = Buffer.from(
    await page.evaluate(() => document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]),
    'base64',
  )
  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64')
  for (const ext of ['jpg', 'jpeg', 'gif']) {
    const avatar = {
      name: 'avatar.' + ext,
      mimeType: ext === 'gif' ? 'image/gif' : 'image/jpeg',
      buffer: ext === 'gif' ? gif : jpg,
    }
    await register(await c.client(), { ...form, email: c.email(ext), avatar })
    expect(files()).toContain(c.one('SELECT avatar FROM users WHERE email=?', c.email(ext)).avatar)
  }
  const validEmail = 'a'.repeat(60) + '@' + 'b'.repeat(34) + '.test'
  const ctx = await c.client()
  await register(ctx, { ...form, email: validEmail, step: 'confirm' })
  const before = files()
  for (const step of ['confirm', 'save']) {
    const bad = [
      ['email', { email: '' }],
      ['email', { email: 'a@' }],
      ['email', { email: 'a'.repeat(60) + '@' + 'b'.repeat(35) + '.test' }],
      ['name', { name: '' }],
      ['name', { name: 'Đ'.repeat(51) }],
      ['password_confirm', { password_confirm: '' }],
      ['password_confirm', { password_confirm: 'khác' }],
    ]
    for (const value of ['', 'Abcdef1', '1' + 'a'.repeat(32), '12345678', 'abcdefgh'])
      bad.push(['password', { password: value, password_confirm: value }])
    const avatar = picture()
    for (const file of [
      picture(2097153),
      { ...avatar, name: 'a.txt' },
      { ...avatar, buffer: Buffer.from('text') },
    ])
      bad.push(['avatar', { avatar: file }])
    await invalid(await c.client(), 'register', { ...form, step }, bad)
  }
  expect(c.sql('SELECT id FROM users WHERE email=?', form.email)).toHaveLength(0)
  expect(await messages(form.email)).toHaveLength(0)
  expect(files()).toEqual(before)
})

test('#28 · biên hợp lệ, không ghi sớm, hash, avatar và thư kích hoạt', async ({ crm: c }) => {
  for (const n of [8, 32]) {
    const ctx = await c.client()
    const pass = 'a'.repeat(n - 1) + '1'
    const form = { ...signup(c.email(n)), password: pass, password_confirm: pass, name: 'Đ'.repeat(50) }
    if (n === 32) form.avatar = picture(2097152)
    await register(ctx, { ...form, step: 'confirm' })
    expect(c.sql('SELECT id FROM users WHERE email=?', form.email)).toHaveLength(0)
    expect(await messages(form.email)).toHaveLength(0)
    await register(ctx, form)
    const row = c.one(
      'SELECT status,avatar,TIMESTAMPDIFF(SECOND,created,token_expired) AS ttl FROM users WHERE email=?',
      form.email,
    )
    expect(row.status).toBe(0)
    expect(Math.abs(row.ttl - 86400)).toBeLessThanOrEqual(2)
    if (n === 8) expect(row.avatar).toBe('')
    else {
      expect(row.avatar).toMatch(/^[\w.-]+\.png$/i)
      expect(row.avatar).not.toBe('test.png')
      expect(files()).toContain(row.avatar)
    }
    const link = await activation(form)
    const token = new URL(link).searchParams.get('token')
    expect(
      c.one('SELECT activation_token=? AS ok FROM users WHERE email=?', token, form.email).ok,
    ).toBe(1)
    const login = await call(ctx, 'login', 'POST', { identifier: form.email, password: pass }, 403)
    expect(login.message).toContain('chưa được kích hoạt')
    await register(ctx, form, 422)
    expect(await messages(form.email)).toHaveLength(1)
  }
})

test('#28 · chỉ thay bản ghi chờ quá 24 giờ, giữ tài khoản hoạt động và khóa', async ({ crm: c }) => {
  for (const [state, hours] of [
    [1, 25],
    [2, 25],
    [0, 23],
    [0, 24],
    [0, 25],
  ]) {
    const u = c.user('age' + state + hours, state)
    const avatar = c.tag + '-' + u.id + '.png'
    writeFileSync(join(process.env.T4_API_DIR, 'web/avatar', avatar), picture().buffer)
    c.sql(
      "UPDATE users SET avatar=?,created=DATE_SUB('2030-01-02 12:00:00',INTERVAL ? HOUR) WHERE id=?",
      avatar,
      hours,
      u.id,
    )
    const replace = state === 0 && hours === 25
    await register(await c.client(), signup(u.email), replace ? 200 : 422, 8003)
    const rows = c.sql('SELECT id FROM users WHERE email=?', u.email)
    expect(rows).toHaveLength(1)
    expect(rows[0].id !== u.id).toBe(replace)
    expect(files().includes(avatar)).toBe(!replace)
    expect(await messages(u.email)).toHaveLength(Number(replace))
  }
})

test('#28 · lỗi SMTP dọn ảnh và DB, hai lần gửi lại đồng thời chỉ tạo một user', async ({ crm: c }) => {
  const before = files()
  const form = { ...signup(c.email()), avatar: picture() }
  const res = await register(await c.client(), form, 500, 8002)
  expect(res.message).toBe('Không gửi được email kích hoạt, vui lòng thử lại sau.')
  expect(files()).toEqual(before)
  expect(c.sql('SELECT id FROM users WHERE email=?', form.email)).toHaveLength(0)
  const results = await Promise.all(
    [8000, 8001].map(async (p) => register(await c.client(), form, [200, 422, 409], p)),
  )
  expect(results.filter((r) => r.success)).toHaveLength(1)
  expect(c.sql('SELECT id FROM users WHERE email=?', form.email)).toHaveLength(1)
  expect(files().length).toBe(before.length + 1)
  await activation(form)
})

test('#28 · Vue giữ dữ liệu khi sửa lại, hoàn tất mới gửi thư', async ({ crm: c, page }) => {
  await page.goto('/')
  await page.getByText('Đăng ký', { exact: true }).first().click()
  const email = page.getByLabel('Email', { exact: true })
  await expect(email).toHaveValue('')
  await email.fill(c.email())
  await page.getByLabel(/Họ tên|Tên hiển thị/).fill('An Nguyễn')
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByLabel(/Nhập lại mật khẩu/).fill(password)
  await page.locator('input[type=file]').setInputFiles(picture())
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(page.getByText(c.email(), { exact: true })).toBeVisible()
  await page.getByText('Sửa lại', { exact: true }).click()
  await expect(email).toHaveValue(c.email())
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await page.getByRole('button', { name: 'Đăng ký' }).click()
  await expect(page.getByText(/24 giờ/)).toBeVisible()
  await activation(signup(c.email()))
  expect(c.one('SELECT avatar FROM users WHERE email=?', c.email()).avatar).toMatch(/\.png$/i)
})
