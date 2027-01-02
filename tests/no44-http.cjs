const assert = require('node:assert/strict')

module.exports = async function rightsAndValidation(s) {
  const { context, login, logout, a, b, u, v, x, y, z, visit, sql, at, check, http, get, activity,
    snapshots, api, verify, today } = s
  await verify()
  const guest = await context()
  const valid = visit('valid')
  const read = id => activity + '?customer_id=' + id
  const write = (ctx, data, token, status = 200, method = 'POST', base = api) =>
    http(ctx, activity, status, method, data, token, base)
  const token = (await get(a, x)).csrf_token
  const other = (await get(b, z)).csrf_token
  const before = snapshots()
  for (const [id, seed] of [[1, 1], [2, 25]]) {
    const ctx = await context(`user0${id}@example.test`)
    const data = await get(ctx, seed)
    assert.equal(data.code, 'KH00001')
    assert.equal(data.name, sql(`SELECT name FROM customers WHERE id=${seed} AND user_id=${id}`))
    const peer = 26 - seed
    assert.notEqual(data.name, sql(`SELECT name FROM customers WHERE id=${peer}`))
    assert.deepEqual((await http(ctx, read(peer) + '&user_id=' + (3 - id), 404)).errors, {})
    await ctx.close()
  }
  assert.ok(snapshots() === before)
  check('P1', 'KH00001 1/25 đúng tên từng chủ, chéo 404')
  const historyId = async (ctx, id, csrf) => {
    await write(ctx, { ...valid, customer_id: id, user_id: id === z ? u.id : v.id }, csrf)
    const data = await get(ctx, id)
    assert.equal(data.items.length, 1)
    return data.items[0].id
  }
  const iy = await historyId(a, y, token)
  const iz = await historyId(b, z, other)
  assert.equal(sql(`SELECT user_id,customer_id FROM customer_activities WHERE id IN (${iy},${iz}) ORDER BY id`),
    `${u.id}\t${y}\n${v.id}\t${z}`)
  const stable = snapshots()
  const unchanged = () => assert.ok(stable === snapshots(), 'Dữ liệu CRM thay đổi ngoài dự kiến')
  const del = { customer_id: y, id: iy }
  async function denied(id, ctx, reason, csrf) {
    for (const req of [() => http(ctx, read(y), 403), () => write(ctx, valid, csrf, 403),
      () => write(ctx, del, csrf, 403, 'DELETE'), () => http(ctx, activity + '?clock_only=1', 403, 'GET', undefined, csrf)]) {
      assert.deepEqual((await req()).errors, { reason })
    }
    if (reason === 'session_required') await http(ctx, 'session.php', 401)
    unchanged()
    check(id, 'GET/POST/DELETE/clock 403 ' + reason + ', SQL =')
  }
  await denied('P2-guest', guest, 'session_required')
  await login(guest, 'admin001')
  await denied('P3-admin', guest, 'wrong_role')
  await logout(guest)
  await login(guest, u.email)
  const stale = (await get(guest, y)).csrf_token
  await logout(guest)
  await denied('P4-logout', guest, 'session_required', stale)
  await login(guest, u.email)
  assert.ok((await get(guest, y)).csrf_token !== stale)
  // Each verb must be the first request after locking its own live session.
  const locked = await Promise.all(['GET', 'POST', 'DELETE'].map(async () => {
    const c = await context(u.email)
    return [c, (await get(c, y)).csrf_token]
  }))
  try {
    sql(`UPDATE users SET status=2 WHERE id=${u.id}`)
    for (const [index, [c, csrf]] of locked.entries()) {
      const r = await [() => http(c, read(y), 403), () => write(c, valid, csrf, 403),
        () => write(c, del, csrf, 403, 'DELETE')][index]()
      assert.deepEqual(r.errors, { reason: 'session_required' })
      await http(c, 'session.php', 401)
    }
    unchanged()
    check('P5', 'Khóa, 3 phiên độc lập GET/POST/DELETE 403, session 401, SQL =')
  } finally {
    sql(`UPDATE users SET status=1 WHERE id=${u.id}`)
  }
  for (const [label, bad] of [['thiếu', undefined], ['sai', 'invalid'], ['hết phiên', stale]]) {
    const client = bad === stale ? guest : a
    for (const [data, method] of [[valid, 'POST'], [del, 'DELETE']]) {
      assert.deepEqual((await write(client, data, bad, 403, method)).errors, { reason: 'invalid_csrf' })
    }
    assert.deepEqual((await http(client, activity + '?clock_only=1', 403, 'GET', undefined, bad)).errors, { reason: 'invalid_csrf' })
    unchanged()
    check('P6-' + label, 'CSRF POST/DELETE/clock 403 invalid_csrf, SQL =')
  }
  const clock = (await http(a, activity + '?clock_only=1', 200, 'GET', undefined, token)).data
  assert.deepEqual(Object.keys(clock), ['server_time'])
  assert.equal(clock.server_time.slice(0, 10), today)
  check('P7', 'clock_only 200 ' + clock.server_time)
  for (const [ctx, csrf, target, owner, id] of [[a, token, z, v.id, iz], [b, other, y, u.id, iy]]) {
    const missing = await http(ctx, read(2147483647), 404)
    assert.deepEqual(await http(ctx, read(target) + '&user_id=' + owner, 404), missing)
    await http(ctx, `customer-detail.php?id=${target}&user_id=${owner}`, 404)
    const fields = { customer_id: target, user_id: owner }
    assert.deepEqual(await write(ctx, { ...valid, ...fields }, csrf, 404), missing)
    assert.deepEqual(await write(ctx, { ...fields, id }, csrf, 404, 'DELETE'), missing)
    unchanged()
  }
  for (const id of [iy, iz]) {
    const result = await write(a, { customer_id: x, id }, token, 404, 'DELETE')
    assert.deepEqual(result.errors, { reason: 'activity_missing' })
    unchanged()
  }
  check('P8', `Giả chủ bị bỏ qua Y#${iy}/Z#${iz}, chéo hai chiều 404, xóa nhầm trên X 404 activity_missing`)
  for (const bad of ['0', '2.5', '3x', '2147483648']) {
    const result = await http(a, read(bad), 422)
    assert.deepEqual(result.errors, { customer_id: 'ID không hợp lệ.' })
    assert.deepEqual((await write(a, { ...valid, customer_id: bad }, token, 422)).errors, result.errors)
    assert.deepEqual((await write(a, { ...del, id: bad }, token, 422, 'DELETE')).errors, { id: 'ID không hợp lệ.' })
  }
  unchanged()
  check('P9', '4 ID sai × GET/POST/DELETE 422 đúng khóa, SQL =')
  const badTime = 'Thời gian không hợp lệ.'
  const typeError = 'Hãy chọn hình thức.'
  const timeError = 'Hãy nhập thời gian.'
  const empty = 'Hãy nhập nội dung.'
  const after = 'Ngày hẹn phải sau thời gian chăm sóc.'
  const cases = [
    ['activity_type', typeError, null, 0, 6, 1.5, '1', [], true],
    ['activity_at', timeError, ''],
    ['activity_at', badTime, '2025-02-29 00:00:00', '2024-01-01T10:00', '2024-01-01 24:00:00'],
    ['activity_at', 'Thời gian chăm sóc không được ở tương lai.', at(1, '00:00:00')],
    ['content', empty, '', ' \t\n', '\u3000\u0085\uFEFF', []],
    ['content', 'Không nhập quá 1000 ký tự.', '𠮷'.repeat(1001)],
    ['next_contact_at', badTime, '2025-02-29 12:00:00', 'sai'],
    ['next_contact_at', after, at(-4, '08:15:10'), valid.activity_at],
  ]
  for (const [field, message, ...values] of cases) {
    for (const value of values) {
      const result = await write(a, { ...valid, [field]: value }, token, 422)
      assert.deepEqual(result.errors, { [field]: message })
    }
    unchanged()
    check('V-' + field, values.length + ' × 422 ' + message)
  }
  const many = await write(a, { customer_id: x, next_contact_at: 'sai' }, token, 422)
  assert.deepEqual(many.errors, { activity_type: typeError, activity_at: timeError, content: empty, next_contact_at: badTime })
  unchanged()
  check('V-many', '4 lỗi đồng thời, SQL =')
  const now = (await get(a, x)).server_time
  await write(a, { ...valid, activity_at: now, next_contact_at: '' }, token)
  const item = (await get(a, x)).items[0]
  assert.deepEqual([item.activity_at, item.next_contact_at], [now, null])
  await write(a, { customer_id: x, id: item.id }, token, 200, 'DELETE')
  unchanged()
  check('V-now', 'Giờ PHP, hẹn rỗng → NULL, POST/DELETE 200')
  // Two independent PHP processes and sessions. The first UPDATE holds the row while the other waits.
  const second = await context(u.email)
  const token2 = (await get(second, x)).csrf_token
  assert.ok(token2 !== token)
  const pair = [visit('Q1', 1, valid.activity_at, at(-2, '01:00:00')), visit('Q2', 2, valid.activity_at, at(-1, '02:00:00'))]
  sql(`CREATE TRIGGER test44_wait BEFORE UPDATE ON customers FOR EACH ROW SET @wait44=IF(OLD.id=${x},SLEEP(1),0)`)
  try {
    const pending = Promise.all([write(a, pair[0], token),
      write(second, pair[1], token2, 200, 'POST', api.replace(':8000', ':8044'))])
    let concurrent = false
    for (let i = 0; i < 15 && !concurrent; i++) {
      await new Promise(resolve => setTimeout(resolve, 50))
      concurrent = Number(sql("SELECT COUNT(*) FROM information_schema.processlist WHERE db='test44' AND id<>CONNECTION_ID() AND command<>'Sleep'")) >= 2
    }
    await pending
    assert.ok(concurrent, 'Không quan sát được hai kết nối cùng chạy')
  } finally {
    sql('DROP TRIGGER test44_wait')
  }
  const result = await get(a, x)
  assert.deepEqual(result.items.map(r => r.content).sort(), pair.map(r => r.content))
  assert.ok(result.items[0].id > result.items[1].id)
  assert.equal(result.next_contact_at, pair.find(p => p.content === result.items[0].content).next_contact_at)
  assert.equal(sql(`SELECT next_contact_at FROM customers WHERE id=${x} AND user_id=${u.id}`), result.next_contact_at)
  check('T1', '2 POST 200 song song, ID ' + result.items.map(r => r.id) + ', hẹn ' + result.next_contact_at)
  const committed = snapshots()
  sql(`CREATE TRIGGER test44_fail BEFORE UPDATE ON customers FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='no44 test rollback'`)
  try {
    await write(a, visit('failure', 4, at(-1, '12:00:00')), token, 500)
    assert.ok(snapshots() === committed)
    await write(a, { customer_id: x, id: result.items[0].id }, token, 500, 'DELETE')
    assert.ok(snapshots() === committed)
    check('T2', 'Ép lỗi UPDATE, POST/DELETE 500 rollback cả lịch sử và hẹn')
  } finally {
    sql('DROP TRIGGER test44_fail')
  }
  for (const row of result.items) await write(a, { customer_id: x, id: row.id }, token, 200, 'DELETE')
  await write(a, del, token, 200, 'DELETE')
  await write(b, { customer_id: z, id: iz }, other, 200, 'DELETE')
  await verify()
}
