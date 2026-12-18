import { confirmAction } from '../helpers/lists.js'
import { test, expect, call, privateApi, denied, password, enter } from '../helpers/fixtures.js'
import { letter, messages, files, picture } from '../helpers/mail.js'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

privateApi(31, 'users', 'GET', () => ({}), true)
for (const action of ['lock', 'unlock', 'reset', 'delete'])
  privateApi(31, 'users', 'POST', (c) => ({ id: c.a.id, action }), true, action)
const act = (ctx, id, action, status = 200, port = 8000) =>
  call(ctx, 'users', 'POST', { id, action }, status, port)

test('#31 · bộ lọc, 10/20 dòng, ngày giảm, tổng và trạng thái 0', async ({ crm: c }) => {
  const ctx = await c.admin()
  for (let i = 0; i < 21; i++) {
    const u = c.user('page' + i, i % 3)
    c.sql(
      "UPDATE users SET created=DATE_ADD('2025-01-01',INTERVAL ? DAY), reset_requested=? WHERE id=?",
      20 - i,
      Number(i === 1),
      u.id,
    )
  }
  const list = async (params) => (await call(ctx, 'users', 'GET', { q: c.tag + 'page', ...params })).data
  const first = await list({})
  expect(first.total).toBe(21)
  expect(first.items.map((u) => u.email)).toEqual(Array.from({ length: 10 }, (_, i) => c.email('page' + i)))
  expect(JSON.stringify(first).includes('password')).toBe(false)
  expect((await list({ page: 2, per_page: 20 })).items.map((u) => u.email)).toEqual([c.email('page20')])
  expect((await list({ status: 0 })).total).toBe(7)
  expect((await list({ q: 'Thử page', status: 1, reset_requested: 1 })).items.map((u) => u.email)).toEqual([
    c.email('page1'),
  ])
  expect((await list({ q: c.tag + 'missing' })).total).toBe(0)
})
test('#31 · khóa hủy phiên, mở lại cần login mới, chặn lặp và status 0', async ({ crm: c }) => {
  const ctx = await c.admin(),
    user = await c.actor(),
    pending = c.user('pending', 0)
  for (const action of ['lock', 'unlock']) {
    await act(ctx, pending.id, action, [409, 422])
    await act(ctx, c.a.id, action)
    await act(ctx, c.a.id, action, [409, 422])
    await denied(user, 'customers', 'GET', {}, 'session_required')
    expect(c.one('SELECT status FROM users WHERE id=?', c.a.id).status).toBe(action === 'lock' ? 2 : 1)
  }
  await c.actor()
})
test('#31 · không xóa người đã có khách, xóa đúng avatar sau thành công', async ({ crm: c }) => {
  const ctx = await c.admin()
  for (const u of [c.a, c.b]) {
    const file = u.email + '.png'
    writeFileSync(join(process.env.T4_API_DIR, 'web/avatar', file), picture().buffer)
    c.sql('UPDATE users SET avatar=? WHERE id=?', file, u.id)
  }
  c.customer(c.a.id)
  const blocked = await act(ctx, c.a.id, 'delete', [409, 422])
  expect(blocked.message).toBe('User đã có dữ liệu khách hàng, không thể xóa. Hãy khóa tài khoản.')
  await act(ctx, c.b.id, 'delete')
  expect(files()).toContain(c.a.email + '.png')
  expect(files()).not.toContain(c.b.email + '.png')
  expect(c.sql('SELECT id FROM users WHERE id=?', c.b.id)).toHaveLength(0)
})
test('#31 · lỗi gửi giữ cờ và mật khẩu, hai Admin chỉ gửi được một thư', async ({ crm: c }) => {
  const ctx = await c.admin(),
    id = c.a.id
  await act(ctx, id, 'reset', [409, 422])
  await call(await c.client(), 'forgot', 'POST', { email: c.a.email })
  const failed = await act(ctx, id, 'reset', 500, 8002)
  expect(failed.message).toBe('Không gửi được email, vui lòng thử lại.')
  expect(c.one('SELECT reset_requested FROM users WHERE id=?', id).reset_requested).toBe(1)
  expect(await messages(c.a.email)).toHaveLength(0)
  await c.actor()
  const other = await c.admin()
  const results = await Promise.all(
    [ctx, other].map((admin, i) => act(admin, id, 'reset', [200, 409, 422], 8000 + i)),
  )
  expect(results.filter((r) => r.success)).toHaveLength(1)
  const body = await letter(c.a.email, 'Mật khẩu mới của bạn')
  const pass = body.match(/Mật khẩu mới:\s*([^\s<]+)/)?.[1]
  expect(
    Boolean(pass && pass.length === 10 && /[A-Z]/.test(pass) && /[a-z]/.test(pass) && /\d/.test(pass)),
  ).toBe(true)
  expect(body.includes('Hồ sơ') && body.includes('Thử a')).toBe(true)
  expect(JSON.stringify(results).includes(pass)).toBe(false)
  expect(c.one('SELECT reset_requested FROM users WHERE id=?', id).reset_requested).toBe(0)
  await call(await c.client(), 'login', 'POST', { identifier: c.a.email, password }, 401)
  await c.client(c.a.email, pass)
})
test('#31 · khóa khi đang ở No6, mở lại không khôi phục phiên cũ', async ({ crm: c, page }) => {
  c.customer(c.a.id)
  const admin = await c.admin()
  await enter(page, c.a.email)
  await page.getByRole('navigation').getByText('Khách hàng').click()
  const row = page.getByRole('row').filter({ hasText: 'KH00001' })
  await expect(row).toBeVisible()
  await act(admin, c.a.id, 'lock')
  await page.getByRole('button', { name: 'Tìm kiếm' }).click()
  await expect(row).toHaveCount(0)
  await expect(page.getByLabel('Email hoặc Login ID')).toBeVisible()
  await act(admin, c.a.id, 'unlock')
  await page.reload()
  await expect(page.getByLabel('Email hoặc Login ID')).toBeVisible()
})

test('#31 · Vue Admin hủy xác nhận theo email, không đổi trạng thái', async ({ crm: c, page }) => {
  c.sql('UPDATE users SET reset_requested=1 WHERE id=?', c.a.id)
  c.sql('UPDATE users SET status=2 WHERE id=?', c.b.id)
  await enter(page, 'admin001')
  await page.getByText('Quản lý user', { exact: true }).first().click()
  const locked = page.getByRole('row').filter({ hasText: c.b.email })
  await confirmAction(page, locked.getByText(/Mở khóa/), [c.b.email], false)
  expect(c.one('SELECT status FROM users WHERE id=?', c.b.id).status).toBe(2)
  const row = page.getByRole('row').filter({ hasText: c.a.email })
  await expect(row.locator('img, [role=img], svg').first()).toBeVisible()
  for (const label of [/^Khóa$/, /Xóa/, /Reset/]) {
    await confirmAction(page, row.getByText(label), [c.a.email], false)
  }
  expect(c.one('SELECT status,reset_requested FROM users WHERE id=?', c.a.id)).toEqual({
    status: 1,
    reset_requested: 1,
  })
  await confirmAction(page, row.getByText(/Reset/), [c.a.email], true)
  await expect(page.getByText(/Đã gửi mật khẩu mới/)).toBeVisible()
  await expect(row).toBeVisible()
  await expect(row.getByText(/Reset/)).toHaveCount(0)
  expect(await messages(c.a.email)).toHaveLength(1)
})
