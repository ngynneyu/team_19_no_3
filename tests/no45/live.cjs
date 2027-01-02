// Executed by run.cjs only inside its private copy, using the #47 CLI environment.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { chromium, expect } = require('@playwright/test')
const isolated = require('../report-env.cjs')
const { snapshot, dateAt, checkParams } = require('../no50/read.cjs')
const fixtures = require('../no50/fixtures.cjs')
const { alive, canvas, checkCharts, checkResponsive } = require('./charts.cjs')
const { table, check } = require('./check-series.cjs')
const password = fs.readFileSync('database/01_admins_users.sql', 'utf8').match(/local: (\S+)/)[1]
const empty = 'Chưa có dữ liệu trong khoảng thời gian này.'
const display = m => m.slice(5) + '/' + m.slice(0, 4)
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const rows = 'table[aria-labelledby="monthly"] tbody tr'
const top = 'table[aria-labelledby="ranking"] tbody tr'
const ready = page => page.locator('#monthly').waitFor()
async function view(page) {
  await ready(page)
  const cells = (sel, links) => page.locator(sel).evaluateAll((tr, links) => tr.map(row => {
    const result = Array.from(row.cells, c => c.textContent.trim())
    if (links) result.push(row.querySelector('a').getAttribute('href'))
    return result
  }), links)
  await expect(page.locator('[data-kpi]')).toHaveCount(7)
  const cards = await page.locator('[data-kpi]').evaluateAll(els =>
    Object.fromEntries(els.map(el => [el.dataset.kpi, el.querySelector('dd').textContent.trim()])))
  return { cards, rows: await cells(rows, false), top: await cells(top, true),
    empty: await page.getByText(empty, { exact: true }).count() }
}
async function period(page, from, to) {
  await page.locator('#from').fill(display(from))
  await page.locator('#to').fill(display(to))
  await click(page, 'Xem báo cáo')
}
async function test({ api, web, verify, sql }) {
  await verify()
  const today = sql('SELECT CURRENT_DATE')
  const guestSession = await fetch(api + 'session.php')
  assert.equal(guestSession.status, 401)
  console.log('Serving', api, guestSession.headers.get('x-powered-by') || 'version header disabled')
  assert.equal(today, new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()))
  const { user, client, order, month, at } = fixtures({ sql, today, tag: 'test45' })
  const [first, m1, m2, m3, now] = [-11, -3, -2, -1, 0].map(month)
  const endpoint = (from, to) => api + 'report.php?from=' + from + '&to=' + to
  const pattern = api + 'report.php?*'
  const samples = []
  const errors = []
  // #50 needs column names. Use the same private CLI target as report-env, with headers enabled.
  const mysql = path.join(process.env.MARIADB_BIN || 'D:/xampp/mysql/bin', 'mysql.exe')
  const read = (input, headers) => execFileSync(mysql, ['--no-defaults', '--protocol=tcp', '-h127.0.0.1',
    '-P33447', '-uroot', '--abort-source-on-error', '--default-character-set=utf8mb4', '-B', '--raw',
    ...(headers ? [] : ['-N']), 'test47'], { input, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
    .replaceAll('\r\n', '\n').replace(/\n$/, '')
  const marker = 'SELECT @@datadir,DATABASE(),@@foreign_key_checks,@@time_zone'
  assert.equal(read(marker), sql(marker))
  checkParams(read, today)
  const digest = () => createHash('sha256').update(read(
    'SELECT * FROM customers ORDER BY id; SELECT * FROM orders ORDER BY id; SELECT * FROM customer_activities ORDER BY id'
  )).digest('hex')
  const browser = await chromium.launch({ headless: true })
  const evidence = process.env.NO45_EVIDENCE
  console.log('Chromium', browser.version(), 'Playwright', require('playwright/package.json').version, today)
  const context = () => browser.newContext({ viewport: { width: 1440, height: 950 }, hasTouch: true })
  async function http(ctx, url, status = 200, options = {}) {
    const res = await ctx.request.fetch(url, options)
    assert.equal(res.status(), status, url)
    const body = await res.json()
    assert.equal(body.code, status)
    assert.equal(body.success, status === 200)
    return body
  }
  async function login(ctx, account) {
    const token = (await http(ctx, api + 'csrf.php')).data.csrf_token
    await http(ctx, api + 'login.php', 200, { method: 'POST', headers: { 'X-CSRF-Token': token },
      data: { identifier: account.email, password } })
  }
  async function open(account, ctx) {
    ctx ??= await context()
    await login(ctx, account)
    const page = await ctx.newPage()
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(8000)
    await page.goto(web + '#home')
    await page.locator('.reminder-section time').waitFor()
    await expect(page.locator('.reminder-section time')).toHaveAttribute('datetime', today)
    await page.locator('a.menu-card[href="#reports"]').click()
    await ready(page)
    await expect(page.locator('#from')).toHaveValue(display(first))
    await expect(page.locator('#to')).toHaveValue(display(now))
    return page
  }
  async function capture(page, account, id, from, to, expected, shot) {
    await verify()
    const owner = account.id
    const before = digest()
    const ref = snapshot(read, owner, from, to, today)
    const previous = await alive(page)
    const url = endpoint(from, to)
    let calls = 0
    const count = req => { if (req.url().startsWith(api + 'report.php')) calls++ }
    page.on('request', count)
    const [response] = await Promise.all([page.waitForResponse(url), period(page, from, to)])
    assert.equal(response.request().method(), 'GET')
    assert.equal(response.status(), 200)
    assert.equal(response.headers()['access-control-allow-origin'], web.slice(0, -1))
    assert.match(response.headers()['cache-control'], /no-store/)
    const json = await response.json()
    const vue = await view(page)
    page.off('request', count)
    assert.equal(calls, 1)
    const { params, months, top, report, kpi, period_orders: range } = ref
    const sample = { id, owner, from, to, today, sql: { params, opening: kpi.opening, months, kpi: report.kpi, top }, json, vue }
    sample.charts = await checkCharts(page, months)
    assert.ok((await alive(page)).every(id => !previous.includes(id)), 'previous chart survived')
    if (['pair-a', 'long-1', 'seed-1'].includes(id)) await checkResponsive(page, evidence, id)
    const n = check(sample).length
    assert.deepEqual([kpi.new_customers, kpi.converted, kpi.total_customers, kpi.revenue, kpi.paid, kpi.orders, kpi.debt], expected, id)
    const fake = await http(page.context(), url + '&user_id=' + (account.foreign ?? (owner === 1 ? 2 : 1)))
    assert.deepEqual(fake.data, json.data)
    const list = (await http(page.context(), api + 'orders.php?order_date_from=' + from + '-01&order_date_to='
      + dateAt(to, 1, 0) + '&page=1&per_page=10')).data
    assert.deepEqual([list.total, list.totals], [range.total, { revenue: String(kpi.revenue),
      paid: String(kpi.paid), outstanding: String(range.outstanding) }])
    assert.equal(before, digest(), id + ' unexpected database change')
    if (evidence && shot) await page.screenshot({ path: evidence + '/' + shot + '.png', fullPage: true, animations: 'disabled' })
    console.log(id, 'U' + owner, from, to, 'points', n, 'No11 rows', list.total, 'debt', range.outstanding, 'No14', kpi.debt)
    samples.push(sample)
    return sample
  }
  try {
    const guest = await context()
    const denied = await http(guest, endpoint(first, now), 403)
    assert.equal(denied.errors.reason, 'session_required')
    await http(guest, api + 'session.php', 401)
    console.log('Guest report', JSON.stringify(denied), 'session 401')
    await login(guest, { email: 'admin001' })
    const admin = await http(guest, endpoint(first, now), 403)
    assert.equal(admin.errors.reason, 'wrong_role')
    console.log('Admin report', JSON.stringify(admin))
    await guest.close()
    for (const id of [1, 2]) {
      const u = { id, email: 'user0' + id + '@example.test' }
      const p = await open(u)
      const total = [24, 12, 24, 9360000, 3960000, 36, 5400000]
      const seed = await capture(p, u, 'seed-' + id, first, now, total)
      assert.deepEqual(seed.sql.months.map(m => Object.values(m).slice(1)),
        Array.from({ length: 12 }, (_, i) => [2, 1, 2 * (i + 1), 780000, 330000, 3]))
      await capture(p, u, 'long-' + id, month(-23), now, total)
      if (id === 1) {
        const res = await http(p.context(), api + 'report.php', 422)
        assert.deepEqual(Object.keys(res.errors), ['from', 'to'])
        console.log('Missing', JSON.stringify(res))
        await failures(p)
      }
      await p.context().close()
    }
    await verify()
    const makeThree = key => {
      const u = user(key)
      const old = client(u, 1, at(-7))
      client(u, 2, at(-7), null)
      client(u, 3, at(-7), null)
      const d = client(u, 4, at(-6), at(-3))
      client(u, 5, at(-3), null)
      client(u, 6, at(0, 0) + ' 23:59:59', null)
      client(u, 7, at(0))
      for (let i = 1; i <= 4; i++) order(u, old, i, 150000, 3, 150000, 1, at(-6))
      const partial = order(u, d, 5, 100000, 2, 50000, 2, at(-3))
      order(u, d, 6, 300000, 3, 300000, 1, at(0, 0))
      order(u, d, 7, 90000, 4, 0, 1, at(0, 0))
      sql(`INSERT INTO customer_activities(user_id,customer_id,activity_type,activity_at,content)
        VALUES (${u.id},${d},1,'${at(-3)}','M1'),(${u.id},${d},2,'${at(0, 0)}','M3')`)
      return { ...u, old, partial, d }
    }
    const u = makeThree('three')
    const p = await open(u)
    const base = await capture(p, u, 'three', m1, m3, [2, 1, 6, 500000, 350000, 2, 150000], 'three')
    assert.equal(base.sql.opening, 4)
    assert.equal(base.sql.kpi.average, 250000)
    assert.deepEqual(base.sql.months.map(m => Object.values(m).slice(1)),
      [[1, 1, 5, 200000, 50000, 1], [0, 0, 5, 0, 0, 0], [1, 0, 6, 300000, 300000, 1]])
    await capture(p, u, 'debt-only', m2, m2, [0, 0, 5, 0, 0, 0, 150000], 'empty')
    await verify()
    await p.goto(web + '#orders/edit?id=' + u.partial)
    await p.locator('#payment_status').selectOption('3')
    await click(p, 'Xác nhận')
    await click(p, 'Cập nhật')
    await p.getByText(/thành công đơn hàng/).waitFor()
    await p.goto(web + '#reports')
    await ready(p)
    const paid = await capture(p, u, 'paid', m1, m3, [2, 1, 6, 500000, 500000, 2, 0])
    assert.deepEqual(paid.json.data.paid, [200000, 0, 300000])
    await p.context().close()
    await verify()
    const x = makeThree('outside')
    order(x, x.old, 8, 80000, 1, 0, 1, at(0))
    const q = await open(x)
    const extra = await capture(q, x, 'outside', m1, m3, [2, 1, 6, 500000, 350000, 2, 230000])
    assert.deepEqual(extra.sql.months, base.sql.months)
    await q.context().close()
    await verify()
    const edge = user('edge')
    const customer = client(edge, 1, '2023-12-31', '2024-02-29 23:59:59')
    order(edge, customer, 1, 90000, 4, 0, 1, '2024-01-01')
    order(edge, customer, 2, 0, 3, 0, 1, '2024-03-01')
    order(edge, customer, 3, 1, 3, 1, 1, '2024-04-30')
    const edgePage = await open(edge)
    for (const [name, ym, expected] of [
      ['empty', '2023-11', [0, 0, 0, 0, 0, 0, 0]],
      ['new', '2023-12', [1, 0, 1, 0, 0, 0, 0]],
      ['cancelled', '2024-01', [0, 0, 1, 0, 0, 0, 0]],
      ['converted', '2024-02', [0, 1, 1, 0, 0, 0, 0]],
      ['zero', '2024-03', [0, 0, 1, 0, 0, 1, 0]],
      ['one-dong', '2024-04', [0, 0, 1, 1, 1, 1, 0]],
      ['balance', '2024-05', [0, 0, 1, 0, 0, 0, 0]],
    ]) await capture(edgePage, edge, name, ym, ym, expected)
    await edgePage.context().close()

    await verify()
    const a = user('A')
    const b = user('B')
    a.foreign = b.id
    b.foreign = a.id
    a.c = client(a, 1, at(-4), at(-1))
    b.c = client(b, 1, at(-4))
    client(b, 2, at(-1), null)
    a.order = order(a, a.c, 1, 2000000, 2, 500000)
    order(a, a.c, 2, 90000, 4)
    b.order = order(b, b.c, 1, 1250000, 2, 100000)
    const ids = sql(`SELECT user_id,customer_id,id,order_code,order_date,DATE_FORMAT(created,'%Y-%m')
      FROM orders WHERE user_id IN (${a.id},${b.id}) ORDER BY id`)
    console.log(ids)
    assert.equal(ids.split('\n').filter(row => row.endsWith(at(-1) + '\t' + now)).length, 3)
    const baseline = digest()
    const shared = await context()
    const other = await open(b)
    await capture(other, b, 'parallel-b', m3, m3, [1, 0, 2, 1250000, 100000, 1, 1150000])
    for (const [u, foreign, name] of [[a, b, 'pair-a'], [b, a, 'pair-b'], [a, b, 'return-a']]) {
      const page = await open(u, shared)
      const expected = u === a ? [0, 1, 1, 2000000, 500000, 1, 1500000] : [1, 0, 2, 1250000, 100000, 1, 1150000]
      const sample = await capture(page, u, name, m3, m3, expected, name.startsWith('pair-') ? name : null)
      const entry = sample.json.data.top_customers[0]
      assert.deepEqual([entry.id, entry.code], [u.c, 'KH00001'])
      await page.locator(top + ' a').click()
      await expect(page.locator('.customer-detail h1')).toHaveText(entry.name)
      await page.goBack()
      await ready(page)
      await expect(page.locator(top + ' a')).toHaveText(entry.name)
      const detail = api + 'customer-detail.php?id='
      const cross = await http(shared, detail + foreign.c + '&user_id=' + foreign.id, 404)
      assert.deepEqual(cross, await http(shared, detail + '2147483647', 404))
      await page.goto(web + '#customer?id=' + foreign.c)
      await page.getByText('Không tìm thấy khách hàng.', { exact: true }).first().waitFor()
      const token = (await http(shared, api + 'csrf.php')).data.csrf_token
      await verify()
      await http(shared, api + 'customers.php', 404, { method: 'DELETE', data: { id: foreign.c },
        headers: { 'X-CSRF-Token': token } })
      await page.goto(web + '#reports')
      await ready(page)
      await page.locator('.user-trigger').click()
      await click(page, 'Logout')
      await page.locator('#identifier').waitFor()
      assert.equal((await http(shared, endpoint(m3, m3), 403)).errors.reason, 'session_required')
      await http(shared, api + 'session.php', 401)
      await page.close()
      assert.equal(digest(), baseline)
    }
    console.log('A-B-A: No9/Back, cross GET/URL/DELETE, logout, SQL before', baseline, 'after', digest())
    await capture(other, b, 'parallel-b-end', m3, m3, [1, 0, 2, 1250000, 100000, 1, 1150000])
    await switchDuringRequest(a, b, shared)
    assert.equal(digest(), baseline)
    await other.context().close()
    await shared.close()
    await verify()
    await libraryFailure(a)
    await delayedLibrary(a)
    const big = user('large')
    const customerId = client(big, 1, at(-2), at(-1))
    sql(`INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,
      total_amount,payment_status,paid_amount)
      SELECT ${big.id},${customerId},CONCAT('DH',LPAD(seq,6,'0')),'${at(-1)}','Large',999,999999999,
      998999999001,3,998999999001 FROM seq_1_to_10001`)
    const amount = String(10001n * 999n * 999999999n)
    const bigPage = await open(big)
    await capture(bigPage, big, 'large', m3, m3, [0, 1, 1, amount, amount, 10001, 0], 'large')
    await bigPage.context().close()
    await verify()
    assert.deepEqual(errors, [])
    if (evidence) fs.writeFileSync(evidence + '/observations.json', '[\n' + samples.map(s => JSON.stringify(s)).join(',\n') + '\n]\n')
    if (evidence) fs.writeFileSync(evidence + '/series.tsv', table(samples))
    console.log('OK', samples.length, 'captures,', samples.reduce((n, s) => n + 6 * s.sql.months.length, 0), 'points, no page errors')
  } finally {
    await browser.close()
  }

  async function libraryFailure(account) {
    const ctx = await context()
    let requestCount = 0
    await ctx.route('**/chart.umd-*.js', async route => {
      requestCount++
      if (requestCount === 1) await route.abort()
      else await route.continue()
    })
    const page = await open(account, ctx)
    await expect(page.getByRole('alert')).toContainText('Không thể hiển thị biểu đồ.')
    await expect(page.locator('[data-kpi]')).toHaveCount(7)
    await expect(page.locator(top + ' a').first()).toBeVisible()
    let reportGets = 0
    page.on('request', req => { if (req.url().startsWith(api + 'report.php')) reportGets++ })
    await click(page, 'Thử lại biểu đồ')
    await page.waitForFunction(() => Object.keys(window.Chart?.instances ?? {}).length === 4)
    assert.equal(reportGets, 0)
    assert.equal(requestCount, 2)
    await page.locator(top + ' a').first().click()
    await expect(page.locator(canvas)).toHaveCount(0)
    assert.deepEqual(await alive(page), [])
    await page.goBack()
    await page.waitForFunction(() => Object.keys(window.Chart?.instances ?? {}).length === 4)
    assert.equal(requestCount, 2)
    await ctx.close()
    console.log('Chart asset failed and retried once, no extra report GET, Back reused library')
  }

  async function delayedLibrary(account) {
    const ctx = await context()
    const requested = Promise.withResolvers()
    const release = Promise.withResolvers()
    await ctx.route('**/chart.umd-*.js', async route => {
      requested.resolve()
      await release.promise
      await route.continue()
    }, { times: 1 })
    try {
      const page = await open(account, ctx)
      await requested.promise
      await page.locator(top + ' a').first().click()
      await expect(page.locator(canvas)).toHaveCount(0)
      release.resolve()
      await page.waitForFunction(() => window.Chart?.version === '4.4.1')
      assert.deepEqual(await alive(page), [])

      await page.evaluate(() => {
        const getContext = HTMLCanvasElement.prototype.getContext
        let calls = 0
        HTMLCanvasElement.prototype.getContext = function (...args) {
          if (this.closest('.report-charts') && ++calls === 3) return null
          return getContext.apply(this, args)
        }
      })
      await page.goBack()
      await expect(page.getByRole('alert')).toContainText('Không thể hiển thị biểu đồ.')
      assert.deepEqual(await alive(page), [])
      await expect(page.locator(rows).first()).toBeVisible()
      await click(page, 'Thử lại biểu đồ')
      await page.waitForFunction(() => Object.keys(window.Chart?.instances ?? {}).length === 4)
      console.log('Late library ignored after leaving route, partial canvas failure destroyed every instance')
    } finally {
      release.resolve()
      await ctx.close()
    }
  }

  async function switchDuringRequest(a, b, ctx) {
    const main = await open(a, ctx)
    const tab = await ctx.newPage()
    await tab.goto(web + '#home')
    await tab.locator('.reminder-orders tbody').waitFor()
    await expect(tab.locator('.reminder-orders tbody')).toContainText('Mẫu A 1')
    const received = Promise.withResolvers()
    const release = Promise.withResolvers()
    const done = Promise.withResolvers()
    await main.route(pattern, async route => {
      try {
        const response = await route.fetch()
        received.resolve((await response.json()).data.kpi.revenue)
        await release.promise
        await route.fulfill({ response })
      } catch (e) {
        received.reject(e)
        if (!/closed|cancel|aborted|disposed/i.test(e.message)) errors.push(e.message)
      } finally { done.resolve() }
    }, { times: 1 })
    try {
      await period(main, m3, m3)
      assert.equal(await received.promise, 2000000)
      await tab.locator('.user-trigger').click()
      await click(tab, 'Logout')
      await tab.locator('#identifier').fill(b.email)
      await tab.locator('#password').fill(password)
      await click(tab, 'Đăng nhập')
      await expect(tab.locator('.reminder-orders tbody')).toContainText('Mẫu B 1')
      await main.bringToFront()
      if (new URL(main.url()).hash !== '#reports') await main.goto(web + '#reports')
      await expect(main.locator(top + ' a')).toHaveText('Mẫu B 1')
    } finally {
      release.resolve()
      await done.promise
    }
    await expect(main.locator(top + ' a')).toHaveText('Mẫu B 1')
    await expect(main.locator('[data-kpi="revenue"] dd').first()).toHaveText('1.250.000 đ')
    await expect(main.locator('body')).not.toContainText('Mẫu A 1')
    await main.waitForFunction(() => Object.keys(window.Chart?.instances ?? {}).length === 4)
    assert.equal(await main.locator(canvas).nth(2).evaluate((c, month) => {
      const data = window.Chart.getChart(c).data
      return data.datasets[0].data[data.labels.indexOf(month)]
    }, display(m3)), 1.25)
    console.log('Delayed A GET, second tab Home logout/login B, Home + report B only after release')
  }

  async function failures(page) {
    const edit = async (a, b) => {
      await page.locator('#from').fill(a)
      await page.locator('#to').fill(b)
      await click(page, 'Xem báo cáo')
    }
    const end = display(now)
    let calls = 0
    const count = req => { if (req.url().startsWith(api + 'report.php')) calls++ }
    page.on('request', count)
    for (const [from, to, fields] of [
      ['', '', ['from', 'to']], ['', end, ['from']], [end, '', ['to']],
      ['00/2024', end, ['from']], [end, '13/2024', ['to']], ['2/2024', '2024/02', ['from', 'to']],
      [end, display(first), ['from']], [end, display(month(1)), ['to']], [display(month(-24)), end, ['to']],
    ]) {
      await edit(from, to)
      assert.deepEqual(await page.locator('.field-error').evaluateAll(els => els.map(e => e.id)), fields.map(f => f + '-error'))
      await expect(page.locator('#monthly')).toHaveCount(0)
      assert.deepEqual(await alive(page), [])
    }
    assert.equal(calls, 0)
    page.off('request', count)
    for (const kind of ['month', 'array']) {
      await page.route(pattern, async route => {
        const response = await route.fetch()
        const json = await response.json()
        if (kind === 'month') json.data.months[0] = m1
        else delete json.data.paid
        await route.fulfill({ response, json })
      }, { times: 1 })
      await period(page, now, now)
      await page.getByText(/Không thể tải báo cáo/).waitFor()
      await expect(page.locator('.metrics')).toHaveCount(0)
      assert.deepEqual(await alive(page), [])
      await click(page, 'Thử lại')
      await ready(page)
      await expect(page.locator(rows)).toHaveCount(1)
    }
    for (const invalid of [false, true]) {
      const releases = []
      try {
        for (const from of [first, m1]) {
          const gate = Promise.withResolvers()
          const received = Promise.withResolvers()
          const done = Promise.withResolvers()
          await page.route(pattern, async route => {
            try {
              const response = await route.fetch()
              received.resolve()
              await gate.promise
              await route.fulfill({ response })
            } catch (e) {
              received.reject(e)
              if (!/closed|cancel|aborted|disposed/i.test(e.message)) errors.push(e.message)
            } finally { done.resolve() }
          }, { times: 1 })
          releases.push(async () => { gate.resolve(); await done.promise })
          await period(page, from, now)
          await received.promise
          await expect(page.getByText('Đang tải báo cáo…')).toBeVisible()
        }
        await edit(invalid ? '' : end, end)
        if (!invalid) await ready(page)
      } finally {
        for (const release of releases.reverse()) await release()
      }
      await expect(page.locator(rows)).toHaveCount(invalid ? 0 : 1)
      if (invalid) assert.deepEqual(await alive(page), [])
      await expect(page.getByText('Đang tải báo cáo…')).toHaveCount(0)
      if (invalid) await expect(page.locator('#from-error')).toBeVisible()
      else await expect(page.locator(rows)).toContainText('780.000 đ')
    }
    console.log('9 Vue invalid, 0 GET. Wrong month / missing paid, retry OK. Held A,B then valid/invalid C OK.')
  }
}
isolated(test).catch(e => { console.error(e.stack); process.exitCode = 1 })
