// Run from the worktree being tested. Never connect to an existing web server or schema.
const assert = require('node:assert/strict')
const { expect } = require('@playwright/test')
const fs = require('node:fs')
const path = require('node:path')
const isolated = require('./no48-env.cjs')
const evidence = 'docs/testing/issue-48-home'
const password = fs.readFileSync('database/01_admins_users.sql', 'utf8').match(/local: (\S+)/)[1]
const compare = fs.readFileSync(evidence + '/reconcile.sql', 'utf8')
const displayDate = iso => iso.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3-$2-$1')
const vn = value => BigInt(value).toLocaleString('vi-VN') + ' đ'
const text = async locator => (await locator.allTextContents()).map(t => t.trim())
const ids = rows => rows.map(r => r.id)
const debtHash = '#orders?payment_status[]=1&payment_status[]=2'
const careHash = '#customers?needs_care=1'
let checks = 0
function check(label) { console.log('PASS', ++checks, label) }

async function run({ browser, web, api, sql, today, tag, verify, unavailableDatabase }) {
  const endpoint = api + '/reminders.php'
  let failure
  const guest = await fetch(endpoint)
  assert.equal(guest.status, 403)
  const denied = await guest.json()
  assert.deepEqual(denied.errors, { reason: 'session_required' })
  const options = await fetch(endpoint, { method: 'OPTIONS', headers: {
    Origin: new URL(web).origin, 'Access-Control-Request-Method': 'GET',
  } })
  assert.equal(options.status, 204)
  assert.equal(options.headers.get('access-control-allow-origin'), new URL(web).origin)
  assert.equal(options.headers.get('access-control-allow-credentials'), 'true')
  const post = await fetch(endpoint, { method: 'POST' })
  assert.equal(post.status, 405)
  assert.equal(post.headers.get('allow'), 'GET')
  assert.equal((await post.json()).code, 405)
  check('HTTP OPTIONS 204, CORS + credentials; POST 405 Allow GET')
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/)
  assert.match(tag, /^no48-[a-zA-Z0-9]+$/)
  const errors = []
  async function shot(name, page) {
    if (!process.argv.includes('--shots')) return
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: path.join(evidence, name + '.png'), fullPage: true, animations: 'disabled' })
  }
  // Reconcile SQL uses window ranking, DATE and independent sums instead of the model's predicates.
  function reconcile(uid, data) {
    assert.equal(data.today, today)
    assert.equal(data.server_time.slice(0, 10), today)
    assert.ok(data.session_marker)
    const lines = sql(`SET @owner=${uid}, @today_vn='${today}';\n${compare}`).split('\n')
    const match = (...fields) => assert.equal(lines.shift(), fields.map(v => v ?? 'NULL').join('\t'))
    match(data.due_count, data.overdue_count)
    assert.equal(data.customers.length, Math.min(data.due_count, 10))
    for (const c of data.customers) match(c.id, c.code, c.name, c.next_contact_at, c.activity_type, c.days)
    match(data.debt_count, data.debt)
    assert.equal(data.orders.length, Math.min(data.debt_count, 10))
    for (const o of data.orders) match(o.id, o.order_code, o.customer_id, o.customer_name, o.order_date, o.total_amount, o.remaining)
    return lines
  }
  async function login(uid, email, timezoneId = 'Asia/Ho_Chi_Minh') {
    const ctx = await browser.newContext({ timezoneId, viewport: { width: 1440, height: 900 } })
    ctx.on('weberror', e => errors.push(e.error().message))
    const page = await ctx.newPage()
    page.setDefaultTimeout(8000)
    async function home(action) {
      const [response] = await Promise.all([page.waitForResponse(endpoint), action ? action() :
        new URL(page.url()).hash === '#home' ? page.reload() : page.locator('.brand').click()])
      assert.equal(response.status(), 200)
      assert.match(response.headers()['cache-control'], /no-store/)
      const result = await response.json()
      assert.deepEqual([result.success, result.code, result.errors], [true, 200, {}])
      const d = result.data
      assert.deepEqual(Object.keys(d).sort(), ['customers', 'debt', 'debt_count', 'due_count', 'orders', 'overdue_count', 'server_time', 'session_marker', 'today'])
      for (const c of d.customers) assert.deepEqual(Object.keys(c).sort(), ['activity_type', 'code', 'days', 'id', 'name', 'next_contact_at'])
      for (const o of d.orders) assert.deepEqual(Object.keys(o).sort(), ['customer_id', 'customer_name', 'id', 'order_code', 'order_date', 'remaining', 'total_amount'])
      reconcile(uid, d)
      if (process.argv.includes('--shots') && d.due_count === 1 && d.customers[0].activity_type === 4 && d.debt === '150000') {
        const ok = { ...result, data: { ...d, session_marker: '[đã che]' } }
        fs.writeFileSync(path.join(evidence, 'http.json'), JSON.stringify({ ok, denied, failure }, null, 2) + '\n')
      }
      const block = page.locator('.reminder-section')
      await expect(block.locator('header time')).toHaveAttribute('datetime', today)
      await expect(block.locator('header time')).toHaveText(displayDate(today))
      await expect(block.locator('.reminder-summary dd')).toHaveText([
        d.due_count.toLocaleString('vi-VN'), d.overdue_count.toLocaleString('vi-VN'), d.debt_count.toLocaleString('vi-VN'), vn(d.debt),
      ])
      const customers = block.locator('.reminder-customers tbody tr')
      const orders = block.locator('.reminder-orders tbody tr')
      assert.equal(await customers.count(), d.customers.length)
      assert.equal(await orders.count(), d.orders.length)
      const types = ['—', 'Gọi điện', 'Gặp mặt', 'Nhắn tin', 'Email', 'Khác']
      const expected = d.customers.flatMap(c => [c.code, c.name, displayDate(c.next_contact_at), types[c.activity_type ?? 0],
        c.days ? `Quá hạn ${c.days} ngày` : 'Hôm nay'])
      assert.deepEqual(await text(customers.locator('td')), expected)
      assert.deepEqual(await text(orders.locator('td')), d.orders.flatMap(o =>
        [o.order_code, o.customer_name, displayDate(o.order_date), vn(o.total_amount), vn(o.remaining)]))
      const links = await block.locator('a').evaluateAll(a => a.map(el => el.hash))
      assert.deepEqual(links, [careHash, ...d.customers.map(c => '#customer?id=' + c.id), debtHash,
        ...d.orders.flatMap(o => ['#orders/edit?id=' + o.id, '#customer?id=' + o.customer_id])])
      if (!d.due_count) await expect(block.getByText('Không có khách hàng cần chăm sóc hôm nay.', { exact: true })).toBeVisible()
      if (!d.debt_count) await expect(block.getByText('Không có đơn hàng còn nợ.', { exact: true })).toBeVisible()
      return d
    }
    await page.goto(web)
    await page.locator('#identifier').fill(email)
    await page.locator('#password').fill(password)
    const data = await home(() => page.getByRole('button', { name: 'Đăng nhập', exact: true }).click())
    return { page, home, data, shot: name => shot(name, page), close: () => ctx.close() }
  }
  const seedNames = []
  for (const uid of [1, 2]) {
    const seed = await login(uid, `user0${uid}@example.test`)
    const { data, close, shot } = seed
    const stats = reconcile(uid, data)
    assert.deepEqual(stats, ['1\t12\t3600000', '2\t12\t1800000', '3\t12\t0', '4\t12\t0', '36\t9360000\t3960000\t5400000'])
    assert.deepEqual([data.debt_count, data.debt], [24, '5400000'])
    assert.equal(sql(`SELECT COUNT(next_contact_at) FROM customers WHERE user_id=${uid}`), '18')
    assert.deepEqual([data.customers[0].code, data.customers[0].id], ['KH00001', uid === 1 ? 1 : 25])
    seedNames.push(data.customers[0].name)
    if (uid === 1) {
      await shot('a-home')
      failure = await unavailableDatabase(seed.page.request)
      assert.deepEqual(failure, { success: false, code: 500, message: 'Server error. Please check the database settings and PHP logs.', data: null, errors: {} })
      check('HTTP 500 từ PHP thật khi thiếu schema: JSON chung, không thông tin nội bộ; phục hồi và kiểm lại dấu')
      await lists(seed, uid, sql, api)
    }
    check(`A U${uid} ${today} SQL=HTTP=Vue ${data.due_count}/${data.overdue_count} KH [${ids(data.customers)}]; 24/5400000 [${ids(data.orders)}]`)
    await close()
  }
  assert.notEqual(seedNames[0], seedNames[1])
  await verify()
  function account(label) {
    const email = `${tag}-${label}@example.test`
    const uid = Number(sql(`INSERT INTO users (email,password,name,avatar,status)
      SELECT '${email}',password,'Kiểm thử ${label}','',1 FROM users WHERE id=1; SELECT LAST_INSERT_ID()`))
    assert.ok(Number.isSafeInteger(uid) && uid > 4)
    return { email, uid }
  }
  const b = account('B')
  const boundary = ['CURRENT_DATE - INTERVAL 1 MINUTE', 'CURRENT_DATE', 'CURRENT_DATE + INTERVAL 86399 SECOND',
    'CURRENT_DATE + INTERVAL 1 DAY', 'NULL']
  sql(boundary.map((time, i) => `INSERT INTO customers (user_id,code,name,next_contact_at,customer_type)
    VALUES (${b.uid},'KH0000${i + 1}','Hẹn ${i + 1}',${time},${1 + i % 2});
    INSERT INTO customer_activities (user_id,customer_id,activity_type,activity_at,content,next_contact_at)
    VALUES (${b.uid},LAST_INSERT_ID(),${i + 1},CURRENT_DATE - INTERVAL 2 DAY,'Mốc ${i + 1}',${time});`).join('\n'))
  for (const zone of ['Asia/Ho_Chi_Minh', 'America/Los_Angeles']) {
    const { page, data, close, shot } = await login(b.uid, b.email, zone)
    assert.deepEqual([data.due_count, data.overdue_count, data.debt_count, data.debt], [3, 1, 0, '0'])
    assert.deepEqual(data.customers.map(c => c.days), [1, 0, 0])
    const colors = await page.locator('.reminder-customers .badge').evaluateAll(rows => rows.map(r => getComputedStyle(r).color))
    assert.equal(colors[1], colors[2])
    assert.notEqual(colors[0], colors[1])
    if (zone === 'Asia/Ho_Chi_Minh') await shot('b-hen')
    check(`B ${zone}: ${data.server_time}, ${data.customers.map(c => c.next_contact_at)}, 3/1, nợ rỗng, ${colors[0]} / ${colors[1]}`)
    await close()
  }
  const c = account('C')
  const htmlName = 'An <b>& "Bình"</b>'
  const firstDay = 'CURRENT_DATE - INTERVAL 40 DAY'
  sql(Array.from({ length: 12 }, (_, i) => {
    const days = i === 11 ? 0 : 12 - Math.max(i, 1)
    const total = i % 2 ? 200000 : 100000
    const date = `CURRENT_DATE - INTERVAL ${13 - Math.max(i, 1)} DAY`
    return `INSERT INTO customers (user_id,code,name,next_contact_at,customer_type) VALUES
      (${c.uid},'KH${String(i + 1).padStart(5, '0')}','${i === 0 ? htmlName : 'Khách ' + (i + 1)}',CURRENT_DATE - INTERVAL ${days} DAY,2);
      SET @cid=LAST_INSERT_ID();
      INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
      VALUES (${c.uid},@cid,'DH${String(i + 1).padStart(6, '0')}',${date},'Sổ tay',1,${total},${total},${1 + i % 2},${i % 2 ? 50000 : 0});
      ${i === 1 ? '' : `INSERT INTO customer_activities (user_id,customer_id,activity_type,activity_at,content,next_contact_at) VALUES
      (${c.uid},@cid,1,${firstDay},'Trước',NULL),(${c.uid},@cid,5,${firstDay},'Sau',CURRENT_DATE - INTERVAL ${days} DAY);`}`
  }).join('\n'))
  const view = await login(c.uid, c.email)
  const { page, data } = view
  assert.deepEqual([data.due_count, data.overdue_count, data.debt_count, data.debt], [12, 11, 12, '1500000'])
  assert.equal(data.orders.reduce((sum, o) => sum + BigInt(o.remaining), 0n), 1250000n)
  assert.deepEqual(data.customers.slice(0, 2).map(row => row.activity_type), [5, null])
  assert.equal(await page.locator('.reminder-section b').count(), 0)
  await expect(page.locator('.reminder-section').getByText(htmlName, { exact: true })).toHaveCount(2)
  check(`C 12/11/12/1500000, 10 đầu 1250000. KH [${ids(data.customers)}] đơn [${ids(data.orders)}]. Trùng giờ, thiếu lịch sử, HTML nguyên văn`)
  for (const width of [1440, 1024, 768, 390, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang ' + width)
    const count = await page.locator('.reminder-section td[data-label]').count()
    assert.equal(count, 100)
    if (width === 375) {
      assert.ok(await page.locator('.reminder-section td').evaluateAll(cells => cells.every(el =>
        getComputedStyle(el, '::before').content.includes(el.dataset.label))))
      await view.shot('c-mobile')
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  check('C 1440/1024/768/390/375 không tràn, 100 ô có nhãn trên mobile')
  await lists(view, c.uid, sql, api)
  await view.close()
  await verify()
  const e = account('DE')
  const customerId = Number(sql(`INSERT INTO customers (user_id,code,name,customer_type) VALUES
    (${e.uid},'KH00001','Khách thử nghiệm',2); SELECT LAST_INSERT_ID()`))
  const orderId = Number(sql(`INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount) VALUES
    (${e.uid},${customerId},'DH000001',CURRENT_DATE - INTERVAL 15 MONTH,'Bút',2,100000,200000,2,50000),
    (${e.uid},${customerId},'DH000002',CURRENT_DATE,'Vở',1,300000,300000,3,300000),
    (${e.uid},${customerId},'DH000003',CURRENT_DATE,'Sổ',1,90000,90000,4,0); SELECT LAST_INSERT_ID()`))
  const flow = await login(e.uid, e.email)
  assert.deepEqual(reconcile(e.uid, flow.data).at(-1), '2\t500000\t350000\t150000')
  await require('./no48-flows.cjs')({ ...flow, displayDate, sql, check, api, uid: e.uid, customerId, orderId, today })
  await flow.close()
  await verify()
  const big = account('XL')
  sql(`INSERT INTO customers (user_id,code,name,customer_type) VALUES (${big.uid},'KH00001','Đơn giá 0',2);
    SET @cid=LAST_INSERT_ID();
    INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
    VALUES (${big.uid},@cid,'DH000000',CURRENT_DATE,'Tặng',1,0,0,1,0);
    INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
    SELECT ${big.uid},@cid,CONCAT('DH',LPAD(seq,6,'0')),CURRENT_DATE,'Lô',999,999999999,998999999001,1,0 FROM seq_1_to_10001`)
  const xl = await login(big.uid, big.email)
  assert.deepEqual([xl.data.debt_count, xl.data.debt, xl.data.orders[0].remaining], [10002, String(10001n * 998999999001n), '0'])
  await xl.close()
  check(`C+ Nhiều chủ khác tổng: 10002 đơn trạng thái 1, kể cả giá 0, SQL=HTTP=Vue ${xl.data.debt}`)
  await verify()
  await require('./no48-session.cjs')({ browser, web, api, sql, check, shot, password })
  await verify()
  assert.deepEqual(errors, [])
  console.log('OK', checks, 'checks;', 'No11 T4')
}

async function lists({ page, data, home, shot }, uid, sql, api) {
  const nav = page.locator('#navigation')
  const next = page.getByRole('button', { name: 'Sau', exact: true })
  const size = page.getByLabel('Dòng mỗi trang')
  const care = page.getByRole('checkbox', { name: 'Cần chăm sóc' })
  const link = block => page.locator(`.reminder-${block} header a`)
  const allIds = field => sql(`SELECT id FROM ${field} WHERE user_id=${uid} ORDER BY id DESC`).split('\n').map(Number)
  const list = async (kind, action, preset, number = 1, perPage = 10, total = 12, outstanding = data.debt) => {
    const [res] = await Promise.all([page.waitForResponse(r => r.url().startsWith(`${api}/${kind}.php?`) && r.request().method() === 'GET'), action()])
    const q = new URL(res.url()).searchParams
    assert.equal(q.has('user_id'), false)
    assert.equal(res.status(), 200)
    const result = (await res.json()).data
    assert.deepEqual([result.total, result.page, result.per_page], [total, number, perPage])
    if (kind === 'customers') {
      assert.equal(q.get('needs_care'), preset ? '1' : null)
      await expect(care).toBeChecked({ checked: preset })
    } else {
      assert.deepEqual(q.getAll('payment_status[]'), preset ? ['1', '2'] : [])
      assert.equal(result.totals.outstanding, outstanding)
      assert.equal(await page.locator('.choices input:checked').count(), preset ? 2 : 0)
      for (const name of ['Chưa thanh toán', 'Thanh toán một phần']) {
        await expect(page.getByRole('checkbox', { name, exact: true })).toBeChecked({ checked: preset })
      }
      await expect(page.locator('.order-totals dd').last()).toHaveText(vn(outstanding))
    }
    const rows = page.locator('main tbody tr')
    await expect(rows).toHaveCount(result.items.length)
    const prefix = kind === 'customers' ? '#customer?id=' : '#orders/edit?id='
    assert.deepEqual(await rows.locator('a:first-child').evaluateAll((links, prefix) => links.filter(a =>
      a.hash.startsWith(prefix) && !a.closest('.row-actions')).map(a => Number(a.hash.split('=')[1])), prefix), ids(result.items))
    return ids(result.items)
  }
  const customers = (...args) => list('customers', ...args)
  const orders = (...args) => list('orders', ...args)
  if (uid === 1) {
    const full = await customers(() => link('customers').click(), true, 1, 10, data.due_count)
    if (data.due_count > 10) full.push(...await customers(() => next.click(), true, 2, 10, data.due_count))
    const due = sql(`SELECT id FROM customers WHERE user_id=1 AND DATE(next_contact_at) <= CURRENT_DATE ORDER BY id`)
    assert.deepEqual(full.sort((a, b) => a - b), due.split('\n').map(Number))
    await customers(() => nav.locator('[href="#customers"]').click(), false, 1, 10, 24)
    await home()
    check(`A U1 No6 ${full.length}/24 đúng ID toàn tập và GET đầu, menu trả 24`)
    const debt = await orders(() => link('orders').click(), true, 1, 10, data.debt_count)
    for (const number of [2, 3]) debt.push(...await orders(() => next.click(), true, number, 10, data.debt_count))
    const actual = sql(`SELECT id FROM orders WHERE user_id=1 AND payment_status IN (1,2) ORDER BY order_date DESC,id DESC`)
    assert.deepEqual(debt, actual.split('\n').map(Number))
    assert.deepEqual(debt.slice(-10).reverse(), ids(data.orders))
    await shot('no11-seed')
    await orders(() => page.getByRole('button', { name: 'Bỏ lọc' }).click(), false, 1, 10, 48)
    await home()
    check(`A U1 No11 24/48, 10+10+4 [${debt}], 5400000, bỏ lọc 48`)
    return
  }
  await link('customers').focus()
  const first = await customers(() => page.keyboard.press('Enter'), true)
  assert.equal(new URL(page.url()).hash, careHash)
  await shot('c-no6')
  const second = await customers(() => next.click(), true, 2)
  assert.deepEqual(first.concat(second), allIds('customers'))
  assert.deepEqual(await customers(() => size.selectOption('20'), true, 1, 20), first.concat(second))
  await care.uncheck()
  await customers(() => page.getByRole('button', { name: 'Tìm kiếm' }).click(), false, 1, 20)
  await customers(() => nav.locator('[href="#customers"]').click(), false)
  await customers(() => page.goBack(), true)
  await customers(() => page.reload(), true)
  check(`C No6 Enter → GET needs_care=1, mặc định 10 + trang 2 [${second}], 20, bỏ chọn, menu không lọc, Back & F5`)
  await home()
  const front = await orders(() => link('orders').click(), true)
  assert.equal(new URL(page.url()).hash, debtHash)
  await shot('no11-loc')
  const back = await orders(() => next.click(), true, 2)
  assert.deepEqual([...front, ...back], allIds('orders'))
  assert.deepEqual([...front, ...back].reverse().slice(0, 10), ids(data.orders))
  await shot('no11-trang-2')
  assert.deepEqual(await orders(() => size.selectOption('20'), true, 1, 20), [...front, ...back])
  await orders(() => page.getByRole('button', { name: 'Bỏ lọc' }).click(), false, 1, 20)
  await orders(() => nav.locator('[href="#orders"]').click(), false)
  await orders(() => page.goBack(), true)
  await orders(() => page.reload(), true)
  check(`C No11 1+2 ngay GET đầu, SQL=${[...front, ...back]}, 10/20, Bỏ lọc, menu, Back/F5, tổng ${data.debt}`)
  const row = page.locator('main tbody tr').first()
  await row.getByRole('link', { name: 'Sửa', exact: true }).click()
  await expect(page.locator('#product_name')).toBeVisible()
  assert.equal(new URL(page.url()).hash, '#orders/edit?id=' + front[0])
  await orders(() => page.goBack(), true)
  page.once('dialog', dialog => dialog.accept())
  const [del] = await Promise.all([
    page.waitForResponse(r => r.request().method() === 'DELETE' && r.url() === api + '/orders.php'),
    orders(() => row.getByRole('button', { name: 'Xóa' }).click(), true, 1, 10, 11, '1350000'),
  ])
  assert.equal(del.status(), 200)
  assert.ok(await del.request().headerValue('x-csrf-token'))
  const after = await home()
  assert.deepEqual([after.debt_count, after.debt], [11, '1350000'])
  assert.equal(sql(`SELECT COUNT(*) FROM orders WHERE id=${front[0]} AND user_id=${uid}`), '0')
  check(`C No11 Sửa ID ${front[0]} → Back → DELETE CSRF 200, Home/SQL 11 đơn, nợ 1350000`)
}

isolated(run).catch(error => { console.error(error.stack); process.exitCode = 1 })
