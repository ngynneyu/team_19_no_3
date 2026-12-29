// Run through NO37=1 node tests/no35.cjs, inside its verified disposable instance.
const assert = require('node:assert/strict')
module.exports = async function testEdit({
  browser,
  web,
  api,
  sql,
  http,
  login,
  user,
  password,
  pass,
  today,
  extra,
  htmlFailure,
}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 1000 } })
  await login(ctx, user(1))
  const page = await ctx.newPage()
  if (process.env.NO37_SHOTS) {
    // Headed Chromium on Windows can crop the scrollbar width from full-page PNGs.
    const session = await ctx.newCDPSession(page)
    await session.send('Emulation.setScrollbarsHidden', { hidden: true })
  }
  page.setDefaultTimeout(6000)
  const el = (key) => page.locator('#' + key)
  const fill = (key, v) => el(key).fill(String(v))
  const button = (name) => page.getByRole('button', { name, exact: true }).click()
  const see = (text) => page.getByText(text).first().waitFor()
  const go = (hash) => page.goto(web + '#' + hash)
  const shot = async (name) => {
    if (!process.env.NO37_SHOTS) return
    // Keep the sticky header above the form in full-page captures after scrolling.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    const png = await page.screenshot({
      path: process.env.NO37_SHOTS + '/' + name + '.png',
      fullPage: true,
      scale: 'css',
    })
    // Check the actual PNG width (IHDR), not just the DOM viewport.
    assert.equal(png.readUInt32BE(16), page.viewportSize().width, name + ' cropped')
  }
  await go('customers/new')
  await fill('customer-name', 'An Minh No37')
  await fill('customer-email', 'no37@example.test')
  await button('Xác nhận')
  await button('Đăng ký')
  await see('thành công khách hàng')
  const lead = Number(sql("SELECT id FROM customers WHERE user_id=1 AND name='An Minh No37'"))
  const state = (customer) =>
    sql('SELECT customer_type,converted_at FROM customers WHERE user_id=1 AND id=' + customer)
  assert.equal(state(lead), '1\tNULL')
  await go('orders/new?customer_id=' + lead)
  const limitHint = 'Thành tiền tối đa 999.999.999.999 đồng.'
  await see(limitHint)
  await fill('product_name', '  Gói bảo trì  ')
  await fill('quantity', 2)
  await fill('unit_price', 100000)
  await fill('note', '\n  Đợi xác nhận  \n')
  await el('payment_status').selectOption('4')
  await button('Xác nhận')
  await see('Sửa lại')
  assert.equal(await el('product_name').textContent(), 'Gói bảo trì')
  assert.equal(await el('note').textContent(), 'Đợi xác nhận')
  await button('Đăng ký')
  await see('đăng ký thành công đơn hàng')
  const identity = () =>
    sql('SELECT id,order_code,user_id,created FROM orders WHERE user_id=1 AND customer_id=' + lead)
  const original = identity()
  const [id, code] = original.split('\t')
  assert.match(code, /^DH\d{6}$/)
  const route = 'orders/edit?id=' + id
  const endpoint = api + 'order-edit.php?id='
  const url = endpoint + id
  const row = () =>
    sql(
      'SELECT customer_id,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount,note FROM orders WHERE user_id=1 AND id=' +
        id,
    )
  const audit = () =>
    sql(`SELECT o.id, o.order_code, o.user_id, o.created, o.customer_id, o.order_date,
    o.quantity, o.unit_price, o.total_amount, o.payment_status, o.paid_amount, c.customer_type, c.converted_at
    FROM orders o JOIN customers c ON c.id=o.customer_id AND c.user_id=o.user_id
    WHERE o.user_id=1 AND o.id=${id}`).split('\t')
  const initial = audit()
  const before = row()
  assert.equal(before, [lead, today, 'Gói bảo trì', 2, 100000, 200000, 4, 0, 'Đợi xác nhận'].join('\t'))
  assert.equal(state(lead), '1\tNULL')
  pass('A No7 → No12 SQL before ' + original + ' ' + before + ' Lead ' + state(lead))
  async function list() {
    await go('orders')
    await page.locator('input[type=search]').first().fill('An Minh No37')
    await button('Tìm kiếm')
    await page.locator('tbody tr:only-child').waitFor()
    return page.getByRole('link', { name: code })
  }
  const link = await list()
  await link.waitFor()
  await shot('00-list-before')
  await link.click()
  await page.waitForURL('**/#' + route)
  for (const [key, v] of Object.entries({
    customer_id: lead,
    order_date: today.split('-').reverse().join('-'),
    product_name: 'Gói bảo trì',
    quantity: 2,
    unit_price: 100000,
    payment_status: 4,
    note: 'Đợi xác nhận',
  }))
    assert.equal(await el(key).inputValue(), String(v))
  await see(limitHint)
  await shot('01-form')
  pass('A No11 → ' + route + ' DB defaults')
  await el('payment_status').selectOption('2')
  await fill('paid_amount', 50000)
  await fill('quantity', 1)
  await fill('unit_price', 50000)
  await button('Xác nhận')
  await see('Số tiền đã thanh toán phải lớn hơn 0 và nhỏ hơn thành tiền.')
  assert.equal(await el('paid_amount').inputValue(), '50000')
  await shot('02-partial')
  await el('payment_status').selectOption('3')
  assert.equal(await el('paid_amount').count(), 0)
  await el('payment_status').selectOption('2')
  assert.equal(await el('paid_amount').inputValue(), '')
  await el('payment_status').selectOption('3')
  await fill('quantity', 1000)
  await fill('unit_price', 1000000000)
  await button('Xác nhận')
  await see('Thành tiền vượt quá giới hạn cho phép.')
  await shot('03-limit')
  pass('B partial = total, clear hidden amount, upper limit')
  const date = sql('SELECT CURRENT_DATE - INTERVAL 1 DAY')
  const displayedDate = date.split('-').reverse().join('-')
  await fill('order_date', '29-02-2025')
  await button('Xác nhận')
  await see('Ngày đặt không hợp lệ. Nhập theo dd-mm-yyyy.')
  await fill('order_date', displayedDate)
  await fill('product_name', '  Bảo trì mở rộng  ')
  await fill('quantity', 3)
  await fill('unit_price', 120000)
  await fill('note', '  Đã nghiệm thu  ')
  await button('Xác nhận')
  await button('Sửa lại')
  assert.equal(await el('note').inputValue(), '  Đã nghiệm thu  ')
  await button('Xác nhận')
  await page.getByRole('button', { name: 'Cập nhật' }).waitFor()
  assert.equal(await page.locator('fieldset input,fieldset textarea,fieldset select').count(), 0)
  assert.equal(await el('paid_amount').innerText(), '360.000')
  assert.equal(await el('order_date').innerText(), displayedDate)
  assert.equal(row(), before)
  assert.equal(await el('product_name').textContent(), 'Bảo trì mở rộng')
  assert.equal(await el('note').textContent(), 'Đã nghiệm thu')
  await shot('04-preview')
  pass('A read-only preview, back, SQL unchanged')
  await page.route(
    url,
    async (r) => {
      const result = await r.fetch()
      assert.equal(result.status(), 200)
      await r.abort()
    },
    { times: 1 },
  )
  await page.locator('fieldset button[type=submit]').evaluate((b) => {
    b.click()
    b.click()
  })
  await see('Không thể hoàn tất yêu cầu.')
  const stamp = state(lead)
  assert.match(stamp, /^2\t\d{4}-/)
  await page.route(
    url,
    (r) => r.continue({ headers: { ...r.request().headers(), 'x-csrf-token': 'stale' } }),
    { times: 1 },
  )
  await button('Cập nhật')
  await see('Đã giữ bản nháp.')
  await button('Cập nhật')
  await see('Bạn đã cập nhật thành công đơn hàng.')
  assert.equal(identity(), original)
  assert.equal(
    row(),
    [lead, date, 'Bảo trì mở rộng', 3, 120000, 360000, 3, 360000, 'Đã nghiệm thu'].join('\t'),
  )
  assert.equal(state(lead), stamp)
  await shot('05-success')
  if (process.env.NO37_SHOTS) {
    const after = audit()
    const fields =
      'id order_code user_id created customer_id order_date quantity unit_price total_amount payment_status paid_amount customer_type converted_at'.split(
        ' ',
      )
    const lines = [
      'SQL | orders JOIN customers | user_id = 1 AND orders.id = ' + id,
      '',
      'Column'.padEnd(22) + 'Before'.padEnd(24) + 'After',
      ...fields.map((key, i) => key.padEnd(22) + initial[i].padEnd(24) + after[i]),
    ]
    const file = require('node:path').resolve(process.env.NO37_SHOTS, 'sql.txt')
    require('node:fs').writeFileSync(file, lines.join('\n') + '\n')
    const report = await ctx.newPage()
    await report.setViewportSize({ width: 800, height: 390 })
    await report.goto(require('node:url').pathToFileURL(file).href)
    await report.screenshot({ path: process.env.NO37_SHOTS + '/08-sql.png', fullPage: true })
    await report.close()
  }
  pass('A/C retry after invalid_csrf HTTP 200 SQL after ' + identity() + ' ' + row() + ' Customer ' + stamp)
  await page.getByText('Trở về trang chủ').click()
  await page.waitForURL('**/#home')
  await (await list()).waitFor()
  await see('Bảo trì mở rộng')
  await shot('06-list')
  pass('A Home and No11 same code ' + code)
  const open = async () => (await http(ctx, url)).data
  const initialForm = await open()
  assert.deepEqual(
    initialForm.customers.map((c) => c.id),
    sql('SELECT id FROM customers WHERE user_id=1 ORDER BY name,id').split('\n').map(Number),
  )
  const base = {
    customer_id: lead,
    order_date: today,
    product_name: '<b>No37</b>',
    quantity: 2,
    unit_price: 100000,
    payment_status: 2,
    paid_amount: 50000,
    user_id: 2,
    order_code: 'DH999999',
    total_amount: 7,
  }
  const post = (f, action, patch = {}, status = 200, target = url) =>
    http(ctx, target, { ...base, ...patch, action, form_id: f.form_id }, f.csrf_token, status)
  const save = async (patch) => {
    const f = await open()
    await post(f, 'validate', patch)
    await post(f, 'update', patch)
    return f
  }
  const first = await save({ note: ' \t\n ' })
  assert.equal(identity(), original)
  assert.equal(row(), [lead, today, base.product_name, 2, 100000, 200000, 2, 50000, 'NULL'].join('\t'))
  pass('B sorted choices, fake owner/code/total ignored SQL ' + row())
  const form = await open()
  const baseline = row()
  for (const [key, values] of Object.entries({
    customer_id: ['', 25],
    order_date: ['', '2026-02-29', '2026-2-01', sql('SELECT CURRENT_DATE + INTERVAL 1 DAY')],
    product_name: ['', '   ', 'ế'.repeat(201)],
    note: ['ộ'.repeat(1001)],
    quantity: ['', 0, 100001, 1.5],
    unit_price: ['', -1, 1000000001, 1.5],
    payment_status: ['', 0, 5],
    paid_amount: ['', 1.5],
  })) {
    for (const v of values) {
      for (const action of ['validate', 'update']) {
        const res = await post(form, action, { [key]: v }, 422)
        assert.ok(res.errors[key])
      }
    }
    pass('B validate/update 422 ' + key + ' x' + values.length)
  }
  for (const patch of [
    { paid_amount: 0 },
    { paid_amount: 200000 },
    { paid_amount: 200001 },
    { unit_price: 0 },
    { quantity: 1, unit_price: 50000 },
    { quantity: 1000, unit_price: 1000000000 },
  ]) {
    const res = await post(form, 'update', patch, 422)
    assert.equal(
      res.errors.form,
      patch.quantity === 1000
        ? 'Thành tiền vượt quá giới hạn cho phép.'
        : 'Số tiền đã thanh toán phải lớn hơn 0 và nhỏ hơn thành tiền.',
    )
  }
  assert.deepEqual((await post(form, 'validate', { product_name: '', paid_amount: 0 }, 422)).errors, {
    product_name: 'Hãy nhập tên sản phẩm.',
  })
  await post(form, 'validate')
  await post(form, 'update', { quantity: 3 }, 409)
  assert.equal(row(), baseline)
  pass('B invalid partial, zero, overflow, field priority, changed confirmation 409 SQL unchanged')
  const next = await extra('NEXT37')
  const change = { customer_id: next }
  const confirmed = await open()
  await post(confirmed, 'validate', change)
  for (const [quantity, unit_price, total] of [
    [100000, 0, 0],
    [1, 1000000000, 1000000000],
    [1001, 999000999, 999999999999],
    [1, 50000, 50000],
  ]) {
    await save({
      quantity,
      unit_price,
      payment_status: 3,
      product_name: 'ế'.repeat(200),
      note: 'ộ'.repeat(1000),
    })
    assert.deepEqual(row().split('\t').slice(5, 8), [String(total), '3', String(total)])
    pass('B paid in full SQL ' + total)
  }
  for (const payment_status of [4, 1]) {
    await save({ payment_status })
    await post(first, 'update')
    assert.deepEqual(row().split('\t').slice(6, 8), [String(payment_status), '0'])
    assert.equal(state(lead), stamp)
    pass('C status ' + payment_status + ' paid 0, replay did not overwrite, stamp ' + stamp)
  }
  const old = row()
  sql(
    "DELIMITER $\nCREATE TRIGGER fail37 BEFORE UPDATE ON customers FOR EACH ROW IF OLD.code='NEXT37' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test37'; END IF$\nDELIMITER ;",
  )
  // Check the same conflict both before preview and after a successful preview.
  const conflict = await post(form, 'validate', change, 409)
  assert.equal(conflict.errors.reason, 'order_changed')
  assert.equal((await post(confirmed, 'update', change, 409)).errors.reason, 'order_changed')
  assert.equal(row(), old)
  assert.equal(state(next), '1\tNULL')
  const fresh = await open()
  await post(fresh, 'validate', change)
  const failure = await post(fresh, 'update', change, 500)
  assert.ok(!JSON.stringify(failure).includes('test37'))
  assert.equal(row(), old)
  assert.equal(state(next), '1\tNULL')
  pass('C stale edit 409, fresh forced conversion error 500 SQL unchanged ' + old + ' target ' + state(next))
  sql('DROP TRIGGER fail37')
  await post(fresh, 'update', change)
  assert.match(state(next), /^2\t\d/)
  assert.equal(state(lead), stamp)
  assert.equal(row().split('\t')[0], String(next))
  pass('C target ' + next + ' converted ' + state(next) + ' old ' + stamp)
  const gone = await extra('GONE37')
  const stale = await open()
  await post(stale, 'validate', { customer_id: gone })
  sql('DELETE FROM customers WHERE user_id=1 AND id=' + gone)
  assert.ok((await post(stale, 'update', { customer_id: gone }, 422)).errors.customer_id)
  pass('C deleted customer 422')
  const other = await browser.newContext()
  await login(other, user(2))
  const foreign = sql("SELECT id FROM orders WHERE user_id=2 AND order_code='DH000049'")
  const twin = sql("SELECT id FROM orders WHERE user_id=1 AND order_code='DH000049'")
  const both = () => sql("SELECT * FROM orders WHERE order_code='DH000049' ORDER BY user_id")
  const snapshot = both()
  assert.equal(snapshot.split('\n').length, 2)
  const b = (await http(other, endpoint + foreign)).data
  assert.equal(b.order.order_code, 'DH000049')
  assert.equal(b.customers.find((c) => c.id === 25).code, form.customers.find((c) => c.id === 1).code)
  for (const action of ['validate', 'update']) {
    await http(
      other,
      endpoint + twin + '&user_id=1',
      { ...base, action, form_id: b.form_id },
      b.csrf_token,
      404,
    )
    await post(stale, action, {}, 404, endpoint + foreign)
    await post(stale, action, {}, 409, endpoint + twin)
  }
  assert.deepEqual(
    await http(ctx, endpoint + foreign, null, null, 404),
    await http(ctx, endpoint + '2147483647', null, null, 404),
  )
  assert.equal(both(), snapshot)
  pass('D same KH and DH000049 scoped GET/POST 404, wrong form 409 SQL unchanged')
  assert.equal((await http(ctx, url, base, 'invalid', 403)).errors.reason, 'invalid_csrf')
  pass('D invalid_csrf 403')
  const ownB = { ...base, customer_id: 25, form_id: b.form_id, user_id: 1, product_name: 'User B No37' }
  for (const action of ['validate', 'update'])
    await http(other, endpoint + foreign, { ...ownB, action }, b.csrf_token)
  assert.equal(both().split('\n')[0], snapshot.split('\n')[0])
  assert.equal(sql('SELECT product_name FROM orders WHERE user_id=2 AND id=' + foreign), 'User B No37')
  pass('D user B updates own DH000049, A unchanged')
  const guest = await browser.newContext()
  async function deny(context, reason, label) {
    for (const body of [null, { action: 'update' }])
      assert.equal((await http(context, url, body, null, 403)).errors.reason, reason)
    pass('D ' + label + ' GET/POST 403 ' + reason)
  }
  await deny(guest, 'session_required', 'guest')
  await login(guest, 'admin001')
  await deny(guest, 'wrong_role', 'admin')
  sql('UPDATE users SET status=2 WHERE id=2')
  await deny(other, 'session_required', 'locked')
  sql('UPDATE users SET status=1 WHERE id=2')
  await http(guest, api + 'logout.php', {})
  await deny(guest, 'session_required', 'logout')
  for (const invalid of [foreign, '', '0', id + '&id=' + twin]) {
    await go('orders/edit?id=' + invalid)
    await page.waitForURL('**/#orders')
  }
  pass('D foreign and invalid ID → No11')
  await page.route(url, (r) => r.abort(), { times: 1 })
  await go(route)
  await button('Thử lại')
  assert.equal(await el('product_name').inputValue(), base.product_name)
  assert.equal(await el('paid_amount').inputValue(), '50000')
  await fill('product_name', 'Private draft')
  await page.reload()
  assert.equal(await el('product_name').inputValue(), base.product_name)
  await page.setViewportSize({ width: 375, height: 812 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await fill('product_name', 'Private draft')
  await go('orders/edit?id=' + twin)
  await see('Sửa đơn hàng DH000049')
  assert.notEqual(await el('product_name').inputValue(), 'Private draft')
  pass('E offline retry, F5, literal text, 375px, ID switch')
  const tab = await ctx.newPage()
  await tab.goto(web)
  await tab.locator('header').first().waitFor()
  let release
  const held = new Promise((resolve) => {
    release = resolve
  })
  await page.route(
    url,
    async (r) => {
      const response = await r.fetch()
      await held
      await r.fulfill({ response }).catch(() => {})
    },
    { times: 1 },
  )
  await go(route)
  await see('Đang tải khách hàng')
  await http(ctx, api + 'logout.php', {})
  await tab.reload()
  await tab.fill('#identifier', user(2))
  await tab.fill('#password', password)
  await tab.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await page.waitForURL('**/#orders')
  release()
  await see('DH000049')
  assert.equal(await el('customer_id').count(), 0)
  assert.ok(!(await page.locator('body').innerText()).includes('An Minh No37'))
  pass('E loading, delayed A response after B login → B list')
  await http(ctx, api + 'logout.php', {})
  await login(ctx, user(1))
  const invalidId = await ctx.request.get(endpoint + '0')
  assert.equal(invalidId.status(), 404)
  assert.match(invalidId.headers()['cache-control'], /no-store/)
  const archived = await extra('RETRY37')
  const archivedFields = { customer_id: archived, payment_status: 4 }
  const receiptForm = await open()
  await post(receiptForm, 'validate', archivedFields)
  const receipt = await post(receiptForm, 'update', archivedFields)
  await save({ customer_id: lead })
  const moved = row()
  sql('DELETE FROM customers WHERE user_id=1 AND id=' + archived)
  assert.deepEqual(await post(receiptForm, 'update', archivedFields), receipt)
  await post(receiptForm, 'update', { ...archivedFields, quantity: 3 }, 409)
  await post(receiptForm, 'update', { ...archivedFields, customer_id: lead }, 409)
  assert.equal(row(), moved)
  const removed = await open()
  await post(removed, 'validate')
  sql('DELETE FROM orders WHERE user_id=1 AND id=' + id)
  await post(removed, 'update', {}, 404)
  const refreshed = await http(ctx, url + '&form_id=' + receiptForm.form_id)
  assert.deepEqual(Object.keys(refreshed.data), ['csrf_token'])
  await http(ctx, url + '&form_id=' + removed.form_id, null, null, 404)
  await http(ctx, endpoint + twin + '&form_id=' + receiptForm.form_id, null, null, 409)
  assert.deepEqual(await post(receiptForm, 'update', archivedFields), receipt)
  await post(receiptForm, 'update', archivedFields, 409, endpoint + twin)
  await http(ctx, url, { ...base, ...archivedFields, form_id: receiptForm.form_id, action: 'update' }, 'invalid', 403)
  assert.equal(row(), '')
  pass('C invalid ID no-store, deleted order 404, saved receipt after customer/order deletion 200, changes 409, CSRF 403, SQL 0')

  // Test both endpoints at the exact limits after trimming, including SQL NULL.
  let target = api + 'order-create.php'
  const createOnly = (await http(ctx, target)).data
  await http(ctx, target + '?form_id=' + receiptForm.form_id, null, null, 409)
  await http(ctx, endpoint + twin + '&form_id=' + createOnly.form_id, null, null, 409)
  await post(receiptForm, 'create', {}, 409, target)
  await post(createOnly, 'update', {}, 409, endpoint + twin)
  for (const action of ['create', 'update']) {
    const f = (await http(ctx, target)).data
    const name = 'A  B' + 'ế'.repeat(196)
    const note = action === 'create' ? ' \t\n\u00a0 ' : '\u00a0' + 'ộ'.repeat(1000) + '\u3000'
    const fields = { product_name: ' \u00a0' + name + '\u00a0 ', note, customer_id: lead, payment_status: 4 }
    const overflow = await post(f, 'validate', { paid_amount: '9223372036854775808' }, 422, target)
    assert.deepEqual(Object.keys(overflow.errors), ['paid_amount'])
    const preview = (await post(f, 'validate', fields, 200, target)).data
    assert.equal(preview.product_name, name)
    assert.equal(preview.note, action === 'create' ? null : 'ộ'.repeat(1000))
    const saved = await post(f, action, fields, action === 'create' ? 201 : 200, target)
    target = endpoint + saved.data.id
    const result = sql(
      'SELECT CHAR_LENGTH(product_name), CHAR_LENGTH(note), LEFT(product_name,4) FROM orders WHERE user_id=1 AND id=' +
        saved.data.id,
    )
    assert.equal(result, ['200', action === 'create' ? 'NULL' : '1000', 'A  B'].join('\t'))
    pass(action + ' NBSP trim, overflow errors.paid_amount 422, internal spaces preserved, SQL lengths and prefix ' + result)
  }

  // Reload in a new document under user 1 after the cross-tab test.
  await page.goto(web + 'test-id.txt')
  const editRoute = 'orders/edit?id=' + twin
  const editUrl = endpoint + twin
  const headers = {
    'Access-Control-Allow-Origin': web.slice(0, -1),
    'Access-Control-Allow-Credentials': 'true',
  }
  await go(editRoute)
  await see('Sửa đơn hàng DH000049')
  const originalName = await el('product_name').inputValue()
  for (const failure of ['offline', '500']) {
    await page.route(
      api + 'session.php',
      (r) =>
        failure === 'offline'
          ? r.abort()
          : r.fulfill({
              status: 500,
              headers,
              json: { success: false, code: 500, message: 'Unavailable', data: null, errors: {} },
            }),
      { times: 1 },
    )
    await page.reload({ waitUntil: 'domcontentloaded' })
    await see('Chưa thể kiểm tra phiên đăng nhập.')
    assert.equal(await el('identifier').count(), 0)
    assert.equal(await el('product_name').count(), 0)
    assert.equal(page.url(), web + '#' + editRoute)
    if (failure === '500') await shot('09-session-retry')
    await button('Thử lại')
    await see('Sửa đơn hàng DH000049')
    assert.equal(await el('product_name').inputValue(), originalName)
    pass('F5 session ' + failure + ' → retry opens original order without login')
  }

  const prior = both()
  const product = 'Bảo trì mở rộng'
  await el('customer_id').selectOption('1')
  await fill('product_name', product)
  await fill('quantity', 2)
  await fill('unit_price', 100000)
  await el('payment_status').selectOption('2')
  await fill('paid_amount', 50000)
  await fill('note', 'Đợi xác nhận')
  const statuses = [404, 403, 409, 422]
  for (const status of statuses) {
    await htmlFailure(page, editUrl, status, 'Xác nhận')
    await see('Không thể hoàn tất yêu cầu.')
    assert.equal(page.url(), web + '#' + editRoute)
    assert.equal(await el('product_name').inputValue(), product)
    assert.equal(await el('paid_amount').inputValue(), '50000')
    assert.equal(both(), prior)
    if (status === 404) await shot('10-draft-retry')
    if (status === 422) await shot('11-html-422')
  }
  pass('HTML 404/403/409/422 on validate retains order draft and leaves SQL unchanged')

  for (const status of statuses) {
    await page.route(
      editUrl,
      (r) => r.continue({ headers: { ...r.request().headers(), 'x-csrf-token': 'stale' } }),
      { times: 1 },
    )
    await htmlFailure(page, editUrl + '&form_id=*', status, 'Xác nhận')
    await see('Chưa thể kiểm tra lại biểu mẫu.')
    if (status === 403) await shot('12-html-403-refresh')
    await button('Thử lại')
    await see('Đã giữ bản nháp.')
    assert.equal(await el('product_name').inputValue(), product)
    assert.equal(await el('paid_amount').inputValue(), '50000')
    assert.equal(both(), prior)
  }
  pass('HTML 404/403/409/422 on CSRF refresh → retry restores draft')

  await button('Xác nhận')
  await see('Sửa lại')
  for (const status of statuses) {
    await htmlFailure(page, editUrl, status, 'Cập nhật')
    await see('Không thể hoàn tất yêu cầu.')
    assert.equal(await el('product_name').textContent(), product)
    assert.equal(await el('paid_amount').textContent(), '50.000')
    assert.equal(both(), prior)
    if (status === 409) await shot('13-html-409-preview')
  }
  await button('Cập nhật')
  await see('Bạn đã cập nhật thành công đơn hàng.')
  assert.equal(
    sql('SELECT product_name,total_amount,paid_amount FROM orders WHERE user_id=1 AND id=' + twin),
    [product, 200000, 50000].join('\t'),
  )
  pass('HTML 404/403/409/422 on update retains confirmation → retry writes the expected order')

  await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(await el('product_name').inputValue(), product)
  assert.equal(await el('paid_amount').inputValue(), '50000')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 360, 390, 430, 375]) {
    await page.setViewportSize({ width, height: 812 })
    const margins = await page
      .locator('main section')
      .filter({ has: page.locator('h1') })
      .evaluate((card) => {
        const rect = card.getBoundingClientRect()
        return [rect.left, document.documentElement.clientWidth - rect.right]
      })
    assert.deepEqual(margins, [16, 16])
  }
  await shot('07-mobile')
  pass('Mobile DH000049 from DB, 16px both sides at 320/360/390/430/375px')
  await go(route)
  await page.waitForURL('**/#orders')
  pass('Real deleted order JSON 404 still redirects to No11')

  await page.goBack()
  assert.equal(page.url(), web + '#' + editRoute)
  await see('Sửa đơn hàng DH000049')
  pass('Back after missing order skips the deleted ID and returns to the previous order')

  // Delete a disposable order between opening it and refreshing the CSRF token.
  const refreshId = new URL(target).searchParams.get('id')
  await go('orders/edit?id=' + refreshId)
  await page.waitForFunction(() => document.querySelector('#product_name')?.value.startsWith('A  B'))
  await page.route(target, r => r.continue({
    headers: { ...r.request().headers(), 'x-csrf-token': 'stale' },
  }), { times: 1 })
  sql('DELETE FROM orders WHERE user_id=1 AND id=' + Number(refreshId))
  const refreshMissing = page.waitForResponse(target + '&form_id=*')
  await button('Xác nhận')
  assert.equal((await refreshMissing).status(), 404)
  await page.waitForURL('**/#orders')
  await page.goBack()
  assert.equal(page.url(), web + '#' + editRoute)
  await see('Sửa đơn hàng DH000049')
  pass('Back after CSRF refresh 404 skips the deleted ID')

  // A direct API login shares cookies but generates no localStorage event.
  await page.bringToFront()
  sql("UPDATE users SET name='Review Test', avatar='' WHERE id IN (1,2)")
  const signIn = async (n) => {
    await http(ctx, api + 'logout.php', {})
    const { data } = await login(ctx, user(n))
    assert.match(data.session_marker, /^[a-f0-9]{32}$/)
    assert.equal((await http(ctx, api + 'session.php')).data.session_marker, data.session_marker)
    return data.session_marker
  }
  const focus = async () => {
    const checked = page.waitForResponse(api + 'session.php')
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    assert.equal((await checked).status(), 200)
  }
  const markerA = await signIn(1)
  await page.reload()
  await fill('product_name', 'Draft A')
  await focus()
  assert.equal(await el('product_name').inputValue(), 'Draft A')
  const markerB = await signIn(2)
  assert.notEqual(markerB, markerA)
  await focus()
  await page.waitForURL('**/#orders')
  await see('User B No37')
  assert.equal(await page.locator('fieldset #product_name').count(), 0)
  assert.ok(!(await page.locator('body').innerText()).includes('Draft A'))
  pass('No13 focus without storage event keeps same-session draft and removes previous account form')

  await go('orders/new')
  await fill('product_name', 'Draft B')
  assert.notEqual(await signIn(1), markerA)
  const reopened = page.waitForResponse(api + 'order-create.php')
  await focus()
  assert.equal((await reopened).status(), 200)
  await page.waitForFunction(() => document.querySelector('#product_name')?.value === '')
  assert.equal(await el('customer_id').locator('option[value="1"]').count(), 1)
  pass('No12 focus without storage event clears prior draft and reloads customers for current account')

  const sessionUrl = api + 'session.php'
  const verifyHidden = async () => {
    assert.equal(await page.locator('fieldset, header').count(), 0)
    assert.ok(!(await page.locator('body').innerText()).includes('Review Test'))
  }
  const failSession = async (failure) => {
    let release
    const held = new Promise(resolve => { release = resolve })
    await page.route(sessionUrl, async r => {
      await held
      if (failure === 'offline') return r.abort()
      await r.fulfill({
        status: 500, headers,
        json: { success: false, code: 500, message: 'Unavailable', data: null, errors: {} },
      })
    }, { times: 1 })
    const pending = page.waitForRequest(sessionUrl)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await pending
    try {
      await see('Đang kiểm tra phiên đăng nhập')
      await verifyHidden()
    } finally {
      release()
    }
    await see('Chưa xác nhận được phiên đăng nhập')
    await verifyHidden()
    await page.getByRole('button', { name: 'Thử lại' }).waitFor()
  }
  const unchanged = both()
  for (const [screen, hash] of [['No12', 'orders/new'], ['No13', editRoute]]) {
    if (screen === 'No13') {
      await signIn(1)
      await page.goto(web + 'test-id.txt')
      await go(hash)
      await see('Sửa đơn hàng DH000049')
    }
    const draft = 'Bản nháp ' + screen
    await fill('product_name', draft)
    const marker = (await http(ctx, sessionUrl)).data.session_marker
    const name = 'Review Test ' + screen
    sql("UPDATE users SET name='" + name + "', avatar='profile-" + screen + ".png' WHERE id=1")
    await focus()
    await page.getByRole('button', { name: 'Tài khoản của ' + name, exact: true }).waitFor()
    assert.equal((await http(ctx, sessionUrl)).data.session_marker, marker)
    assert.equal(await el('product_name').inputValue(), draft)
    await failSession('offline')
    await button('Thử lại')
    assert.equal(await el('product_name').inputValue(), draft)
    assert.equal(page.url(), web + '#' + hash)
    pass(screen + ' same session keeps draft on profile change and offline retry')

    await signIn(2)
    for (const failure of ['offline', '500']) await failSession(failure)
    if (screen === 'No13') await shot('14-session-check-failed')
    await button('Thử lại')
    if (screen === 'No13') {
      await page.waitForURL('**/#orders')
      await see('User B No37')
      assert.equal(await page.locator('fieldset:not(.search-form fieldset), #product_name').count(), 0)
      assert.equal(await page.getByRole('group', { name: 'Trạng thái thanh toán' }).count(), 1)
    } else {
      assert.equal(await el('product_name').inputValue(), '')
      assert.equal(await el('customer_id').locator('option[value="1"]').count(), 0)
      assert.equal(await el('customer_id').locator('option[value="25"]').count(), 1)
    }
    assert.equal(both(), unchanged)
    pass(screen + ' changed session offline/500 hides draft until retry, only B data, SQL unchanged')
  }

  // Back after a failed focus check must verify the destination before mounting No11.
  for (const [screen, hash] of [['No12', 'orders/new'], ['No13', editRoute]]) {
    await signIn(1)
    await page.goto(web + 'test-id.txt')
    await go('orders')
    await page.locator('.row-title a[href="#' + editRoute + '"]').waitFor()
    await page.locator('.row-actions a[href="#' + editRoute + '"]').waitFor()
    await go(hash)
    await fill('product_name', 'Draft before Back')
    await signIn(2)
    await failSession('500')
    let listRequests = 0
    const countList = req => {
      if (req.url().startsWith(api + 'orders.php')) listRequests++
    }
    page.on('request', countList)
    await page.route(sessionUrl, r => r.fulfill({
      status: 500, headers,
      json: { success: false, code: 500, message: 'Unavailable', data: null, errors: {} },
    }), { times: 1 })
    await page.goBack()
    await page.waitForURL('**/#orders')
    await see('Chưa thể kiểm tra phiên đăng nhập')
    await verifyHidden()
    assert.equal(await page.locator('table, .search-form').count(), 0)
    assert.equal(listRequests, 0)
    page.off('request', countList)
    if (screen === 'No13') await shot('15-back-session-retry')
    await button('Thử lại')
    await page.getByRole('button', { name: 'Tài khoản của Review Test', exact: true }).waitFor()
    await see('User B No37')
    assert.equal(await page.locator('a[href="#' + editRoute + '"]').count(), 0)
    await page.locator('.row-title a[href="#orders/edit?id=' + foreign + '"]').click()
    assert.equal(await el('product_name').inputValue(), 'User B No37')
    assert.equal(await page.getByRole('button', { name: 'Thử lại' }).count(), 0)
    assert.equal(both(), unchanged)
    pass(screen + ' Back after 500 blocks stale header and list until retry, B opens own order, SQL unchanged')
  }

  // The previous check left B on their own order. Back must recheck the role.
  const otherB = Number(sql('SELECT MIN(id) FROM orders WHERE user_id=2 AND id<>' + Number(foreign)))
  assert.ok(otherB)
  await go('orders/edit?id=' + otherB)
  await el('product_name').waitFor()
  await failSession('500')
  await http(ctx, api + 'logout.php', {})
  await login(ctx, 'admin001')
  await page.goBack()
  await el('identifier').waitFor()
  await see('Vui lòng đăng nhập bằng tài khoản User.')
  assert.equal(await el('product_name').count(), 0)
  assert.equal((await http(ctx, sessionUrl)).data.role, 'admin')
  assert.equal((await http(ctx, endpoint + foreign, null, null, 403)).errors.reason, 'wrong_role')
  assert.equal(both(), unchanged)
  pass('No13 Back after 500 with Admin shows local login, Admin session retained, wrong_role 403')

  for (const [screen, hash, endpointUrl] of [
    ['No13', editRoute, editUrl],
    ['No12', 'orders/new', api + 'order-create.php'],
  ]) {
    // Deliver the other tab's storage event only after the order API has denied access.
    await tab.goto(web + 'test-id.txt')
    await signIn(1)
    await page.goto(web + 'test-id.txt')
    await go(hash)
    await fill('product_name', 'Private draft')
    await http(ctx, api + 'logout.php', {})
    await login(ctx, 'admin001')
    const denied = page.waitForResponse(endpointUrl)
    await button('Xác nhận')
    const response = await denied
    assert.equal(response.status(), 403)
    assert.equal((await response.json()).errors.reason, 'wrong_role')
    await el('identifier').waitFor()
    const synced = page.waitForResponse(sessionUrl)
    await tab.evaluate(() => localStorage.setItem('crm_t2_session_sync_ts', String(Date.now())))
    assert.equal((await (await synced).json()).data.role, 'admin')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.ok(await el('identifier').isVisible())
    assert.equal(await page.locator('.app-workspace, .app-header, #product_name').count(), 0)
    await see('Vui lòng đăng nhập bằng tài khoản User.')
    assert.equal((await http(ctx, sessionUrl)).data.role, 'admin')
    assert.equal(both(), unchanged)
    if (screen === 'No13') await shot('17-admin-late-sync')
    pass(screen + ' API wrong_role 403 before late Admin storage keeps login, Admin session retained, SQL unchanged')
  }

  // The server committed, but the browser never received the receipt.
  await signIn(1)
  await page.goto(web + 'test-id.txt')
  await go(editRoute)
  await fill('product_name', 'Retry after deletion')
  await button('Xác nhận')
  await see('Sửa lại')
  let committed
  await page.route(editUrl, async r => {
    committed = await (await r.fetch()).json()
    await r.abort()
  }, { times: 1 })
  await button('Cập nhật')
  await see('Không thể hoàn tất yêu cầu.')
  assert.equal(committed.code, 200)
  const stored = 'FROM orders WHERE user_id=1 AND id=' + twin
  assert.equal(sql('SELECT product_name ' + stored), 'Retry after deletion')
  sql('DELETE ' + stored)
  await page.route(editUrl, r => r.continue({
    headers: { ...r.request().headers(), 'x-csrf-token': 'stale' },
  }), { times: 1 })
  const staleToken = page.waitForResponse(editUrl)
  const refresh = page.waitForResponse(editUrl + '&form_id=*')
  await button('Cập nhật')
  assert.equal((await (await staleToken).json()).errors.reason, 'invalid_csrf')
  assert.equal((await refresh).status(), 200)
  await see('Đã giữ bản nháp.')
  const replay = page.waitForResponse(editUrl)
  await button('Cập nhật')
  assert.deepEqual(await (await replay).json(), committed)
  await see('Bạn đã cập nhật thành công đơn hàng.')
  assert.equal(sql('SELECT COUNT(*) ' + stored), '0')
  pass('No13 lost update response, deleted order, invalid_csrf, refresh 200, identical receipt, SQL count 0')
}
