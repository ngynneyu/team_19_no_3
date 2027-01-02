// CLI only. Each run owns one disposable MariaDB instance and two PHP processes.
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const { spawn, execFileSync } = require('node:child_process')
const { setTimeout: wait } = require('node:timers/promises')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'no35-'))
const data = path.join(tmp, 'data')
const bin = process.env.MARIADB_BIN || 'D:/xampp/mysql/bin'
const no40 = process.env.NO40 === '1'
const no39 = process.env.NO39 === '1'
const withT2 = no39 && process.env.NO39_T2 === '1'
const host = no40 || no39 || process.env.NO35_IPV4 === '1' ? '127.0.0.1' : 'localhost'
const bind = host === 'localhost' ? '[::1]' : host
const web = 'http://' + host + ':5173/'
const ports = [withT2 ? 8000 : 18351, 18352]
const api = 'http://' + host + ':' + ports[0] + '/app/controller/'
const workers = []
let browser,
  checks = 0
function run(exe, args, input) {
  return execFileSync(exe, args, {
    input,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
    .trim()
    .replaceAll('\r\n', '\n')
}
function start(exe, ...args) {
  const child = spawn(exe, args, { windowsHide: true, stdio: 'ignore' })
  workers.push(child)
  return child
}
const cli = [
  '--no-defaults',
  '-h127.0.0.1',
  '-P33355',
  '-uroot',
  '-BN',
  '--raw',
  '--default-character-set=utf8mb4',
]
const sql = (q) => run(bin + '/mysql.exe', [...cli, '--abort-source-on-error', 'test35'], q)
function pass(label) {
  console.log('PASS', ++checks, label)
}

// Simulate an HTML response from an intermediary, not a JSON error from PHP.
async function htmlFailure(page, pattern, status, buttonName) {
  const headers = { 'Access-Control-Allow-Origin': web.slice(0, -1), 'Access-Control-Allow-Credentials': 'true' }
  const formUrl = page.url()
  await page.route(pattern, r => r.fulfill({
    status, headers, contentType: 'text/html', body: '<h1>Unavailable</h1>',
  }), { times: 1 })
  const [response] = await Promise.all([
    page.waitForResponse(pattern),
    page.getByRole('button', { name: buttonName, exact: true }).click(),
  ])
  assert.equal(response.status(), status)
  await response.finished()
  await page.locator('fieldset:enabled, main > section > button').first().waitFor()
  assert.equal(page.url(), formUrl)
  assert.equal(await page.locator('#identifier').count(), 0)
}

async function setup() {
  run(bin + '/mysql_install_db.exe', ['--datadir=' + data])
  const maria = start(
    bin + '/mysqld.exe',
    '--no-defaults',
    '--datadir=' + data,
    '--port=33355',
    '--bind-address=127.0.0.1',
    '--default-time-zone=+07:00',
  )
  for (let i = 0; i < 40; i++) {
    try {
      const dir = run(bin + '/mysql.exe', cli, 'SELECT @@datadir')
      assert.equal(path.resolve(dir), data)
      break
    } catch (e) {
      if (i === 39) throw e
      await wait(150)
    }
  }
  assert.equal(maria.exitCode, null)
  assert.equal(run(bin + '/mysql.exe', cli, 'SELECT @@port,@@foreign_key_checks'), '33355\t1')
  const root = path.join(tmp, 'api')
  const app = path.join(root, 'app')
  fs.cpSync('final-api/app', app, { recursive: true })
  const config = path.join(app, 'common/db.php')
  const original = fs.readFileSync(config, 'utf8')
  assert.ok(original.includes("'name' => 'final_course'") && original.includes("'port' => 3306"))
  const configure = (name) =>
    fs.writeFileSync(config, original.replace('3306', '33355').replace('final_course', name))
  configure('information_schema')
  fs.writeFileSync(
    path.join(root, 'marker.php'),
    `<?php
    require __DIR__.'/app/common/db.php';
    if (!is_dir(session_save_path())) exit('[]');
    $info = db()->query('SELECT @@datadir, DATABASE(), @@port, @@foreign_key_checks')->fetch(PDO::FETCH_NUM);
    echo json_encode([...$info, PHP_VERSION, date_default_timezone_get()]);`,
  )
  for (const port of ports)
    start(
      'php',
      // The temporary db.php switches databases immediately after the first marker check.
      '-d', 'opcache.enable=0', '-d', 'date.timezone=Asia/Ho_Chi_Minh',
      '-d',
      'session.save_path="' + tmp.replaceAll('\\', '/') + '"',
      '-S',
      bind + ':' + port,
      '-t',
      root,
    )
  async function verify(name) {
    for (const port of ports) {
      // Windows can take longer than 500 ms to bind on cold start.
      // Only retry a refused connection. Never retry a response from the wrong DB.
      const url = 'http://' + bind + ':' + port + '/marker.php'
      let response
      for (let attempt = 0; ; attempt++) {
        try {
          response = await fetch(url, { signal: AbortSignal.timeout(5000) })
          break
        } catch (error) {
          if (error.cause?.code !== 'ECONNREFUSED' || attempt >= 40) throw error
          await wait(250)
        }
      }
      assert.equal(response.status, 200)
      const marker = await response.json()
      assert.equal(path.resolve(marker[0]), data)
      assert.equal(marker[1], name)
      assert.equal(Number(marker[2]), 33355)
      assert.equal(Number(marker[3]), 1)
      if (no40) {
        assert.equal(marker[5], 'Asia/Ho_Chi_Minh')
        console.log('PHP', port, marker[4], marker[5], name, 'DB 33355 FK 1')
      }
    }
  }
  await verify('information_schema')
  run(bin + '/mysql.exe', cli, 'CREATE DATABASE test35 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
  configure('test35')
  assert.equal(path.resolve(sql('SELECT @@datadir')), data)
  assert.equal(sql('SELECT DATABASE(),@@port,@@foreign_key_checks'), 'test35\t33355\t1')
  await verify('test35')
  pass('CLI + both PHP workers match random datadir and test35, ' + sql('SELECT VERSION()'))
  assert.equal(sql('SHOW TABLES'), '')
  assert.equal(sql('SELECT @@foreign_key_checks'), '1')
  if (no40) {
    assert.ok(!no39 && !process.env.NO37, 'Run NO40 separately')
    require('./no40/database.cjs').prepare(sql, run(bin + '/mysql.exe', ['--no-defaults', '--version']))
  }
  for (const [file, expected] of [
    ['01_admins_users'], ['02_customers'], ['tests/02_customers.test', '3\t2\t1\t3\t0'],
    ['03_orders_activities'], ['tests/03_orders_activities.test', 'PASS\t6\t1\t5\t1\t15'],
    ['tests/04_integration.test', 'PASS\t12\t5\t14\t8'],
  ]) {
    const rows = sql('SOURCE database/' + file + '.sql\n')
    if (expected) assert.ok(rows.split('\n').includes(expected), file)
    console.log('SQL OK', file, expected || '')
  }
  if (no40) require('./no40/database.cjs').check(sql)
  if (!no39 && !no40) sql(
    "INSERT INTO users (email,password,name,avatar,status,activation_token) SELECT 'empty@example.test',password,'Empty','',1,'empty' FROM users WHERE id=1",
  )
  process.env.VITE_API_BASE_URL = api
  if (withT2) {
    execFileSync('pwsh', ['-NoProfile', '-Command', 'npm --prefix tests run test:t2; exit $LASTEXITCODE'],
      { stdio: 'inherit', windowsHide: true })
    await verify('test35')
  }
  execFileSync(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'build', '--outDir', path.join(tmp, 'vue')],
    { cwd: 'final-frontend', windowsHide: true },
  )
  fs.writeFileSync(path.join(tmp, 'vue', 'test-id.txt'), path.basename(tmp))
  const vue = start('php', '-S', bind + ':5173', '-t', path.join(tmp, 'vue'))
  browser = await chromium.launch({ headless: false, executablePath: process.env.PW_EXECUTABLE_PATH,
    args: host === 'localhost' ? ['--host-resolver-rules=MAP localhost [::1]'] : [] })
  assert.equal(vue.exitCode, null)
}
async function cleanup() {
  await browser?.close().catch(() => {})
  for (const proc of workers.reverse()) {
    if (proc.exitCode === null && !proc.signalCode) {
      const ended = new Promise((resolve) => proc.once('exit', resolve))
      proc.kill()
      await ended
    }
  }
  assert.equal(path.dirname(tmp), os.tmpdir())
  assert.match(path.basename(tmp), /^no35-[a-zA-Z0-9]+$/)
  fs.rmSync(tmp, { recursive: true, maxRetries: 5, retryDelay: 200 })
  console.log('Removed private instance, sessions and test build')
}
setup()
  .then(test)
  .catch((e) => {
    console.error(e.stack)
    process.exitCode = 1
  })
  .finally(cleanup)
async function test() {
  const page = await (await browser.newContext()).newPage()
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => console.error(e.message))
  const get = (selector) => page.locator(selector)
  const button = (name) => page.getByRole('button', { name, exact: true }).click()
  const see = (text) => page.getByText(text, { exact: false }).first().waitFor()
  const goto = async (hash) => {
    await page.goto(web + '#' + hash)
  }
  const value = (key) => get('#' + key).inputValue()
  const fill = (key, v) => get('#' + key).fill(String(v))
  const password = fs.readFileSync('database/01_admins_users.sql', 'utf8').match(/local: (\S+)/)[1]
  const user = (n) => 'user0' + n + '@example.test'
  const endpoint = api + 'order-create.php'
  async function http(ctx, url, body, token, status = 200) {
    const response = await ctx.request.fetch(url, {
      method: body ? 'POST' : 'GET',
      data: body,
      headers: token ? { 'X-CSRF-Token': token } : {},
    })
    const json = await response.json()
    assert.equal(response.status(), status, url + ' ' + response.status() + ' ' + json.message)
    assert.equal(json.code, status)
    assert.equal(json.success, status < 400)
    return json
  }
  const login = (ctx, identifier) => http(ctx, api + 'login.php', { identifier, password })
  const ctx = page.context()
  await page.goto(web + 'test-id.txt')
  assert.equal(await get('body').innerText(), path.basename(tmp))
  if (no40) {
    await require('./no40/index.cjs')({ browser, web, api, sql, login, password })
    return
  }
  if (no39) {
    await require(path.resolve('tests/no39.cjs'))({ browser, page, web, api, sql, pass, login, user, password })
    console.log(checks + '/' + checks + ' passed, Chromium ' + browser.version())
    return
  }
  await goto('home')
  await fill('identifier', user(1))
  await fill('password', password)
  await button('Đăng nhập')
  await page.getByText('Đăng nhập thành công.').waitFor()
  await goto('customers/new')
  await fill('customer-name', 'Lead No35')
  await fill('customer-email', 'no35@example.test')
  await button('Xác nhận')
  await button('Đăng ký')
  await see('thành công khách hàng')
  const lead = Number(sql("SELECT id FROM customers WHERE name='Lead No35' AND user_id=1"))
  assert.ok(lead)
  const state = () => sql('SELECT customer_type,converted_at FROM customers WHERE id=' + lead)
  const count = () => sql('SELECT COUNT(*) FROM orders WHERE customer_id=' + lead)
  assert.equal(state(), '1\tNULL')
  pass('Vue No7 Lead 1 NULL')
  await goto('orders')
  await page.getByText('Tạo đơn hàng', { exact: true }).click()
  const today = sql('SELECT CURRENT_DATE')
  await see('Thành tiền tối đa 999.999.999.999 đồng.')
  assert.equal(await value('order_date'), today.split('-').reverse().join('-'))
  assert.equal(await get('#navigation a[aria-current="page"]').getAttribute('href'), '#orders')
  assert.equal(await get('.breadcrumb strong').innerText(), 'Đơn hàng')
  assert.equal(await value('customer_id'), '')
  assert.equal(await value('payment_status'), '1')
  assert.equal(await get('#paid_amount').count(), 0)
  await button('Xác nhận')
  await see('Hãy chọn khách hàng.')
  await see('Hãy nhập tên sản phẩm.')
  pass('No11 → No12 sidebar, breadcrumb, defaults, required errors, total limit hint')
  await goto('orders/new?customer_id=25')
  await see('Khách hàng không hợp lệ.')
  assert.equal(await get('#customer_id').count(), 0)
  pass('foreign URL rejected, no fallback')
  const route = 'orders/new?customer_id=' + lead
  await goto(route)
  await fill('product_name', 'Draft')
  await fill('quantity', '00000000000000001')
  await fill('unit_price', 100000)
  assert.equal(await get('#total_amount').innerText(), '100.000')
  await page.setViewportSize({ width: 375, height: 812 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await button('Xác nhận')
  await see('Sửa lại')
  assert.equal(await get('#total_amount').innerText(), '100.000')
  await page.route(endpoint, (r) => r.continue({
    postData: JSON.stringify({ ...r.request().postDataJSON(), quantity: 2 }),
  }), { times: 1 })
  await button('Đăng ký')
  await see('Vui lòng xác nhận lại')
  assert.equal(await value('product_name'), 'Draft')
  assert.equal(count(), '0')
  await page.setViewportSize({ width: 1280, height: 720 })
  await goto('orders')
  await page.getByText('Tạo đơn hàng', { exact: true }).waitFor()
  let stamp
  for (const [idx, status, qty, price, paid] of [
    [0, 4, 1, 90000, 0],
    [1, 2, 2, 100000, 50000],
    [2, 3, 3, 100000, 300000],
  ]) {
    await goto(route)
    assert.equal(await value('customer_id'), String(lead))
    await fill('product_name', '<b>No35</b>')
    await fill('quantity', qty)
    await fill('unit_price', price)
    await fill('note', 'Ghi chú')
    await get('#payment_status').selectOption(String(status))
    if (status === 2) {
      await fill('paid_amount', 200000)
      await button('Xác nhận')
      await get('fieldset > p[role=alert]').waitFor()
      await fill('paid_amount', paid)
    }
    assert.equal(await get('#total_amount').innerText(), (qty * price).toLocaleString('vi-VN'))
    const before = state()
    await button('Xác nhận')
    await see('Sửa lại')
    assert.equal(await get('fieldset input').count(), 0)
    assert.equal(await get('output b').count(), 0)
    assert.match(await get('output#customer_id').innerText(), / – Lead No35/)
    assert.equal(count(), String(idx))
    assert.equal(state(), before)
    pass('validate 200 count=' + idx + ' unchanged ' + before)
    await button('Sửa lại')
    assert.equal(await value('note'), 'Ghi chú')
    assert.equal(await value('product_name'), '<b>No35</b>')
    await button('Xác nhận')
    await see('Sửa lại')
    let sent
    await page.route(
      endpoint,
      async (r) => {
        const req = r.request()
        const body = { ...req.postDataJSON(), total_amount: 1, user_id: 2 }
        sent = [body, req.headers()['x-csrf-token']]
        await r.continue({ postData: JSON.stringify(body) })
      },
      { times: 1 },
    )
    await get('button[type=submit]').dblclick()
    await see('Bạn đã đăng ký thành công đơn hàng.')
    assert.equal(count(), String(idx + 1))
    const row = sql(
      'SELECT user_id,order_code,payment_status,total_amount,paid_amount FROM orders WHERE customer_id=' +
        lead +
        ' ORDER BY id DESC LIMIT 1',
    )
    assert.equal(row, [1, 'DH0000' + (49 + idx), status, qty * price, paid].join('\t'))
    const after = state()
    if (status === 4) assert.equal(after, '1\tNULL')
    if (status === 2) {
      stamp = after
      assert.match(stamp, /^2\t\d{4}/)
      await wait(1100)
    }
    if (status === 3) assert.equal(after, stamp)
    pass('201 SQL ' + row + ' customer ' + after)
    const replay = await http(ctx, endpoint, ...sent, 201)
    assert.equal(replay.data.order_code, row.split('\t')[1])
    assert.equal(count(), String(idx + 1))
    pass('replay 201, count=' + count())
    await page.getByText('Trở về trang chủ', { exact: true }).click()
    await page.waitForURL('**/#home')
    await page.getByRole('heading', { name: 'Trang chủ Nhân viên', exact: true }).waitFor()
  }
  await goto('orders')
  await get('input[type=search]').first().fill('Lead No35')
  await button('Tìm kiếm')
  await get('tbody tr').nth(2).waitFor()
  assert.equal(await get('tbody tr').count(), 3)
  for (const n of [49, 50, 51]) await see('DH0000' + n)
  pass('Vue No11 3 rows DH000049..51')
  const base = {
    customer_id: lead,
    product_name: 'No35',
    order_date: today,
    quantity: 2,
    unit_price: 100000,
    payment_status: 1,
    paid_amount: 999,
    note: '',
  }
  await goto(route)
  await fill('product_name', 'No35')
  await fill('quantity', 2)
  await fill('unit_price', 100000)
  async function validate(label, patch, field) {
    await page.route(
      endpoint,
      (r) => r.continue({ postData: JSON.stringify({ ...r.request().postDataJSON(), ...patch }) }),
      { times: 1 },
    )
    const result = page.waitForResponse((r) => r.url() === endpoint && r.request().method() === 'POST')
    await button('Xác nhận')
    const res = await result
    const json = await res.json()
    assert.equal(res.status(), field ? 422 : 200, label)
    if (field) {
      assert.ok(json.errors[field], label)
      await see(json.errors[field])
      if (field === 'form') await get('fieldset > p[role=alert]').waitFor()
    } else {
      assert.equal(json.data.total_amount, (patch.quantity ?? 2) * (patch.unit_price ?? 100000))
      await button('Sửa lại')
    }
    pass(label + ' ' + res.status() + (field ? ' ' + field : ''))
  }
  for (const [key, values] of Object.entries({
    customer_id: ['', 25, 999999],
    order_date: ['', '2026-02-29', '2026-2-01', sql('SELECT CURRENT_DATE + INTERVAL 1 DAY')],
    product_name: ['   ', 'ế'.repeat(201)],
    note: ['ộ'.repeat(1001)],
    quantity: ['', 0, 100001, 1.5, '1e2'],
    unit_price: ['', -1, 1000000001, '1.1'],
    payment_status: ['', 0, 5, true],
  }))
    for (const v of values)
      await validate(
        key + '=' + (String(v).length > 30 ? String(v).length + ' chars' : JSON.stringify(v)),
        { [key]: v },
        key,
      )
  for (const [label, patch] of [
    ['200 / 1000 chars', { product_name: 'ế'.repeat(200), note: 'ộ'.repeat(1000) }],
    ['100000 × 0', { quantity: 100000, unit_price: 0 }],
    ['1 × 1 billion', { quantity: 1, unit_price: 1000000000 }],
    ['max 999999999999', { quantity: 1001, unit_price: 999000999 }],
  ])
    await validate(label, patch)
  await validate('1000 × 1 billion', { quantity: 1000, unit_price: 1000000000 }, 'form')
  await get('#payment_status').selectOption('2')
  for (const paid_amount of ['', 0, 1.5, 200000, 200001])
    await validate(
      'partial ' + paid_amount,
      { paid_amount },
      [0, 200000, 200001].includes(paid_amount) ? 'form' : 'paid_amount',
    )
  await validate('partial zero total', { unit_price: 0, paid_amount: 1 }, 'form')
  assert.equal(count(), '3')
  const open = async (c = ctx, url = endpoint) => (await http(c, url)).data
  const post = (c, f, action, fields, status = 200, url = endpoint) =>
    http(c, url, { ...fields, action, form_id: f.form_id }, f.csrf_token, status)
  const f = await open()
  assert.deepEqual(
    f.customers.map((c) => c.id),
    sql('SELECT id FROM customers WHERE user_id=1 ORDER BY name,id').split('\n').map(Number),
  )
  pass('GET scoped + sorted')
  await post(ctx, f, 'validate', base)
  for (const [key, v] of [
    ['quantity', 0],
    ['customer_id', 25],
    ['order_date', '2025-02-29'],
    ['payment_status', 8],
  ]) {
    const res = await post(ctx, f, 'create', { ...base, [key]: v }, 422)
    assert.ok(res.errors[key])
    pass('create recheck 422 ' + key)
  }
  await post(ctx, f, 'create', { ...base, quantity: 1 }, 409)
  assert.equal(count(), '3')
  pass('409 changed valid payload, no new row')
  assert.equal(
    (await http(ctx, endpoint, { ...base, action: 'create', form_id: f.form_id }, null, 403)).errors.reason,
    'invalid_csrf',
  )
  pass('403 invalid_csrf')
  const other = await browser.newContext()
  await login(other, user(2))
  const second = await open(other, endpoint + '?user_id=1&customer_id=25')
  assert.ok(second.customers.every((c) => c.id >= 25 && c.id <= 48))
  assert.equal(second.customers.find((c) => c.id === 25).code, f.customers.find((c) => c.id === 1).code)
  await http(other, endpoint + '?customer_id=1', null, null, 422)
  await post(other, second, 'validate', { ...base, user_id: 1 }, 422)
  const own = { ...base, user_id: 1, customer_id: 25, payment_status: 3, total_amount: 1 }
  await post(other, second, 'validate', own)
  await post(other, second, 'create', own, 201)
  assert.equal(
    sql("SELECT user_id,total_amount,paid_amount FROM orders WHERE order_code='DH000049' ORDER BY user_id"),
    '1\t90000\t0\n2\t200000\t200000',
  )
  pass('KT-02 KH00001 and DH000049 isolated, 3 paid 200000')
  const extra = async (name) =>
    Number(
      sql(
        "INSERT INTO customers (user_id,code,name,customer_type) VALUES (1,'" +
          name +
          "','" +
          name +
          "',1); SELECT LAST_INSERT_ID()",
      ),
    )
  const gone = await extra('GONE')
  const deleted = { ...base, customer_id: gone }
  await post(ctx, f, 'validate', deleted)
  sql('DELETE FROM customers WHERE id=' + gone + ' AND user_id=1')
  assert.ok((await post(ctx, f, 'create', deleted, 422)).errors.customer_id)
  assert.equal(sql('SELECT COUNT(*) FROM orders WHERE customer_id=' + gone), '0')
  pass('deleted after validate 422, SQL 0')
  const fail = await extra('FAIL')
  const bad = { ...base, customer_id: fail }
  sql(
    "DELIMITER $\nCREATE TRIGGER fail35 BEFORE UPDATE ON customers FOR EACH ROW IF OLD.code='FAIL' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test'; END IF$\nDELIMITER ;",
  )
  await post(ctx, f, 'validate', bad)
  await post(ctx, f, 'create', bad, 500)
  assert.equal(
    sql(
      'SELECT customer_type,converted_at,(SELECT COUNT(*) FROM orders WHERE customer_id=' +
        fail +
        ') FROM customers WHERE id=' +
        fail,
    ),
    '1\tNULL\t0',
  )
  pass('conversion failure 500 rollback 1 NULL 0')
  sql(
    "DELIMITER $\nCREATE TRIGGER reject35 BEFORE INSERT ON orders FOR EACH ROW IF NEW.product_name='Reject' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test'; END IF$\nDELIMITER ;",
  )
  await post(ctx, f, 'validate', { ...bad, product_name: 'Reject' })
  await post(ctx, f, 'create', { ...bad, product_name: 'Reject' }, 500)
  assert.equal(
    sql(
      'SELECT customer_type,converted_at,(SELECT COUNT(*) FROM orders WHERE customer_id=' +
        fail +
        ') FROM customers WHERE id=' +
        fail,
    ),
    '1\tNULL\t0',
  )
  pass('insert failure 500 rollback 1 NULL 0')
  const parallel = await browser.newContext()
  await login(parallel, user(1))
  const url2 = endpoint.replace('18351', '18352')
  const g = await open(parallel, url2)
  assert.ok(f.form_id !== g.form_id && f.csrf_token !== g.csrf_token)
  await http(parallel, url2 + '?form_id=' + f.form_id, null, null, 409)
  assert.equal((await http(ctx, endpoint + '?form_id=' + f.form_id)).data.csrf_token, f.csrf_token)
  pass('only the original session can resume the order form')
  const twin = { ...base, product_name: 'Twin' }
  await post(ctx, f, 'validate', twin)
  await post(parallel, g, 'validate', twin, 200, url2)
  sql(
    "DELIMITER $$\nCREATE TRIGGER delay35 BEFORE INSERT ON orders FOR EACH ROW IF NEW.product_name='Twin' THEN DO SLEEP(1.5); END IF$$\nDELIMITER ;",
  )
  const startTime = Date.now()
  const create = (c, form, url) =>
    post(c, form, 'create', twin, 201, url).then((r) => [r.data.order_code, Date.now() - startTime])
  const first = create(ctx, f, endpoint)
  await wait(150)
  const t2 = Date.now() - startTime
  const next = create(parallel, g, url2)
  await wait(350)
  const sampledAt = Date.now() - startTime
  const locks = sql(
    "SELECT ID,STATE,INFO FROM information_schema.PROCESSLIST WHERE DB='test35' AND ID<>CONNECTION_ID() AND INFO IS NOT NULL ORDER BY ID",
  )
  const saved = await Promise.all([first, next])
  console.log('PROCESSLIST at +' + sampledAt + 'ms', locks, 'POST start ms 0 / ' + t2 + ' end', saved)
  assert.match(locks, /sleep/i)
  assert.match(locks, /FOR UPDATE/i)
  assert.deepEqual(saved.map((r) => r[0]).sort(), ['DH000052', 'DH000053'])
  assert.equal(
    sql(
      "SELECT COUNT(*) FROM orders WHERE user_id=1 AND product_name='Twin' AND paid_amount=0 AND total_amount=200000",
    ),
    '2',
  )
  pass('two workers two sessions same user same fields, 1 paid 0')
  const top = { ...base, quantity: 1001, unit_price: 999000999, payment_status: 3 }
  const h = await open()
  await post(ctx, h, 'validate', top)
  const topResult = await post(ctx, h, 'create', top, 201)
  assert.equal(
    sql('SELECT total_amount,paid_amount FROM orders WHERE id=' + topResult.data.id),
    '999999999999\t999999999999',
  )
  pass('ceiling persisted 999999999999')
  async function denied(c, reason, label) {
    for (const body of [null, { action: 'create' }])
      assert.equal((await http(c, endpoint, body, null, 403)).errors.reason, reason)
    pass(label + ' GET + POST 403 ' + reason)
  }
  const guest = await browser.newContext()
  await denied(guest, 'session_required', 'guest')
  await login(guest, 'admin001')
  await denied(guest, 'wrong_role', 'admin')
  await http(parallel, api + 'logout.php', {})
  await denied(parallel, 'session_required', 'logout')
  sql('UPDATE users SET status=2 WHERE id=2')
  await denied(other, 'session_required', 'locked')
  sql('UPDATE users SET status=1 WHERE id=2')
  await goto(route)
  await fill('product_name', 'DraftA')
  await page.reload()
  assert.equal(await value('product_name'), '')
  assert.equal(await value('customer_id'), String(lead))
  pass('F5 clean draft')
  await page.route(endpoint, (r) => r.abort(), { times: 1 })
  await goto('orders/new')
  await see('Không thể hoàn tất yêu cầu.')
  await page.route(endpoint, async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    json.data.csrf_token = 'stale'
    await route.fulfill({ response, json })
  }, { times: 1 })
  await button('Thử lại')
  assert.equal(await value('customer_id'), '')
  pass('network error and retry')
  await get('#customer_id').selectOption(String(lead))
  await fill('product_name', 'Retry')
  await fill('quantity', 1)
  await fill('unit_price', 0)
  await page.route(endpoint + '?form_id=*', (route) => route.abort(), { times: 1 })
  await button('Xác nhận')
  await see('Chưa thể kiểm tra lại biểu mẫu')
  assert.equal(await get('#product_name').count(), 0)
  await button('Thử lại')
  await see('Đã giữ bản nháp')
  assert.equal(await value('product_name'), 'Retry')
  assert.equal(await value('customer_id'), String(lead))
  assert.equal(sql("SELECT COUNT(*) FROM orders WHERE product_name='Retry'"), '0')
  pass('invalid_csrf on validate, network failure, retry restores draft without writing')
  for (const status of [403, 409, 422]) {
    await htmlFailure(page, endpoint, status, 'Xác nhận')
    await see('Không thể hoàn tất yêu cầu.')
    assert.equal(await value('product_name'), 'Retry')
    assert.equal(await value('customer_id'), String(lead))
    assert.equal(sql("SELECT COUNT(*) FROM orders WHERE product_name='Retry' AND user_id=1"), '0')
  }
  await button('Xác nhận')
  await see('Sửa lại')
  for (const status of [403, 409, 422]) {
    await htmlFailure(page, endpoint, status, 'Đăng ký')
    await see('Không thể hoàn tất yêu cầu.')
    assert.equal(await get('output#product_name').textContent(), 'Retry')
    assert.equal(sql("SELECT COUNT(*) FROM orders WHERE product_name='Retry' AND user_id=1"), '0')
  }
  await page.route(
    endpoint,
    async (r) => {
      await r.fetch()
      await r.abort()
    },
    { times: 1 },
  )
  await button('Đăng ký')
  await see('Không thể hoàn tất yêu cầu.')
  await page.route(endpoint, (route) => route.continue({
    headers: { ...route.request().headers(), 'x-csrf-token': 'stale' },
  }), { times: 1 })
  await button('Đăng ký')
  await see('Đã giữ bản nháp')
  await see('Sửa lại')
  pass('invalid_csrf after lost receipt keeps confirmation and original form')
  await button('Đăng ký')
  await see('Bạn đã đăng ký thành công đơn hàng.')
  assert.equal(
    sql("SELECT COUNT(*) FROM orders WHERE product_name='Retry' AND user_id=1 AND total_amount=0"),
    '1',
  )
  pass('HTML 403/409/422 on validate and create, lost create response, Vue retry, SQL count 1')
  const tab = await ctx.newPage()
  await tab.goto(web)
  await tab.locator('header').first().waitFor({ timeout: 4500 })
  let release, ready
  const held = new Promise((resolve) => (release = resolve))
  const captured = new Promise((resolve) => (ready = resolve))
  await page.route(
    endpoint + '?customer_id=' + lead,
    async (r) => {
      const res = await r.fetch()
      ready()
      await held
      await r.fulfill({ response: res }).catch(() => {})
    },
    { times: 1 },
  )
  await goto(route)
  await see('Đang tải khách hàng')
  await Promise.race([
    captured,
    wait(3500).then(() => {
      throw Error('response not held')
    }),
  ])
  await http(ctx, api + 'logout.php', {})
  await tab.reload()
  tab.setDefaultTimeout(5000)
  await tab.fill('#identifier', 'empty@example.test')
  await tab.fill('#password', password)
  await tab.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await see('Khách hàng không hợp lệ.')
  release()
  await wait(300)
  assert.equal(await get('#customer_id').count(), 0)
  await goto('orders/new')
  await see('Chưa có khách hàng.')
  await page.reload()
  await see('Chưa có khách hàng.')
  assert.ok(!(await get('body').innerText()).includes('Lead No35'))
  pass('loading, late A response after B login, empty B and reload')
  pass('375px, leading zeros, draft after 409')
  if (process.env.NO37 === '1') {
    await require(path.resolve('tests/no37.cjs'))({
      browser, web, api, sql, http, login, user, password, pass, today, extra, htmlFailure,
    })
  }
  console.log(checks + '/' + checks + ' passed, Chromium ' + browser.version())
}
