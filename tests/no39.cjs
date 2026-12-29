// CLI only, invoked by NO39=1 node tests/no35.cjs after verifying the private DB and Vue build.
const assert = require('node:assert/strict')
const { expect } = require('@playwright/test')
const { randomBytes } = require('node:crypto')

// Playwright's default timeout does not cover our own response barriers.
async function waitForBarrier(promise, label, timeout = 6000) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Timeout: ' + label)), timeout)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

module.exports = async function testOrders({ browser, page, web, api, sql, pass, login, user, password }) {
  const orders = api + 'orders.php'
  const ctx = page.context()
  const key = randomBytes(4).toString('hex')
  const seed = [48, '9360000', '3960000', '5400000']
  const debt = [24, '6480000', '1080000', '5400000']
  const empty = [0, '0', '0', '0']
  const all = [14, '1600000', '350000', '1250000']
  const after = [13, '1400000', '300000', '1100000']
  const amounts = d => [d.total, d.totals.revenue, d.totals.paid, d.totals.outstanding]
  const button = name => page.getByRole('button', { name, exact: true })
  const customer = page.getByPlaceholder('Mã hoặc tên khách hàng')
  const product = page.getByPlaceholder('Tên sản phẩm')
  const size = page.getByLabel('Dòng mỗi trang')
  const rows = page.locator('tbody tr')
  async function check(name) {
    const box = page.getByRole('checkbox', { name, exact: true })
    await box.scrollIntoViewIfNeeded()
    const bounds = () => box.evaluate(input => {
      const { x, width, height } = input.getBoundingClientRect()
      return { x, width, height }
    })
    const before = await bounds()
    // Focus must not apply text-field padding or move the checkbox under the pointer.
    await box.check()
    const after = await bounds()
    assert.deepEqual(after, { x: before.x, width: 17, height: 17 })
    assert.deepEqual(before, after)
  }
  const format = n => BigInt(n).toLocaleString('vi-VN') + ' đ'
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.setViewportSize({ width: 1440, height: 960 })

  async function request(context, path, status = 200, options = {}) {
    const r = await context.request.fetch(api + path, options)
    assert.equal(r.status(), status, path + ' HTTP ' + r.status())
    const j = await r.json()
    assert.deepEqual(Object.keys(j).sort(), ['code', 'data', 'errors', 'message', 'success'])
    assert.equal(j.code, status)
    assert.equal(j.success, status === 200)
    if (!j.success) assert.equal(j.data, null)
    return j
  }
  const token = async context => (await request(context, 'csrf.php')).data.csrf_token
  const del = (context, id, csrf, status, extra = {}) => request(context, 'orders.php', status, {
    method: 'DELETE', data: { id, ...extra }, headers: csrf ? { 'X-CSRF-Token': csrf } : {},
  })
  const logout = context => request(context, 'logout.php', 200, { method: 'POST' })

  // Conditions are independent SQL literals supplied only by these fixtures.
  function reference(owner, where = '1') {
    const from = ` FROM customers c JOIN orders o ON o.customer_id=c.id
      WHERE c.user_id=${owner} AND o.user_id=${owner} AND (${where})`
    const [count, revenue, paid, due] = sql(`SELECT COUNT(*),
      IFNULL(SUM(IF(o.payment_status=4,0,o.total_amount)),0), IFNULL(SUM(o.paid_amount),0),
      IFNULL(SUM(IF(o.payment_status=4,0,o.total_amount-o.paid_amount)),0)` + from).split('\t')
    const ids = sql('SELECT o.id' + from + ' ORDER BY o.order_date DESC, o.id DESC')
    return { totals: [Number(count), revenue, paid, due], ids: ids ? ids.split('\n').map(Number) : [] }
  }

  function compare(data, owner, where, expected, pageNo, limit) {
    const ref = reference(owner, where)
    if (expected) assert.deepEqual(ref.totals, expected)
    assert.deepEqual(amounts(data), ref.totals)
    const current = Math.min(pageNo, Math.max(1, Math.ceil(ref.ids.length / limit)))
    assert.deepEqual([data.page, data.per_page], [current, limit])
    assert.deepEqual(data.items.map(o => o.id), ref.ids.slice((current - 1) * limit, current * limit))
  }

  async function view(action, owner, where = '1', expected, pageNo = 1, limit = 10) {
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url().startsWith(orders) && r.request().method() === 'GET'),
      action(),
    ])
    assert.equal(response.status(), 200)
    const { data } = await response.json()
    compare(data, owner, where, expected, pageNo, limit)
    await expect(page.locator('.result-count strong')).toHaveText(String(data.total))
    await expect(page.locator('.order-totals dd')).toHaveText(amounts(data).slice(1).map(format))
    await expect(rows).toHaveCount(data.items.length)
    assert.deepEqual(await rows.locator('.row-note').allTextContents(),
      data.items.map(o => o.order_date.split('-').reverse().join('-')))
    if (!data.total) await expect(page.getByText('Không tìm thấy đơn hàng.')).toBeVisible()
    assert.deepEqual(await rows.locator('.row-title a').evaluateAll(as => as.map(a => a.hash)),
      data.items.map(o => '#orders/edit?id=' + o.id))
    assert.deepEqual(await rows.locator('.row-index').allTextContents(),
      data.items.map((_, i) => String((data.page - 1) * limit + i + 1)))
    assert.equal(await button('Trước').isDisabled(), data.page === 1)
    assert.equal(await button('Sau').isDisabled(), data.page * limit >= data.total)
    return data
  }
  const go = (owner, expected) => view(() => page.goto(web + 'orders.html'), owner, '1', expected)
  const search = (...params) => view(() => button('Tìm kiếm').click(), ...params)
  const reset = (...params) => view(() => button('Bỏ lọc').click(), ...params)
  const next = (...params) => view(() => button('Sau').click(), ...params)
  const changeSize = (v, owner, where, expected) => view(() => size.selectOption(String(v)), owner, where, expected, 1, v)
  const debtWhere = 'o.payment_status IN (1,2)'
  const initial = sql('SELECT (SELECT COUNT(*) FROM admins),(SELECT COUNT(*) FROM users),' +
    '(SELECT COUNT(*) FROM customers),(SELECT COUNT(*) FROM orders),(SELECT COUNT(*) FROM customer_activities)')
  assert.equal(initial, '1\t4\t48\t96\t48')
  pass('T2 1/4/48/96/48, FK bật')

  for (const n of [1, 2]) {
    await login(ctx, user(n))
    const first = (await request(ctx, 'orders.php')).data
    compare(first, n, '1', seed, 1, 10)
    await view(() => page.goto(web + 'orders.html'), n, '1', seed)
    await expect(page).toHaveURL(web + '#orders')
    await view(() => page.reload(), n, '1', seed)
    for (const limit of [10, 20]) {
      if (limit === 20) await changeSize(20, n, '1', seed)
      for (let p = 2; p <= Math.ceil(48 / limit); p++) await next(n, '1', seed, p, limit)
      pass('U' + n + ' seed 48 / ' + limit + ' toàn bộ ID, STT, tiền ' + seed.slice(1))
    }
    await check('Chưa thanh toán')
    await check('Thanh toán một phần')
    await search(n, debtWhere, debt, 1, 20)
    await product.fill('nháp')
    const second = await next(n, debtWhere, debt, 2, 20)
    assert.equal(second.items.length, 4)
    await changeSize(10, n, debtWhere, debt)
    await expect(product).toHaveValue('nháp')
    pass('U' + n + ' 1+2 p2/20 = 4, nháp tách biệt ' + debt)
    await reset(n, '1', seed)
    await customer.fill('　KH00001 ')
    for (const [word, relative] of [['Cà phê', 1], ['Trà', 2]]) {
      await product.fill(word)
      const d = await search(n, "LOCATE('KH00001',c.code) AND LOCATE('" + word + "',o.product_name)")
      assert.deepEqual(d.items.map(o => o.id), [relative + (n - 1) * 48])
      pass('U' + n + ' KH00001 + ' + word + ' ID ' + d.items[0].id)
    }
    const name = n === 1 ? 'Văn An' : 'Hải An'
    await customer.fill(name)
    await search(n, "LOCATE('" + name + "',c.name) AND LOCATE('Trà',o.product_name)")
    await customer.fill('KH0000')
    await search(n, "LOCATE('KH0000',c.code) AND LOCATE('Trà',o.product_name)")
    await product.fill('　 ')
    await customer.fill(' ')
    await search(n, '1', seed)
    await product.fill('DH000001')
    await search(n, "LOCATE('DH000001',o.product_name)", empty)
    pass('U' + n + ' mã một phần, tên có dấu, khoảng trắng, không tìm theo mã đơn')
    await logout(ctx)
  }

  const unchanged = () => sql('SELECT * FROM orders ORDER BY id')
  const before = unchanged()
  async function forbidden(context, reason, label) {
    const get = await request(context, 'orders.php?page=0', 403)
    const drop = await del(context, 0, null, 403)
    assert.deepEqual([get.errors.reason, drop.errors.reason], [reason, reason])
    assert.equal(unchanged(), before)
    pass(label + ' GET/DELETE 403 ' + reason)
  }
  await forbidden(ctx, 'session_required', 'logout')
  const guest = await browser.newContext()
  await forbidden(guest, 'session_required', 'guest')
  await login(guest, 'admin001')
  await forbidden(guest, 'wrong_role', 'admin')
  await guest.close()
  for (const method of ['GET', 'DELETE']) {
    const locked = await browser.newContext()
    await login(locked, user(1))
    try {
      sql('UPDATE users SET status=2 WHERE id=1')
      const r = await request(locked, 'orders.php', 403, { method })
      assert.equal(r.errors.reason, 'session_required')
      assert.equal(unchanged(), before)
      pass('Khóa giữa phiên ' + method + ' 403 session_required')
    } finally {
      sql('UPDATE users SET status=1 WHERE id=1')
      await locked.close()
    }
  }
  for (const n of [1, 2]) {
    await login(ctx, user(n))
    const other = 3 - n
    const foreign = n === 1 ? 49 : 1
    const otherCustomer = n === 1 ? 25 : 1
    const csrf = await token(ctx)
    const d = (await request(ctx, 'orders.php?customer=KH00001&product=Trà&user_id=' + other)).data
    compare(d, n, "c.code='KH00001' AND LOCATE('Trà',o.product_name)", [1, '240000', '90000', '150000'], 1, 10)
    const missing = await del(ctx, 2147483647, csrf, 404)
    assert.equal(missing.message, 'Không tìm thấy đơn hàng.')
    assert.deepEqual(await del(ctx, foreign, csrf, 404, { user_id: other }), missing)
    await request(ctx, 'order-edit.php?id=' + foreign, 404)
    await request(ctx, 'customer-detail.php?id=' + otherCustomer, 404)
    await view(() => page.goto(web + '#orders/edit?id=' + foreign), n, '1', seed)
    await expect(page).toHaveURL(web + '#orders')
    await page.goto(web + '#customer?id=' + otherCustomer)
    await page.waitForURL('**/#customers')
    await expect(page.getByText('Không tìm thấy khách hàng.', { exact: true })).toBeVisible()
    assert.equal(unchanged(), before)
    pass('U' + n + ' giả chủ, No9/13 đổi ID, DELETE khác chủ = 404, cả hai giữ nguyên')
    await logout(ctx)
  }
  await login(ctx, user(1))
  const csrf = await token(ctx)
  for (const bad of [null, 'stale']) assert.equal((await del(ctx, 1, bad, 403)).errors.reason, 'invalid_csrf')
  await request(ctx, 'orders.php', 405, { method: 'POST' })
  for (const [status, type, data] of [[415, 'text/plain', '{}'], [400, 'application/json', '{'],
    [400, 'application/json', '[]'], [413, 'application/json', 'x'.repeat(1048577)]]) {
    await request(ctx, 'orders.php', status, { method: 'DELETE', data,
      headers: { 'Content-Type': type, 'X-CSRF-Token': csrf } })
  }
  assert.equal(unchanged(), before)
  pass('CSRF thiếu/sai, 405, 415, 400, 413')
  for (const [field, values] of Object.entries({
    customer: ['=%ff', '[]=a', '=' + 'ộ'.repeat(101)], product: ['[]=a', '=%ff', '=' + 'a'.repeat(101)],
    payment_status: ['=1', '[][]=1', '[]=1&payment_status[]=0', '[]=5', '[]='],
    order_date_from: ['=2026-02-29', '[]=a', '=2026-1-01'], order_date_to: ['=2026-02-30',
      '=2026-01-01&order_date_from=2026-01-02'], page: ['=0', '=1000001', '[]=1', '=2.5'], per_page: ['=5', '=30', '[]=10'],
  })) {
    for (const v of values) assert.ok((await request(ctx, 'orders.php?' + field + v, 422)).errors[field])
    pass('422 ' + field + ' ×' + values.length)
  }
  for (const id of [null, false, 0, -2, 2.2, [], '2147483648', '01', '2a']) {
    assert.ok((await del(ctx, id, csrf, 422)).errors.id)
  }
  compare((await request(ctx, 'orders.php?page=1000000&payment_status[]=1&payment_status[]=1&payment_status[]=2')).data,
    1, debtWhere, debt, 1000000, 10)
  assert.equal(unchanged(), before)
  pass('422 id ×9, trạng thái lặp, trang 1000000 → 3')
  await logout(ctx)

  async function shot(name, part = page.locator('main')) {
    if (process.env.NO39_SHOTS === '1') {
      await part.screenshot({ path: 'docs/testing/issue-39-no11/' + name + '.png' })
    }
  }
  function fixture(n, name, lead = false) {
    const email = 'no39-' + key + '-' + n + '@example.test'
    sql(`INSERT INTO users (id,email,password,name,avatar,status)
         SELECT ${n},'${email}',password,'No39 ${n}','',1 FROM users WHERE id=1;
         INSERT INTO customers (user_id,code,name,customer_type,converted_at)
         VALUES (${n},'KH00001','${name}',${lead ? '1,NULL' : '2,NOW()'});`)
    const id = Number(sql('SELECT id FROM customers WHERE user_id=' + n))
    assert.ok(id)
    const state = () => sql('SELECT customer_type,converted_at FROM customers WHERE id=' + id)
    return { email, id, state }
  }
  function insert(n, id, list) {
    const values = list.map(([status, price, paid, day, title, qty = 1], i) =>
      `(${n},${id},'DH${String(i + 1).padStart(6, '0')}','2025-03-0${day}','${title}',${qty},${price},${price * qty},${status},${paid})`)
    sql('INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount) VALUES ' + values.join(','))
  }
  async function detail(owner, id, expected, active) {
    const link = rows.first().locator('a[title="KH00001"]')
    await expect(link).toHaveAttribute('href', '#customer?id=' + id)
    await link.click()
    await page.waitForURL('**/#customer?id=' + id)
    const cards = page.locator('.detail-totals dd')
    await expect(cards.nth(0)).toHaveText(String(active))
    for (let i = 1; i <= 3; i++) await expect(cards.nth(i)).toHaveText(format(expected[i]))
    await expect(page.locator('#customer-orders-title').locator('..').locator('tbody tr')).toHaveCount(expected[0])
    await view(() => page.goBack(), owner, '1', expected)
  }
  async function no6(owner, id, expected, active) {
    await page.goto(web + '#customers')
    const row = page.locator('tr').filter({ has: page.locator('a[href="#customer?id=' + id + '"]') })
    await expect(row.locator('[data-label="Số đơn"]')).toHaveText(String(active))
    await expect(row.locator('[data-label="Doanh thu"]')).toHaveText(expected[1] === '0' ? '—' : format(expected[1]))
    await expect(row.locator('.badge')).toHaveText('Khách hàng')
    await go(owner, expected)
  }
  const partial = [2, 100000, 50000, 3, 'Một phần', 2]
  const paid = [3, 300000, 300000, 2, 'Đã thu đủ']
  const cancelled = [4, 90000, 0, 3, 'Hủy']
  const unpaid = Array.from({ length: 11 }, (_, i) => [1, 100000, 0, 1, i ? 'Chưa thu' : '<b>Trà !%_</b>'])
  const a = fixture(5, 'Thử Đơn Á')
  insert(5, a.id, [...unpaid, partial, paid, cancelled])
  const converted = a.state()
  await login(ctx, a.email)
  const first = await go(5, all)
  const target = first.items.find(o => o.payment_status === 2)
  const targetRow = rows.filter({ hasText: target.order_code })
  await expect(targetRow.locator('.row-actions a')).toHaveAttribute('href', '#orders/edit?id=' + target.id)
  await expect(targetRow.locator('.badge')).toHaveText('Thanh toán một phần')
  await detail(5, a.id, all, 13)
  await no6(5, a.id, all, 13)
  pass('14 SQL/HTTP/Vue ' + all + ' No6/9 13, No9 14 dòng, Back')
  await next(5, '1', all, 2)
  await expect(rows).toHaveCount(4)
  await shot('page-2')
  await expect(rows.last()).toContainText('<b>Trà !%_</b>')
  assert.equal(await rows.locator('b').count(), 0)
  await changeSize(20, 5, '1', all)
  await changeSize(10, 5, '1', all)
  pass('14 p2/10 = 4 STT 11, p1/20 = 14, HTML là text')
  await check('Đã hủy')
  await search(5, 'o.payment_status=4', [1, '0', '0', '0'])
  await reset(5, '1', all)
  pass('Hủy 90000 → 1/0/0/0, bỏ lọc')
  for (const word of ['!', '%', '_', '!%_']) {
    await product.fill(word)
    await search(5, "LOCATE('" + word + "',o.product_name)", [1, '100000', '0', '100000'])
  }
  await product.fill('không khớp')
  await search(5, '0', empty)
  await reset(5, '1', all)
  pass('LIKE ! % _ !%_ đúng nghĩa, rỗng 0/0/0/0')
  const start = page.getByLabel('Ngày đặt từ', { exact: true })
  const end = page.getByLabel('Ngày đặt đến', { exact: true })
  const range = async (from, to) => {
    await start.fill(from.split('-').reverse().join('-'))
    await end.fill(to.split('-').reverse().join('-'))
  }
  await expect(start).toHaveAttribute('placeholder', 'dd-mm-yyyy')
  await expect(end).toHaveAttribute('placeholder', 'dd-mm-yyyy')
  await page.locator('.order-date input[type=date]').first().fill('2024-02-29')
  await expect(start).toHaveValue('29-02-2024')
  assert.equal(sql('SELECT COUNT(*) FROM orders WHERE user_id=5 AND order_date<>DATE(created)'), '14')
  for (const [from, to, where] of [
    ['2025-03-02', '', "o.order_date>='2025-03-02'"], ['', '2025-03-02', "o.order_date<='2025-03-02'"],
    ['2025-03-03', '2025-03-03', "o.order_date='2025-03-03'"],
    ['2025-03-01', '2025-03-02', "o.order_date BETWEEN '2025-03-01' AND '2025-03-02'"],
    ['2099-01-01', '', '0'],
  ]) {
    await range(from, to)
    const d = await search(5, where)
    pass('order_date ' + from + ' → ' + to + ' ' + amounts(d))
  }
  await range('2025-03-02', '2025-03-03')
  await customer.fill('Thử')
  await product.fill('phần')
  await check('Chưa thanh toán')
  await check('Thanh toán một phần')
  await search(5, debtWhere + " AND LOCATE('Thử',c.name) AND LOCATE('phần',o.product_name) AND o.order_date BETWEEN '2025-03-02' AND '2025-03-03'",
    [1, '200000', '50000', '150000'])
  pass('Tất cả nhóm AND, ngày đặt khác ngày tạo')
  const calls = { csrf: 0, deletes: 0, reads: 0 }
  page.on('request', req => {
    if (req.url() === api + 'csrf.php') calls.csrf++
    if (req.url().startsWith(orders)) calls[req.method() === 'DELETE' ? 'deletes' : 'reads']++
  })
  await start.fill('29-02-2025')
  await end.fill('2025-03-03')
  await button('Tìm kiếm').click()
  await expect(page.locator('small.error')).toHaveCount(2)
  assert.equal(calls.reads, 0)
  await range('2025-03-03', '2025-03-01')
  await customer.fill('ộ'.repeat(101))
  await product.fill('t'.repeat(101))
  await button('Tìm kiếm').click()
  await expect(page.locator('small.error')).toHaveCount(3)
  assert.equal(calls.reads, 0)
  await reset(5, '1', all)
  pass('Vue chặn 2 từ khóa dài + khoảng đảo, không GET')

  async function confirm(row, accept) {
    const code = await row.locator('.row-title').innerText()
    const name = await row.locator('[data-label="Khách hàng"]').innerText()
    const [prompt] = await Promise.all([
      page.waitForEvent('dialog').then(async box => {
        const message = box.message()
        if (accept) await box.accept()
        else await box.dismiss()
        return message
      }),
      row.getByRole('button', { name: 'Xóa' }).click(),
    ])
    assert.equal(prompt, 'Bạn có chắc chắn muốn xóa đơn hàng ' + code + ' – ' + name + '?')
  }
  async function remove(row, owner, expected, pageNo = 1, status = 200, where = '1') {
    const id = Number((await row.locator('.row-title a').getAttribute('href')).split('=')[1])
    const [response, d] = await Promise.all([
      page.waitForResponse(r => r.url() === orders && r.request().method() === 'DELETE'),
      view(() => confirm(row, true), owner, where, expected, pageNo),
    ])
    assert.equal(response.status(), status)
    const marker = (await request(ctx, 'session.php')).data.session_marker
    assert.deepEqual(response.request().postDataJSON(), { id, session_marker: marker })
    assert.ok(response.request().headers()['x-csrf-token'])
    assert.equal(sql('SELECT COUNT(*) FROM orders WHERE id=' + id), '0')
    return d
  }
  const preCancel = { ...calls }
  await confirm(targetRow, false)
  assert.deepEqual(calls, preCancel)
  compare((await request(ctx, 'orders.php')).data, 5, '1', all, 1, 10)
  await expect(rows).toHaveCount(10)
  await expect(page.locator('.order-totals dd')).toHaveText(all.slice(1).map(format))
  pass('Cancel 0 CSRF 0 DELETE, giữ ' + all)
  await page.setViewportSize({ width: 375, height: 812 })
  for (const w of [320, 375, 390, 430, 1440]) {
    await page.setViewportSize({ width: w, height: 900 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tràn ngang ' + w)
    await expect(targetRow.getByRole('button', { name: 'Xóa' })).toBeVisible()
  }
  await page.setViewportSize({ width: 375, height: 812 })
  await customer.fill('KH00001')
  await search(5, "c.code='KH00001'", all)
  await shot('mobile', targetRow)
  await product.fill('nháp')
  await remove(targetRow, 5, after, 1, 200, "c.code='KH00001'")
  await expect(product).toHaveValue('nháp')
  await expect(customer).toHaveValue('KH00001')
  assert.deepEqual([calls.csrf, calls.deletes], [1, 1])
  assert.equal(a.state(), converted)
  await page.setViewportSize({ width: 1440, height: 960 })
  await shot('after', page.locator('.order-totals'))
  await detail(5, a.id, after, 12)
  await no6(5, a.id, after, 12)
  pass('Mobile DELETE 200 ID ' + target.id + ' → ' + after + ' No6/9 12, No9 13 dòng')
  assert.equal((await del(ctx, target.id, await token(ctx), 404)).message, 'Không tìm thấy đơn hàng.')
  await view(() => page.goto(web + '#orders/edit?id=' + target.id), 5, '1', after)
  await expect(page).toHaveURL(web + '#orders')
  pass('Xóa lại 404, No13 đã mất về No11')
  await logout(ctx)

  const three = fixture(6, 'Mẫu ba đơn')
  insert(6, three.id, [partial, paid, cancelled])
  await login(ctx, three.email)
  const example = [3, '500000', '350000', '150000']
  await go(6, example)
  await detail(6, three.id, example, 2)
  await no6(6, three.id, example, 2)
  pass('PROGRESS 3 / No6,9 2 / ' + example)
  const samePeriod = [2, '200000', '50000', '150000']
  await remove(rows.filter({ hasText: 'DH000002' }), 6, samePeriod)
  await detail(6, three.id, samePeriod, 1)
  await no6(6, three.id, samePeriod, 1)
  pass('#40 cùng kỳ, một phần + hủy ' + samePeriod)
  const originalState = three.state()
  const lastGood = rows.filter({ hasText: 'DH000001' })
  await remove(lastGood, 6, [1, '0', '0', '0'])
  assert.equal(three.state(), originalState)
  await request(ctx, 'customers.php', 409, { method: 'DELETE', data: { id: three.id },
    headers: { 'X-CSRF-Token': await token(ctx) } })
  await remove(rows.first(), 6, empty)
  assert.equal(three.state(), originalState)
  pass('Xóa đơn hợp lệ cuối, chặn xóa khách còn đơn hủy 409, xóa đến rỗng giữ phân loại')
  await logout(ctx)

  const eleven = fixture(7, 'Mười một đơn')
  insert(7, eleven.id, unpaid)
  await login(ctx, eleven.email)
  const balance = n => [n, String(100000 * n), '0', String(100000 * n)]
  await go(7, balance(11))
  await next(7, '1', balance(11), 2)
  await remove(rows.first(), 7, balance(10), 2)
  pass('11 p2 xóa STT 11 → p1/10 ' + balance(10))
  const headers = { 'Access-Control-Allow-Origin': web.slice(0, -1), 'Access-Control-Allow-Credentials': 'true' }
  const once = handler => page.route(orders + '*', handler, { times: 1 })
  await once(route => route.continue({ headers: { ...route.request().headers(), 'x-csrf-token': 'bad' } }))
  await confirm(rows.first(), true)
  await expect(page.getByText(/Mã xác thực đã hết hạn/)).toBeVisible()
  compare((await request(ctx, 'orders.php')).data, 7, '1', balance(10), 1, 10)
  pass('invalid_csrf 403 giữ màn hình, SQL vẫn 10')
  await once(route => {
    const id = Number(route.request().postDataJSON().id)
    sql('DELETE FROM orders WHERE user_id=7 AND id=' + id)
    return route.continue()
  })
  await remove(rows.first(), 7, balance(9), 1, 404)
  await expect(page.getByText('Không tìm thấy đơn hàng.', { exact: true })).toBeVisible()
  pass('404 khi tab khác đã xóa, GET lại còn 9')
  const deletes = calls.deletes
  await once(async route => {
    const res = await route.fetch()
    assert.equal(res.status(), 200)
    await once(r => r.abort())
    await route.abort()
  })
  await confirm(rows.first(), true)
  await expect(button('Thử lại')).toBeVisible()
  await expect(page.getByText(/Chưa xác nhận được kết quả xóa/)).toBeVisible()
  await expect(page.locator('table, .order-totals, .result-count')).toHaveCount(0)
  assert.deepEqual(reference(7).totals, balance(8))
  await view(() => button('Thử lại').click(), 7, '1', balance(8))
  assert.equal(calls.deletes, deletes + 1)
  pass('Mất phản hồi sau DELETE 200 + GET lỗi → ẩn số cũ → thử lại chỉ GET, 8 đơn')
  const withoutTotals = await request(ctx, 'orders.php')
  assert.equal(withoutTotals.data.session_marker, (await request(ctx, 'session.php')).data.session_marker)
  compare(withoutTotals.data, 7, '1', balance(8), 1, 10)
  delete withoutTotals.data.totals
  for (const [label, status, handler] of [
    ['offline', null, r => r.abort()],
    ['503', 503, r => r.fulfill({ status: 503, headers, json: { success: false, code: 503, message: 'Lỗi', data: null, errors: {} } })],
    ['HTML 403', 403, r => r.fulfill({ status: 403, headers, contentType: 'text/html', body: '<h1>Forbidden</h1>' })],
    ['JSON lỗi', 200, r => r.fulfill({ headers, contentType: 'application/json', body: '{' })],
    ['thiếu totals', 200, r => r.fulfill({ headers, json: withoutTotals })],
  ]) {
    const before = { ...calls }
    await once(handler)
    // Failed reads hide OrderList until App verifies the session. The session
    // error screen also has a retry button, but it is not the list retry.
    const [failed, session] = await Promise.all([
      status === null
        ? page.waitForEvent('requestfailed', r => r.url().startsWith(orders) && r.method() === 'GET')
        : page.waitForResponse(r => r.url().startsWith(orders) && r.request().method() === 'GET'),
      page.waitForResponse(r => r.url() === api + 'session.php' && r.request().method() === 'GET'),
      button('Tìm kiếm').click(),
    ])
    if (status !== null) assert.equal(failed.status(), status, label)
    assert.equal(session.status(), 200)
    assert.equal((await session.json()).data.session_marker, withoutTotals.data.session_marker)
    const alert = page.locator('.feedback[role="alert"]')
    await expect(alert).toContainText('Không tải được danh sách đơn hàng.')
    const retry = alert.getByRole('button', { name: 'Thử lại', exact: true })
    await expect(retry).toBeVisible()
    await expect(page.locator('table, .order-totals, .result-count, #identifier')).toHaveCount(0)
    await product.fill('nháp')
    await view(() => retry.click(), 7, '1', balance(8))
    assert.deepEqual(calls, { ...before, reads: before.reads + 2 }, label)
    await product.fill('')
    pass(label + ' → session 200 cùng phiên → Thử lại No11 → GET 200 với bộ lọc đã áp dụng')
  }
  await logout(ctx)
  const lead = fixture(8, 'Lead thử', true)
  await login(ctx, lead.email)
  await go(8, empty)
  assert.equal(lead.state(), '1\tNULL')
  await page.getByRole('link', { name: 'Tạo đơn hàng', exact: true }).click()
  await page.waitForURL('**/#orders/new')
  await page.locator('#customer_id').selectOption(String(lead.id))
  await page.locator('#product_name').fill('Dịch vụ')
  await page.locator('#quantity').fill('2')
  await page.locator('#unit_price').fill('100000')
  await page.locator('#payment_status').selectOption('2')
  await page.locator('#paid_amount').fill('50000')
  async function save(action, expected) {
    await button('Xác nhận').click()
    await button(action).click()
    await expect(page.getByText(/thành công đơn hàng/)).toBeVisible()
    await view(() => page.getByRole('link', { name: '← Đơn hàng' }).click(), 8, '1', expected)
    await detail(8, lead.id, expected, Number(expected[1] !== '0'))
  }
  await save('Đăng ký', [1, '200000', '50000', '150000'])
  const stamp = lead.state()
  assert.match(stamp, /^2\t\d{4}-/)
  pass('No12 Lead → 2, converted_at có giá trị, 200000/50000/150000')
  await rows.locator('.row-actions a').click()
  await page.locator('#quantity').fill('3')
  await page.locator('#payment_status').selectOption('3')
  await save('Cập nhật', [1, '300000', '300000', '0'])
  assert.equal(lead.state(), stamp)
  await rows.locator('.row-title a').click()
  await page.locator('#payment_status').selectOption('4')
  await save('Cập nhật', [1, '0', '0', '0'])
  assert.equal(lead.state(), stamp)
  await no6(8, lead.id, [1, '0', '0', '0'], 0)
  pass('No13 Sửa 300000/300000/0 → mã đơn hủy 0/0/0, giữ mốc')
  sql(`INSERT INTO customer_activities(user_id,customer_id,activity_type,activity_at,content)
    VALUES(8,${lead.id},1,NOW(),'Lịch sử thử')`)
  const history = () => sql('SELECT * FROM customer_activities WHERE user_id=8')
  const saved = history()
  await remove(rows.first(), 8, empty)
  assert.equal(lead.state(), stamp)
  assert.equal(history(), saved)
  await no6(8, lead.id, empty, 0)
  await page.goto(web + '#customer?id=' + lead.id)
  await expect(page.locator('.detail-totals dd').first()).toHaveText('0')
  await expect(page.getByText('Khách hàng chưa có đơn hàng.')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Lịch sử thử', exact: true })).toBeVisible()
  pass('Xóa cuối giữ lịch sử + mốc khách, No6/9 số đơn 0')
  await logout(ctx)

  // More than Number.MAX_SAFE_INTEGER, with a nonzero units digit and a single order date.
  const big = fixture(9, 'Tổng lớn')
  sql(`INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
    SELECT 9,${big.id},CONCAT('DH',LPAD(seq,6,'0')),'2025-03-01','Lô lớn',999,999999999,998999999001,1,0
    FROM seq_1_to_10001`)
  await login(ctx, big.email)
  const bigTotal = n => [n, String(BigInt(n) * 998999999001n), '0', String(BigInt(n) * 998999999001n)]
  await go(9, bigTotal(10001))
  await next(9, '1', bigTotal(10001), 2)
  await remove(rows.first(), 9, bigTotal(10000), 2)
  await next(9, '1', bigTotal(10000), 3)
  assert.equal(await rows.first().locator('.row-index').innerText(), '21')
  const lastId = Number(sql('SELECT MIN(id) FROM orders WHERE user_id=9'))
  await del(ctx, lastId, await token(ctx), 200, { user_id: 1 })
  compare((await request(ctx, 'orders.php?page=1000000')).data, 9, '1', bigTotal(9999), 1000000, 10)
  assert.deepEqual(reference(1).totals, seed)
  await logout(ctx)
  pass('10.001 đơn cùng ngày ' + bigTotal(10001)[1] + ', xóa giữ p2, STT 21, bỏ qua chủ giả')

  // Start a real request as A. Hold only the response while another tab changes the cookie.
  await login(ctx, user(1))
  await go(1, seed)
  const tab = await ctx.newPage()
  const held = Promise.withResolvers()
  const captured = Promise.withResolvers()
  const released = Promise.withResolvers()
  await once(async route => {
    try {
      const response = await route.fetch({ timeout: 6000 })
      captured.resolve()
      await held.promise
      // Switching sessions may have already aborted the old GET.
      await route.fulfill({ response }).catch(() => {})
    } catch (error) {
      captured.resolve(error)
      await route.abort().catch(() => {})
    } finally {
      released.resolve()
    }
  })
  try {
    await customer.fill('KH00001')
    await product.fill('Trà')
    await button('Tìm kiếm').click()
    await expect(page.getByText('Đang tải đơn hàng…')).toBeVisible()
    const failure = await waitForBarrier(captured.promise, 'capture GET A')
    if (failure) throw failure
    await logout(ctx)
    await tab.goto(web)
    await tab.fill('#identifier', user(2))
    await tab.fill('#password', password)
    await view(() => tab.getByRole('button', { name: 'Đăng nhập', exact: true }).click(), 2, '1', seed)
  } finally {
    held.resolve()
  }
  await waitForBarrier(released.promise, 'release GET A')
  await expect(rows.first().locator('.row-title a')).toHaveAttribute('href', '#orders/edit?id=96')
  await expect(customer).toHaveValue('')
  await expect(page.getByText('Đang tải đơn hàng…')).toHaveCount(0)
  await expect(page.locator('a[href="#orders/edit?id=2"]')).toHaveCount(0)
  pass('Tab B đăng nhập → GET A đến muộn bị bỏ qua, B chỉ thấy ID 96…87')
  await tab.getByRole('button', { name: /Tài khoản của/ }).click()
  await tab.getByRole('button', { name: 'Logout' }).click()
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(page.locator('table, .order-totals')).toHaveCount(0)
  await tab.close()
  pass('Logout ở tab khác, không còn bảng và tổng')

  await login(ctx, user(1))
  await go(1, seed)
  await logout(ctx)
  await button('Tìm kiếm').click()
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(page.locator('table, .order-totals')).toHaveCount(0)
  pass('GET thật 403 session_required về đăng nhập')
  await login(ctx, user(1))
  await go(1, seed)
  await logout(ctx)
  await login(ctx, 'admin001')
  const [response] = await Promise.all([
    page.waitForResponse(orders),
    confirm(rows.first(), true),
  ])
  assert.equal((await response.json()).errors.reason, 'wrong_role')
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(page.locator('table, .order-totals')).toHaveCount(0)
  assert.equal((await request(ctx, 'session.php')).data.role, 'admin')
  assert.deepEqual(reference(1).totals, seed)
  assert.deepEqual(reference(2).totals, seed)
  pass('DELETE thật 403 wrong_role, Admin giữ phiên, U1/2 giữ tiền')

  await page.goto('about:blank')
  await page.goto(web + '#orders')
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(page.locator('table, .order-totals')).toHaveCount(0)
  assert.equal((await request(ctx, 'session.php')).data.role, 'admin')
  pass('Admin F5 #orders về đăng nhập cục bộ và giữ nguyên phiên máy chủ')
  await logout(ctx)
  sql("UPDATE users SET name='Cùng tên',avatar='' WHERE id IN (1,2)")
  await login(ctx, user(1))
  await go(1, seed)
  await logout(ctx)
  await login(ctx, user(2))
  await page.route(api + 'session.php', r => r.abort(), { times: 1 })
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(button('Thử lại')).toBeVisible()
  await expect(page.locator('header, .order-totals, table, .search-form')).toHaveCount(0)
  await view(() => button('Thử lại').click(), 2, '1', seed)
  await expect(rows.first().locator('.row-title a')).toHaveAttribute('href', '#orders/edit?id=96')
  assert.deepEqual(errors, [])
  pass('Hai chủ cùng tên, không có storage, focus mất mạng → thử lại theo session_marker → B')
  // Switch the cookie through the API so no storage event tells the page.
  await page.goto(web + '#home')
  const openOrders = page.locator('.menu-card[href="#orders"]')
  await expect(openOrders).toBeVisible()
  await logout(ctx)
  await login(ctx, user(1))
  let orderRequests = 0
  const countOrders = req => { if (req.url().startsWith(orders)) orderRequests++ }
  page.on('request', countOrders)
  try {
    await page.route(api + 'session.php', r => r.abort(), { times: 1 })
    await openOrders.click()
    await expect(button('Thử lại')).toBeVisible()
    await expect(page.locator('header, .order-totals, table, .search-form')).toHaveCount(0)
    assert.equal(orderRequests, 0)
    await view(() => button('Thử lại').click(), 1, '1', seed)
    assert.equal(orderRequests, 1)
    await expect(rows.first().locator('.row-title a')).toHaveAttribute('href', '#orders/edit?id=48')
  } finally {
    page.off('request', countOrders)
  }
  assert.deepEqual(errors, [])
  pass('Home B → đổi cookie A, lỗi kiểm phiên khi mở No11 → không gọi orders.php tới khi thử lại')
  // Stay on the list: switching the cookie through the API fires neither storage nor focus.
  sql("UPDATE users SET name=CONCAT('No11 User ',id) WHERE id IN (1,2)")
  await logout(ctx)
  await login(ctx, user(1))
  await go(1, seed)
  const account = page.locator('button[aria-label^="Tài khoản của"]')
  const checkOwner = async n => {
    await expect(account).toHaveAttribute('aria-label', 'Tài khoản của No11 User ' + n)
    await expect(rows.first().locator('.row-title a')).toHaveAttribute('href', '#orders/edit?id=' + (48 * n))
    await expect(product).toHaveValue('')
    assert.deepEqual(reference(n).totals, seed)
  }
  await checkOwner(1)
  for (const [action, newOwner] of [['Tìm kiếm', 2], ['Sau', 1], ['Xóa', 2]]) {
    const previous = (await request(ctx, 'session.php')).data.session_marker
    await product.fill('Trà')
    await logout(ctx)
    await login(ctx, user(newOwner))
    const current = (await request(ctx, 'session.php')).data.session_marker
    assert.notEqual(previous, current)
    const deleting = action === 'Xóa'
    const freshPage = r => r.url().startsWith(orders) && r.request().method() === 'GET' &&
      !new URL(r.url()).searchParams.get('product') && new URL(r.url()).searchParams.get('page') === '1'
    const [fresh, first] = await Promise.all([
      page.waitForResponse(freshPage),
      page.waitForResponse(r => r.url().startsWith(orders) && r.request().method() === (deleting ? 'DELETE' : 'GET')),
      deleting ? confirm(rows.first(), true) : button(action).click(),
    ])
    if (deleting) {
      assert.equal(first.status(), 409)
      assert.equal((await first.json()).errors.reason, 'session_changed')
      assert.equal(first.request().postDataJSON().session_marker, previous)
    } else {
      assert.equal((await first.json()).data.session_marker, current)
    }
    const { data } = await fresh.json()
    assert.equal(data.session_marker, current)
    compare(data, newOwner, '1', seed, 1, 10)
    await checkOwner(newOwner)
    assert.deepEqual(reference(3 - newOwner).totals, seed)
    pass(action + ' sau đổi cookie ngay trên No11 → đổi header, xóa lọc cũ, trang 1 đúng chủ, không xóa đơn')
  }
  // PHP has issued B's token, but the browser receives it only after A logs in.
  const deletesBeforeSwitch = calls.deletes
  await page.route(api + 'csrf.php', async route => {
    try {
      const tokenResponse = await route.fetch({ timeout: 6000 })
      await logout(ctx)
      await login(ctx, user(1))
      await route.fulfill({ response: tokenResponse })
    } catch (error) {
      errors.push(error.message)
      await route.abort().catch(() => {})
    }
  }, { times: 1 })
  const [rejected] = await Promise.all([
    page.waitForResponse(r => r.url() === orders && r.request().method() === 'DELETE'),
    confirm(rows.first(), true),
  ])
  assert.equal(rejected.status(), 403)
  assert.equal((await rejected.json()).errors.reason, 'invalid_csrf')
  await checkOwner(1)
  await expect(page.locator('.order-totals dd')).toHaveText(seed.slice(1).map(format))
  await expect(page.getByText(/Mã xác thực đã hết hạn/)).toHaveCount(0)
  assert.equal(calls.deletes, deletesBeforeSwitch + 1)
  assert.deepEqual(reference(2).totals, seed)
  pass('Đổi B → A lúc chờ CSRF, DELETE 403 → xác minh lại, chỉ thấy A, không lặp DELETE')

  await once(route => route.fulfill({ status: 403, headers, json: {
    success: false, code: 401, message: 'Phiên hết hạn', data: null, errors: { reason: 'session_required' },
  } }))
  await button('Tìm kiếm').click()
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(page.locator('table, .order-totals, .search-form')).toHaveCount(0)
  pass('GET HTTP 403 có code JSON 401 → về đăng nhập, ẩn danh sách')
  assert.deepEqual(errors, [])

  await page.goto('about:blank')
  const originalPage = await go(1, seed)
  const staleMarker = originalPage.session_marker === 'b'.repeat(32) ? 'c'.repeat(32) : 'b'.repeat(32)
  for (const [label, marker, expectedReads] of [
    ['sai định dạng', 'not-hex', 1],
    ['liên tục khác phiên', staleMarker, 2],
  ]) {
    let checks = 0
    const countSession = req => { if (req.url() === api + 'session.php') checks++ }
    page.on('request', countSession)
    const beforeReads = calls.reads
    try {
      // Limit the mock so a broken retry guard cannot keep the test running.
      await page.route(orders + '*', route => route.fulfill({ headers, json: {
        success: true, code: 200, message: 'OK', errors: {}, data: { ...originalPage, session_marker: marker },
      } }), { times: expectedReads })
      await button('Tìm kiếm').click()
      await expect(button('Thử lại')).toBeVisible()
      await expect(page.locator('table, .order-totals, .result-count')).toHaveCount(0)
      assert.equal(checks, expectedReads - 1)
      assert.equal(calls.reads - beforeReads, expectedReads)
      await view(() => button('Thử lại').click(), 1, '1', seed)
      await checkOwner(1)
      assert.equal(calls.reads - beforeReads, expectedReads + 1)
    } finally {
      page.off('request', countSession)
    }
    pass('Marker ' + label + ' → dừng sau ' + expectedReads + ' GET, thử lại thủ công đúng chủ')
  }
  assert.deepEqual(errors, [])

  // The server read A's page before the cookie switched. The header also still says A.
  const beforeLateRead = calls.deletes
  await once(async route => {
    try {
      const late = await route.fetch({ timeout: 6000 })
      compare((await late.json()).data, 1, '1', seed, 2, 10)
      await logout(ctx)
      await login(ctx, user(2))
      await route.fulfill({ response: late })
    } catch (error) {
      errors.push(error.message)
      await route.abort().catch(() => {})
    }
  })
  await button('Sau').click()
  await checkOwner(2)
  await expect(page.locator('a[href="#orders/edit?id=38"]')).toHaveCount(0)
  await expect(page.getByText('Trang 1 / 5')).toBeVisible()
  assert.equal(calls.deletes, beforeLateRead)
  assert.deepEqual(errors, [])
  pass('Giữ GET trang 2 của A, đổi cookie B qua API rồi thả → trang 1 của B')

  // Lose both the CSRF request and the first session check. Retry must never send DELETE.
  await logout(ctx)
  await login(ctx, user(1))
  const beforeToken = calls.csrf
  await page.route(api + 'csrf.php', route => route.abort(), { times: 1 })
  await page.route(api + 'session.php', route => route.abort(), { times: 1 })
  await confirm(rows.first(), true)
  await expect(button('Thử lại')).toBeVisible()
  await expect(page.locator('header, table, .search-form, .order-totals')).toHaveCount(0)
  await view(() => button('Thử lại').click(), 1, '1', seed)
  await checkOwner(1)
  assert.equal(calls.csrf, beforeToken + 1)
  assert.equal(calls.deletes, beforeLateRead)
  assert.deepEqual(reference(2).totals, seed)
  assert.deepEqual(errors, [])
  pass('B → A, mất mạng khi lấy CSRF và kiểm phiên → ẩn bảng, thử lại đúng A, 0 DELETE')

  const tea = "LOCATE('Trà',o.product_name)"
  await product.fill('Trà')
  await search(1, tea)
  await page.route(api + 'session.php', route => route.abort(), { times: 1 })
  const [second] = await Promise.all([
    page.waitForResponse(r => r.url().startsWith(orders)),
    button('Sau').click(),
  ])
  compare((await second.json()).data, 1, tea, undefined, 2, 10)
  await expect(button('Thử lại')).toBeVisible()
  await expect(page.locator('header, table, .search-form, .order-totals')).toHaveCount(0)
  const retried = await view(() => button('Thử lại').click(), 1, tea, undefined, 2)
  assert.equal(retried.total, 12)
  await expect(product).toHaveValue('Trà')
  pass('Mất kết nối khi kiểm phiên sau GET → cùng phiên giữ lọc Trà, trang 2, 12 đơn')

  const beforeBlank = calls.deletes
  await page.route(api + 'csrf.php', r => r.fulfill({ headers, json: {
    success: true, code: 200, message: 'OK', errors: {}, data: { csrf_token: '  \t ' },
  } }), { times: 1 })
  await confirm(rows.first(), true)
  await expect(page.getByText(/Chưa thể xóa đơn hàng/)).toBeVisible()
  await expect(product).toHaveValue('Trà')
  assert.equal(calls.deletes, beforeBlank)
  assert.deepEqual(reference(1).totals, seed)
  pass('CSRF chỉ có khoảng trắng → 0 DELETE, giữ đúng bộ lọc')

  await reset(1, '1', seed)
  await customer.fill('KH00001')
  await search(1, "c.code='KH00001'")
  const removedCode = await rows.first().locator('.row-title a').innerText()
  await once(async route => {
    try {
      assert.equal(route.request().method(), 'DELETE')
      const receipt = await route.fetch({ timeout: 6000 })
      assert.equal(receipt.status(), 200)
      await logout(ctx)
      await login(ctx, user(2))
      await once(r => r.abort())
      await route.fulfill({ response: receipt })
    } catch (error) {
      errors.push(error.message)
      await route.abort().catch(() => {})
    }
  })
  await confirm(rows.first(), true)
  await checkOwner(2)
  await expect(customer).toHaveValue('')
  await expect(page.locator('.notice')).toHaveCount(0)
  await expect(page.getByText(removedCode, { exact: false })).toHaveCount(0)
  assert.equal(calls.deletes, beforeBlank + 1)
  assert.equal(reference(1).totals[0], 47)
  assert.deepEqual(reference(2).totals, seed)
  assert.deepEqual(errors, [])
  pass('Đổi A sang B sau DELETE 200 rồi ngắt GET → ẩn biên nhận và lọc A, 1 DELETE, SQL 47/48')

  // Both requests fail before the user can reconnect. One click must restore page 2.
  await product.fill('Trà')
  await search(2, tea)
  const beforeOffline = { ...calls }
  await once(route => route.abort())
  await page.route(api + 'session.php', route => route.abort(), { times: 1 })
  await button('Sau').click()
  await expect(page.getByText('Chưa thể kiểm tra phiên đăng nhập.')).toBeVisible()
  await expect(page.locator('header, table, .search-form, .order-totals')).toHaveCount(0)
  assert.equal(calls.reads, beforeOffline.reads + 1)
  const restored = await view(() => button('Thử lại').click(), 2, tea, undefined, 2)
  assert.equal(restored.total, 12)
  await expect(product).toHaveValue('Trà')
  await expect(button('Thử lại')).toHaveCount(0)
  assert.equal(calls.reads, beforeOffline.reads + 2)
  assert.equal(calls.deletes, beforeOffline.deletes)
  pass('Ngắt cả danh sách và kiểm phiên → một lần Thử lại tải đúng trang 2 của 12 đơn Trà')

  // Use the actual login form and keep the same Vue instance until the role changes.
  await page.goto('about:blank')
  await logout(ctx)
  await page.goto(web)
  await page.locator('#identifier').fill(user(2))
  await page.locator('#password').fill(password)
  await button('Đăng nhập').click()
  await view(() => openOrders.click(), 2, '1', seed)
  await checkOwner(2)
  await logout(ctx)
  await login(ctx, 'admin001')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(page.locator('#identifier')).toHaveValue('')
  await expect(page.locator('#password')).toHaveValue('')
  await expect(page.locator('table, .search-form, .order-totals')).toHaveCount(0)
  assert.equal((await request(ctx, 'session.php')).data.role, 'admin')
  assert.deepEqual(errors, [])
  pass('Đăng nhập qua form, mở No11 rồi đổi sang Admin → xóa email và mật khẩu, giữ phiên Admin')

  // Start No8 with a fresh Vue instance after the previous tab-local login screen.
  await page.goto('about:blank')
  await logout(ctx)
  await login(ctx, user(2))
  const firstOrder = (await request(ctx, 'orders.php')).data.items[0]
  const customerId = firstOrder.customer_id
  const targetCustomer = 'FROM customers WHERE user_id=2 AND id=' + customerId
  const originalName = sql('SELECT HEX(name) ' + targetCustomer)
  await page.goto(web + '#customers/edit?id=' + customerId)
  await page.locator('#customer-name').fill('\uFEFF')
  const [validation] = await Promise.all([
    page.waitForResponse(r => r.url().includes('customer-edit.php?') && r.request().method() === 'POST'),
    button('Xác nhận').click(),
  ])
  assert.equal(validation.status(), 422)
  assert.equal((await validation.json()).errors.name, 'Hãy nhập tên khách hàng.')
  await expect(page.getByText('Hãy nhập tên khách hàng.', { exact: true })).toBeVisible()
  assert.equal(sql('SELECT HEX(name) ' + targetCustomer), originalName)
  pass('No8 từ chối tên chỉ có U+FEFF, lỗi 422 theo name, SQL giữ nguyên')

  // Simulate a name saved before No8 rejected BOM-only input, in this disposable DB.
  sql('UPDATE customers SET name=CONVERT(0xEFBBBF USING utf8mb4) WHERE user_id=2 AND id=' + customerId)
  const legacy = await go(2, seed)
  assert.equal(legacy.items[0].customer_name, '\uFEFF')
  const customerLink = rows.first().locator('[data-label="Khách hàng"] a')
  await expect(customerLink).toHaveText(firstOrder.customer_code)
  await expect(customerLink).toHaveAttribute('href', '#customer?id=' + customerId)
  const beforeCancel = { ...calls }
  await confirm(rows.first(), false)
  assert.deepEqual(calls, beforeCancel)
  assert.deepEqual(reference(2).totals, seed)
  assert.deepEqual(errors, [])
  pass('No11 tên cũ U+FEFF → mã khách trên link No9 và xác nhận xóa, hủy giữ 48 đơn và ba tổng')

  const blankProduct = '\uFEFF\t\uFEFF'
  const ordersOfU2 = () => sql('SELECT * FROM orders WHERE user_id=2 ORDER BY id')
  const originalOrders = ordersOfU2()
  for (const [screen, route, endpoint] of [
    ['No12', 'orders/new?customer_id=' + customerId, 'order-create.php'],
    ['No13', 'orders/edit?id=' + firstOrder.id, 'order-edit.php'],
  ]) {
    await page.goto(web + '#' + route)
    await page.locator('#product_name').fill(blankProduct)
    if (screen === 'No12') {
      await page.locator('#quantity').fill('1')
      await page.locator('#unit_price').fill('100000')
    }
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url().startsWith(api + endpoint) && r.request().method() === 'POST'),
      button('Xác nhận').click(),
    ])
    assert.equal(response.status(), 422)
    assert.deepEqual((await response.json()).errors, { product_name: 'Hãy nhập tên sản phẩm.' })
    await expect(page.getByText('Hãy nhập tên sản phẩm.', { exact: true })).toBeVisible()
    assert.equal(ordersOfU2(), originalOrders)
    pass(screen + ' BOM + tab + BOM → 422 product_name, giữ nguyên 48 đơn')
  }

  // Reproduce a legacy product accepted before the No12/13 validation fix.
  sql('UPDATE orders SET product_name=CONVERT(0xEFBBBF09EFBBBF USING utf8mb4) WHERE user_id=2 AND id=' + firstOrder.id)
  const legacyProduct = await go(2, seed)
  assert.equal(legacyProduct.items[0].product_name, blankProduct)
  await expect(rows.first().locator('[data-label="Sản phẩm"]')).toHaveText('Chưa có tên sản phẩm')
  await expect(rows.nth(1).locator('[data-label="Sản phẩm"]')).toHaveText(legacy.items[1].product_name)
  await next(2, '1', seed, 2)
  await reset(2, '1', seed)
  await expect(rows.first().locator('[data-label="Sản phẩm"]')).toHaveText('Chưa có tên sản phẩm')
  pass('No11 sản phẩm cũ có BOM → 10 dòng, liên kết sửa, chuyển trang và bỏ lọc giữ đúng ba tổng')

  const beforeInvalidDelete = ordersOfU2()
  const customerRows = () => sql('SELECT * FROM customers WHERE user_id=2 ORDER BY id')
  const beforeCustomers = customerRows()
  for (const [path, label] of [['customers.php', 'khách hàng'], ['orders.php', 'đơn hàng']]) {
    for (const id of ['01', 1.5, '2147483648']) {
      const invalid = await request(ctx, path, 422, { method: 'DELETE', data: { id },
        headers: { 'X-CSRF-Token': await token(ctx) } })
      assert.deepEqual(invalid.errors, { id: 'ID ' + label + ' không hợp lệ.' })
    }
  }
  assert.equal(ordersOfU2(), beforeInvalidDelete)
  assert.equal(customerRows(), beforeCustomers)
  assert.deepEqual(errors, [])
  pass('No6/11 dùng chung kiểm tra ID xóa → 6 lỗi 422 đúng thông báo, SQL không đổi')
}
