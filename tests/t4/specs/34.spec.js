import { test, expect, call, enter, invalid, privateApi, rejectUpdate, day } from '../helpers/fixtures.js'

const care = (id, n = 1, next = null) => ({
  customer_id: id,
  activity_type: n,
  activity_at: '2025-01-0' + n + ' 10:00:00',
  content: 'Lần ' + n,
  next_contact_at: next,
})
const add = (ctx, data, port = 8000, status = 200) => call(ctx, 'activity', 'POST', data, status, port)
const list = async (ctx, id) => (await call(ctx, 'activity', 'GET', { customer_id: id })).data.items
const remove = (ctx, cid, id, status = 200) =>
  call(ctx, 'activity', 'DELETE', { customer_id: cid, id }, status)
const appointment = (c, id) => c.one('SELECT next_contact_at FROM customers WHERE id=?', id).next_contact_at
const first = '2025-02-01 12:00:00',
  second = '2025-02-02 12:00:00'
privateApi(34, 'activity', 'POST', (c) => care(c.customer(c.a.id)))
privateApi(34, 'activity', 'GET', (c) => ({ customer_id: c.customer(c.a.id) }))
privateApi(34, 'activity', 'DELETE', (c) => {
  const customer_id = c.customer(c.a.id)
  const id = c.sql(
    "INSERT INTO customer_activities(user_id,customer_id,activity_type,activity_at,content) VALUES(?,?,1,NOW(),'Gọi')",
    c.a.id,
    customer_id,
  )
  return { customer_id, id }
})
test('#34 · xóa thất bại khi không cập nhật được hẹn thì khôi phục cả lịch sử', async ({ crm: c }) => {
  const id = c.customer(c.a.id, 'ROLLBACK')
  const ctx = await c.actor()
  await add(ctx, care(id, 1, first))
  const before = await list(ctx, id)
  await rejectUpdate(c, "code <> 'ROLLBACK' OR next_contact_at IS NOT NULL", async () => {
    await remove(ctx, id, before[0].id, 500)
    expect(await list(ctx, id)).toEqual(before)
    expect(appointment(c, id)).toBe(first)
  })
})
test('#34 · đủ 5 loại, thời gian, nội dung và hẹn sau chăm sóc', async ({ crm: c }) => {
  const id = c.customer(c.a.id),
    ctx = await c.actor(),
    form = care(id)
  expect(await list(ctx, id)).toEqual([])
  await invalid(ctx, 'activity', form, [
    ['activity_type', { activity_type: 0 }],
    ['activity_type', { activity_type: 6 }],
    ['content', { content: ' ' }],
    ['content', { content: 'Đ'.repeat(1001) }],
    ['activity_at', { activity_at: '' }],
    ['activity_at', { activity_at: '2025-02-30 12:00:00' }],
    ['activity_at', { activity_at: day(1) + ' 10:00:00' }],
    ['next_contact_at', { next_contact_at: form.activity_at }],
    ['next_contact_at', { next_contact_at: '2024-01-01 10:00:00' }],
    ['next_contact_at', { next_contact_at: 'sai' }],
  ])
  expect(await list(ctx, id)).toEqual([])
  for (let n = 1; n <= 5; n++) await add(ctx, { ...care(id, n), content: 'Đ'.repeat(1000) })
  expect((await list(ctx, id)).map((x) => x.activity_type)).toEqual([5, 4, 3, 2, 1])
})
test('#34 · nhập lùi, xóa lần cũ, lần mới không hẹn, khôi phục lần gần nhất', async ({ crm: c }) => {
  const id = c.customer(c.a.id),
    ctx = await c.actor()
  for (const [n, next] of [
    [2, first],
    [3, second],
    [1, first],
  ])
    await add(ctx, care(id, n, next))
  const rows = await list(ctx, id)
  expect(rows.map((x) => x.content)).toEqual(['Lần 3', 'Lần 2', 'Lần 1'])
  expect(appointment(c, id)).toBe(second)
  await remove(ctx, id, rows[2].id)
  expect(appointment(c, id)).toBe(second)
  await add(ctx, care(id, 4))
  expect(appointment(c, id)).toBeNull()
  for (const next of [second, first, null]) {
    await remove(ctx, id, (await list(ctx, id))[0].id)
    expect(appointment(c, id)).toBe(next)
  }
  expect(await list(ctx, id)).toEqual([])
})
test('#34 · trùng thời gian dùng ID giảm, ghi song song và rollback', async ({ crm: c }) => {
  const id = c.customer(c.a.id, 'ROLLBACK'),
    ctx = await c.actor(),
    other = await c.actor()
  await rejectUpdate(c, "next_contact_at IS NULL OR code <> 'ROLLBACK'", async () => {
    await add(ctx, care(id, 1, first), 8000, 500)
    expect(await list(ctx, id)).toEqual([])
  })
  await Promise.all([add(ctx, care(id, 2, first)), add(other, care(id, 2, second), 8001)])
  const rows = await list(ctx, id)
  expect(rows).toHaveLength(2)
  expect(rows.map((x) => x.next_contact_at).sort()).toEqual([first, second])
  expect((await list(ctx, id)).map((r) => r.id)).toEqual(rows.map((r) => r.id))
  expect(appointment(c, id)).toBe(rows[0].next_contact_at)
  await remove(ctx, id, rows[0].id)
  expect(appointment(c, id)).toBe(rows[1].next_contact_at)
})
test('#34 · từ chối lịch sử sai khách hoặc sai chủ', async ({ crm: c }) => {
  const ctx = await c.actor(),
    a = c.customer(c.a.id),
    b = c.customer(c.b.id)
  await add(ctx, care(a))
  const id = (await list(ctx, a))[0].id
  await remove(ctx, c.customer(c.a.id, 'C'), id, 404)
  await remove(await c.client(c.b.email), a, id, 404)
  await call(ctx, 'activity', 'GET', { customer_id: b }, 404)
  await add(ctx, care(b), 8000, 404)
  expect(await list(ctx, a)).toHaveLength(1)
  expect(await list(await c.client(c.b.email), b)).toHaveLength(0)
})
test('#34 · trang thêm độc lập, báo lỗi tại ô và giữ dữ liệu', async ({ crm: c, page }) => {
  const id = c.customer(c.a.id)
  await enter(page, c.a.email)
  await page.goto('/#activity-new?customer_id=' + id)
  await expect(page.getByLabel('Thời gian')).toHaveValue(new RegExp('^' + day()))
  await expect(page.getByLabel(/Hẹn chăm sóc/)).toHaveValue('')
  await page.getByLabel('Hình thức').selectOption('1')
  const content = page.getByLabel('Nội dung')
  await content.fill('Gọi lại')
  await page.getByLabel('Thời gian').fill(day(1) + 'T10:00')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByText(/không được ở tương lai/)).toBeVisible()
  await expect(content).toHaveValue('Gọi lại')
  await page.getByLabel('Thời gian').fill(day(-1) + 'T10:00')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect.poll(() => c.sql('SELECT id FROM customer_activities WHERE customer_id=?', id).length).toBe(1)
})
