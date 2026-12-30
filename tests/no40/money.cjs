const assert = require('node:assert/strict')
const { setTimeout: delay } = require('node:timers/promises')

module.exports = async function money({ sql, actor, today, ref, check, expect, csrf, http, ctx, api }) {
  const day = sql('SELECT CURRENT_DATE - INTERVAL 1 DAY')
  const zero = [0, 0, 0, 0, 0]
  const a = await actor('A')
  const b = await actor('B')
  for (const u of [a, b]) {
    const { id, page, el, button, response, go } = u
    const label = u === a ? 'A' : 'B'
    const [qty, price, paid] = u === a ? [2, 100000, 50000] : [3, 80000, 40000]
    const value = qty * price
    u.two = [2, 1, value, paid, value - paid]
    u.cid = Number(sql(`INSERT INTO customers(user_id,code,name,email,customer_type,converted_at)
      VALUES (${id},'KH00001','Khách ${label}','sample@example.test',2,NOW()); SELECT LAST_INSERT_ID()`))
    sql(`INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,
      total_amount,payment_status,paid_amount) VALUES
      (${id},${u.cid},'DH000001','${day}','Bút !%_',${qty},${price},${value},2,${paid}),
      (${id},${u.cid},'DH000002','${day}','Hủy',1,90000,90000,4,0)`)
    u.view = async (key, amounts, action, filters = {}) => {
      const data = await response('orders.php', action)
      const { p = 1, size = 10 } = filters
      const r = ref(id, u.cid, filters)
      assert.deepEqual(r.amounts, amounts)
      assert.deepEqual([data.total, data.page, data.per_page], [amounts[0], p, size])
      assert.ok(data.session_marker)
      const { revenue, paid, outstanding } = data.totals
      assert.deepEqual([revenue, paid, outstanding], amounts.slice(2).map(String))
      assert.deepEqual(data.items.map(o => o.id), r.page)
      assert.deepEqual(r.page, r.ids.slice((p - 1) * size, p * size))
      await expect(el('.result-count strong')).toHaveText(String(data.total))
      await expect(el('.order-totals dd')).toHaveText(amounts.slice(2).map(n => n.toLocaleString('vi-VN') + ' đ'))
      await expect(el('tbody tr')).toHaveCount(r.page.length)
      assert.deepEqual(await el('tbody .row-title a').evaluateAll(as => as.map(a => a.hash)),
        r.page.map(n => '#orders/edit?id=' + n))
      if (key) check('M' + label + key, `U${id}/KH00001#${u.cid} SQL=HTTP=Vue ${amounts.join('/')} p${p}/${size} [${r.page}]`)
      return r
    }
    u.open = () => go('orders')
    const r = await u.view('2', u.two, u.open)
    assert.deepEqual(r.kh.slice(-4).map(Number), u.two.slice(1))
    await expect(el('tbody .row-title a')).toHaveText(['DH000002', 'DH000001'])
    await u.shot(label + '-two')
    await el(`tbody a[href="#customer?id=${u.cid}"]`).first().click()
    await expect(el('.detail-totals dd')).toHaveText(['1', ...u.two.slice(2).map(n => n.toLocaleString('vi-VN') + ' đ'),
      'Chưa chăm sóc', '—'])
    await expect(el('#customer-orders-title').locator('..').locator('tbody .row-title a')).toHaveText(['DH000002', 'DH000001'])
    await el('.customer-detail .back-link').click()
    await expect(el('[data-label="Số đơn"]')).toHaveText('1')
    await expect(el('[data-label="Doanh thu"]')).toHaveText(value.toLocaleString('vi-VN') + ' đ')
    check('M' + label + '69', 'No11 → No9 (2 rows) → No6 valid 1 revenue ' + value)
    await u.view('', u.two, u.open)
    const search = () => button('Tìm kiếm').click()
    await page.getByRole('checkbox', { name: 'Đã hủy', exact: true }).check()
    await u.view('4', [1, 0, 0, 0, 0], search, { states: '4' })
    await page.getByPlaceholder('Tên sản phẩm').fill('không khớp')
    await u.view('0', zero, search, { product: 'không khớp', states: '4' })
    await button('Bỏ lọc').click()
    await expect(el('tbody tr')).toHaveCount(2)
    const marker = (await http(u.c, 'orders.php')).data.session_marker
    const err = await http(u.c, 'orders.php', 409, 'DELETE', { id: r.ids[0], session_marker: 'stale' }, await csrf(u.c))
    assert.equal(err.errors.reason, 'session_changed')
    assert.ok(marker && marker !== 'stale')
    assert.deepEqual(ref(id, u.cid).ids, r.ids)
    check('M' + label + '409', 'Valid CSRF, stale marker → 409 session_changed, SQL unchanged')
  }
  for (const u of [a, b]) {
    const label = u === a ? 'A' : 'B'
    const { id, cid, view, el, button, page, two } = u
    const unit = u === a ? 100000 : 80000
    const more = 21 * unit
    const all = [23, 22, two[2] + more, two[3], two[4] + more]
    sql(`INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,
      total_amount,payment_status,paid_amount) VALUES ` + Array.from({ length: 21 }, (_, i) =>
      `(${id},${cid},'DH${String(3 + i).padStart(6, '0')}','${day}','Bút',1,${unit},${unit},1,0)`).join(','))
    const size = page.getByLabel('Dòng mỗi trang')
    for (const n of [10, 20]) {
      const ids = []
      for (let p = 1; p <= Math.ceil(23 / n); p++) {
        const action = p > 1 ? () => button('Sau').click() : n === 10 ? () => page.reload() : () => size.selectOption('20')
        const r = await view('P' + n + '-' + p, all, action, { p, size: n })
        ids.push(...r.page)
        assert.deepEqual(r.kh.slice(-4).map(Number), all.slice(1))
        if (ids.length === 23) assert.deepEqual(ids, r.ids)
      }
      assert.equal(new Set(ids).size, 23)
    }
    await u.shot(label + '-last')
    const filter = () => button('Tìm kiếm').click()
    await page.getByRole('checkbox', { name: 'Chưa thanh toán', exact: true }).check()
    await view('S1', [21, 21, more, 0, more], filter, { size: 20, states: '1' })
    await page.getByRole('checkbox', { name: 'Thanh toán một phần', exact: true }).check()
    await view('S12', [22, ...all.slice(1)], filter, { size: 20, states: '1,2' })
    await page.getByPlaceholder('Mã hoặc tên khách hàng').fill('KH00001')
    await page.getByPlaceholder('Tên sản phẩm').fill('!%_')
    for (const id of ['order_date_from', 'order_date_to']) await el('#' + id).fill(day.split('-').reverse().join('-'))
    await view('AND', [1, ...two.slice(1)], filter, { size: 20, states: '1,2', customer: 'KH00001', product: '!%_', day })
    // Reset the No11 filters before comparing with lifetime totals on No9 and No6.
    const full = await view('', all, () => button('Bỏ lọc').click(), { size: 20 })
    const detail = await u.response('customer-detail.php',
      () => el('tbody a[href^="#customer?"]').first().click())
    assert.equal(detail.customer.id, cid)
    assert.deepEqual(detail.orders.map(o => o.id), full.ids)
    assert.deepEqual(detail.totals, {
      order_count: 22, revenue: String(all[2]), paid: String(all[3]), outstanding: String(all[4]),
    })
    await expect(el('.detail-totals dd')).toHaveText(['22', ...all.slice(2).map(n => n.toLocaleString('vi-VN') + ' đ'),
      'Chưa chăm sóc', '—'])
    await expect(el('[aria-labelledby="customer-orders-title"] tbody tr')).toHaveCount(23)
    await expect(el('[aria-labelledby="customer-orders-title"] tbody .row-note'))
      .toHaveText(detail.orders.map(o => o.order_date.split('-').reverse().join('-')))
    const list = await u.response('customers.php', () => el('.customer-detail .back-link').click())
    assert.deepEqual(list.items.map(k => [k.id, k.order_count, Number(k.revenue)]), [[cid, 22, all[2]]])
    await expect(el('[data-label="Số đơn"]')).toHaveText('22')
    await expect(el('[data-label="Doanh thu"]')).toHaveText(all[2].toLocaleString('vi-VN') + ' đ')
    check('M' + label + 'Full', 'No11 → No9 → No6, SQL/HTTP/Vue ' + all.join('/'))
    if (u === a) await b.view('Same', b.two, () => b.page.reload())
  }
  await editCustomer(b, { sql, http, check, expect })

  // Two independently confirmed drafts for the same order, saved in a known order.
  const oid = ref(a.id, a.cid).ids.at(-1)
  const identity = () => sql('SELECT id,user_id,order_code,created,customer_id FROM orders WHERE id=' + oid)
  const original = identity()
  const tabs = [a.page, await a.c.newPage()]
  for (const [i, tab] of tabs.entries()) {
    await tab.goto(a.page.url().split('#')[0] + '#orders/edit?id=' + oid)
    await expect(tab.locator('#paid_amount')).toHaveValue('50000')
    await tab.locator('#paid_amount').fill(String(60000 + i * 10000))
    await tab.getByRole('button', { name: 'Xác nhận', exact: true }).click()
    await expect(tab.getByRole('button', { name: 'Cập nhật', exact: true })).toBeVisible()
  }
  assert.deepEqual(ref(a.id, a.cid).amounts, [23, 22, 2300000, 50000, 2250000])
  async function save(tab, status) {
    const saved = tab.waitForResponse(r => r.url().includes('order-edit.php?') && r.request().method() === 'POST')
    await tab.getByRole('button', { name: 'Cập nhật', exact: true }).click()
    const response = await saved
    assert.equal(response.status(), status)
    if (status === 409) {
      assert.equal((await response.json()).errors.reason, 'order_changed')
      await expect(tab.getByRole('alert')).toContainText('Đơn hàng đã thay đổi')
      await expect(tab.getByRole('button', { name: 'Cập nhật', exact: true })).toHaveCount(0)
      await expect(tab.locator('#paid_amount')).toContainText('70.000')
    } else {
      await expect(tab.getByText('Bạn đã cập nhật thành công đơn hàng.', { exact: false })).toBeVisible()
    }
    assert.equal(identity(), original)
    assert.deepEqual(ref(b.id, b.cid).amounts, [23, 22, 1920000, 40000, 1880000])
  }
  await save(tabs[0], 200)
  const savedRow = () => sql('SELECT * FROM orders WHERE id=' + oid)
  const first = savedRow()
  await save(tabs[1], 409)
  assert.equal(savedRow(), first)
  assert.deepEqual(ref(a.id, a.cid).amounts, [23, 22, 2300000, 60000, 2240000])
  const second = tabs[1]
  if (process.env.NO40_SHOTS) {
    await second.locator('main').screenshot({ path: process.env.NO40_SHOTS + '/order-conflict.png' })
  }
  const reload = second.getByRole('button', { name: 'Tải bản mới nhất' })
  await second.route('**/order-edit.php?*', route => route.abort(), { times: 1 })
  await reload.click()
  await expect(second.getByRole('alert')).toContainText('Vui lòng thử lại')
  await expect(second.locator('output#paid_amount')).toContainText('70.000')
  assert.equal(savedRow(), first)
  await reload.click()
  await expect(second.locator('input#paid_amount')).toHaveValue('60000')
  await second.locator('#paid_amount').fill('70000')
  await second.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await save(second, 200)
  assert.equal(sql('SELECT paid_amount FROM orders WHERE id=' + oid), '70000')
  for (const tab of tabs) {
    await tab.reload()
    await expect(tab.locator('#paid_amount')).toHaveValue('70000')
  }
  check('Edit-tabs', 'No13 #' + oid + ' 200 then 409 order_changed, SQL=60000, offline draft=70000, retry reload 60000, confirm again 200, both F5=70000, B unchanged')

  // Two separate PHP sessions must contend on the database, not a PHP session lock.
  const twin = await ctx(a.email)
  const path = 'order-edit.php?id=' + oid
  async function prepare(client, base, note) {
    const { order, form_id, csrf_token } = (await http(client, path, 200, 'GET', undefined, undefined, base)).data
    assert.equal(Number(order.paid_amount), 70000)
    const fields = { ...order, form_id, note }
    await http(client, path, 200, 'POST', { ...fields, action: 'validate' }, csrf_token, base)
    return () => client.request.post(base + path, {
      data: { ...fields, action: 'update' }, headers: { 'X-CSRF-Token': csrf_token },
    })
  }
  const writers = [
    await prepare(a.c, api, 'Draft A'),
    await prepare(twin, api.replace('18351', '18352'), 'Draft B'),
  ]
  sql('CREATE TRIGGER slow_edit40 BEFORE UPDATE ON orders FOR EACH ROW DO SLEEP(1.5)')
  try {
    const pending = Promise.all(writers.map(send => send()))
    await delay(400)
    const locks = sql('SELECT INFO FROM information_schema.PROCESSLIST WHERE DB=DATABASE() AND ID<>CONNECTION_ID()')
    const replies = await pending
    assert.match(locks, /sleep/i)
    assert.match(locks, /FOR UPDATE/i)
    assert.deepEqual(replies.map(r => r.status()).sort(), [200, 409])
    const winner = replies.findIndex(r => r.status() === 200)
    assert.equal((await replies[1 - winner].json()).errors.reason, 'order_changed')
    assert.equal(sql('SELECT note FROM orders WHERE id=' + oid), ['Draft A', 'Draft B'][winner])
    assert.equal(identity(), original)
    assert.deepEqual(ref(a.id, a.cid).amounts, [23, 22, 2300000, 70000, 2230000])
    check('Edit-parallel', 'No13 two sessions / PHP workers, note only, SLEEP + FOR UPDATE, 200 + 409 order_changed, SQL winner only, paid=70000')
  } finally {
    sql('DROP TRIGGER slow_edit40')
    await twin.close()
  }
  // Isolate the timestamp check from the version counter and business fields.
  const stampForm = (await http(a.c, path)).data
  assert.ok(!Object.hasOwn(stampForm.order, 'updated'))
  assert.ok(!Object.hasOwn(stampForm.order, 'edit_version'))
  sql('UPDATE orders SET updated=updated - INTERVAL 1 SECOND WHERE id=' + oid)
  const shifted = savedRow()
  const stale = await http(a.c, path, 409, 'POST', {
    ...stampForm.order, form_id: stampForm.form_id, action: 'validate',
  }, stampForm.csrf_token)
  assert.equal(stale.errors.reason, 'order_changed')
  assert.equal(savedRow(), shifted)
  check('Edit-time', 'updated alone changed, validate 409, SQL unchanged, metadata absent from GET')

  // Hold drafts at both steps across the same A → B → A edit.
  const confirmed = tabs[0]
  await confirmed.reload()
  await confirmed.locator('textarea#note').fill('Nháp đã xác nhận')
  await confirmed.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(confirmed.locator('output#note')).toHaveText('Nháp đã xác nhận')
  const before = (await http(a.c, path)).data
  const initial = before.order.note
  const postOld = (action, status) => http(a.c, path, status, 'POST',
    { ...before.order, form_id: before.form_id, action, note: 'Stale' }, before.csrf_token)
  await postOld('validate', 200)
  await second.reload()
  await expect(second.locator('textarea#note')).toHaveValue(initial)
  await second.locator('#note').fill('Nháp cần giữ')
  const timestamp = () => sql('SELECT updated FROM orders WHERE id=' + oid)
  const originalTime = timestamp()
  const revision = () => Number(sql('SELECT edit_version FROM orders WHERE id=' + oid))
  const startVersion = revision()
  for (const note of ['Temporary', initial]) {
    const write = await prepare(a.c, api, note)
    const receipt = await write()
    assert.equal(receipt.status(), 200)
    const committed = savedRow()
    const replay = await write()
    assert.equal(replay.status(), 200)
    assert.deepEqual(await replay.json(), await receipt.json())
    assert.equal(savedRow(), committed)
    // Simulate two commits within one DATETIME second without relying on machine speed.
    sql("UPDATE orders SET updated='" + originalTime + "' WHERE id=" + oid)
  }
  assert.equal(timestamp(), originalTime)
  assert.equal(revision(), startVersion + 2)
  const restored = savedRow()
  assert.equal((await postOld('update', 409)).errors.reason, 'order_changed')
  assert.equal(savedRow(), restored)
  check('Edit-ABA', 'A → B → A, identical updated, version +2 including two receipt replays, stale update 409, row unchanged')

  const validate = second.waitForResponse(r => r.url().includes(path) && r.request().method() === 'POST')
  await second.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  const verified = await validate
  assert.equal(verified.status(), 409)
  assert.equal((await verified.json()).errors.reason, 'order_changed')
  await expect(second.getByRole('alert')).toContainText('Đơn hàng đã thay đổi')
  await expect(second.locator('output#note')).toHaveText('Nháp cần giữ')
  await expect(second.getByRole('button', { name: 'Cập nhật', exact: true })).toHaveCount(0)
  assert.equal(savedRow(), restored)
  if (process.env.NO40_SHOTS) await second.locator('main').screenshot({ path: process.env.NO40_SHOTS + '/preview-conflict.png' })
  check('Edit-preview', 'stale validate 409, draft visible, no save, row unchanged')

  await save(confirmed, 409)
  assert.equal(savedRow(), restored)
  const { session_marker } = (await http(a.c, 'orders.php')).data
  await http(a.c, 'orders.php', 200, 'DELETE', { id: Number(oid), session_marker }, await csrf(a.c))
  assert.equal(savedRow(), '')
  for (const [tab, note, key, image] of [
    [second, 'Nháp cần giữ', 'Edit-missing', 'deleted-conflict'],
    [confirmed, 'Nháp đã xác nhận', 'Edit-missing-confirmed', 'deleted-confirmed'],
  ]) {
    const missing = tab.waitForResponse(r => r.url().includes(path) && r.request().method() === 'GET')
    await tab.getByRole('button', { name: 'Tải bản mới nhất' }).click()
    assert.equal((await missing).status(), 404)
    await expect(tab.getByRole('alert')).toContainText('Đơn hàng không còn khả dụng')
    await expect(tab.locator('output#note')).toHaveText(note)
    await expect(tab.locator('output#paid_amount')).toHaveText('70.000')
    await expect(tab.locator('form button, form input, form select, form textarea')).toHaveCount(0)
    if (process.env.NO40_SHOTS) await tab.locator('main').screenshot({ path: process.env.NO40_SHOTS + '/' + image + '.png' })
    await tab.getByRole('link', { name: 'Về danh sách đơn hàng', exact: true }).click()
    await expect(tab).toHaveURL(/#orders$/)
    assert.equal(savedRow(), '')
    check(key, 'No11 DELETE 200, reload after 409 → 404, note and 70000 readable, explicit return to No11')
  }
}

// No8 intentionally changes type on a separate customer after all KT-07 readings.
async function editCustomer({ id, cid, go, el, c, button, response }, { sql, http, check, expect }) {
  const path = 'customer_activity.php'
  const token = (await http(c, path + '?customer_id=' + cid)).data.csrf_token
  const due = sql("SELECT CURRENT_DATE + INTERVAL 1 DAY")
  await http(c, path, 200, 'POST', {
    customer_id: cid, activity_type: 3, activity_at: '2026-01-01 10:00:00',
    next_contact_at: due + ' 10:00:00', content: 'No8',
  }, token)
  const snapshot = () => sql(`SELECT user_id,code,email,created,next_contact_at FROM customers WHERE id=${cid};
    SELECT * FROM orders WHERE user_id=${id} ORDER BY id;
    SELECT * FROM customer_activities WHERE customer_id=${cid}`)
  const before = snapshot()
  const state = () => sql('SELECT customer_type,converted_at FROM customers WHERE id=' + cid)
  let stamp
  for (const [k, type] of [[1, 1], [2, 2], [3, 2]]) {
    await go('customer?id=' + cid)
    await expect(el('.detail-totals dd').last()).toHaveText(due + ' 10:00:00')
    await el('.detail-actions a[href^="#customers/edit"]').click()
    await expect(el('#customer-email')).toHaveValue('sample@example.test')
    await el('#customer-name').fill('Khách No8 ' + k)
    await el(`input[name=customer_type][value="${type}"]`).check()
    const old = state()
    await response('customer-edit.php', () => button('Xác nhận').click(), 200, 'POST')
    assert.equal(state(), old)
    await response('customer-edit.php', () => button('Cập nhật').click(), 200, 'PUT')
    assert.equal(sql('SELECT name FROM customers WHERE id=' + cid), 'Khách No8 ' + k)
    assert.ok(before === snapshot())
    if (k === 1) assert.equal(state(), '1\tNULL')
    if (k === 2) {
      stamp = state()
      assert.match(stamp, /^2\t\d{4}-/)
    }
    if (k === 3) assert.equal(state(), stamp)
    check('B8-' + k, 'No9 → No8 POST/PUT 200, owner/created/appointment/23 orders/history stable ' + state())
  }
}
