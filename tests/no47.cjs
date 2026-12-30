// CLI only. The environment owns all records, sessions, copies and child processes.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium, expect } = require('@playwright/test')
const isolated = require('./report-env.cjs')
const docs = 'docs/testing/issue-47-no14/'
const reconcile = fs.readFileSync(docs + 'reconcile.sql', 'utf8')
const password = fs.readFileSync('database/01_admins_users.sql', 'utf8').match(/local: (\S+)/)[1]
const month = (ym, offset) => {
  const d = new Date(ym + '-01')
  d.setUTCMonth(d.getUTCMonth() + offset)
  return d.toISOString().slice(0, 7)
}
const money = n => BigInt(n).toLocaleString('vi-VN') + ' đ'
const displayMonth = ym => ym ? ym.slice(5) + '/' + ym.slice(0, 4) : ''
const integer = v => v === 'NULL' ? null : BigInt(v) > BigInt(Number.MAX_SAFE_INTEGER) ? v : Number(v)
const percent = v => v === 'NULL' ? null : v.split('.')[0].length > 14 ? v : Number(v)
const series = ['new_customers', 'converted', 'total_customers', 'revenue', 'paid', 'orders']

function expected(sql, owner, from, to) {
  assert.ok(Number.isSafeInteger(owner) && [from, to].every(v => /^\d{4}-\d\d$/.test(v)))
  const query = reconcile.replace(/^SET @owner = .*$/m, 'SET @owner = ' + owner + ';')
    .replace(/^SET @from_ym = .*$/m, "SET @from_ym = '" + from + "';")
    .replace(/^SET @to_ym = .*$/m, "SET @to_ym = '" + to + "';")
  const rows = sql(query).split('\n').map(row => row.split('\t'))
  const [opening, prevNew, prevOrders, prevRevenue, all, outside] = rows.shift().map(integer)
  const values = rows.shift()
  const kpi = {}
  for (const key of ['total_customers', 'new_customers', 'converted', 'conversion', 'revenue', 'paid',
    'orders', 'average', 'debt', 'debt_count']) {
    kpi[key] = (key === 'conversion' ? percent : integer)(values.shift())
  }
  kpi.change = {}
  for (const key of ['total_customers', 'new_customers', 'revenue', 'orders']) kpi.change[key] = percent(values.shift())
  kpi.change_direction = {}
  for (const [key, base] of Object.entries({ total_customers: opening, new_customers: prevNew, revenue: prevRevenue, orders: prevOrders })) {
    const delta = BigInt(kpi[key]) - BigInt(base)
    kpi.change_direction[key] = !base ? null : delta > 0n ? 1 : delta < 0n ? -1 : 0
  }
  const data = { kpi, months: [] }
  for (let ym = from; ym <= to; ym = month(ym, 1)) {
    const row = rows.shift()
    assert.equal(row.shift(), ym)
    data.months.push(ym)
    for (const key of series) (data[key] ??= []).push(integer(row.shift()))
  }
  data.top_customers = rows.map(([id, code, name, orders, revenue, share]) =>
    ({ id: Number(id), code, name, orders: Number(orders), revenue: integer(revenue), share: percent(share) }))
  return { data, opening, prevNew, prevOrders, prevRevenue, all, outside }
}

async function run({ api, web, verify, sql, snapshot, unavailable }) {
  const browser = await chromium.launch({ headless: false, executablePath: process.env.PW_EXECUTABLE_PATH })
  const errors = []
  let passed = 0
  const pass = label => console.log('PASS', ++passed, label)
  const now = sql("SELECT DATE_FORMAT(CURRENT_DATE,'%Y-%m')")
  const first = month(now, -11)
  const url = (from = first, to = now) => api + 'report.php?from=' + from + '&to=' + to
  const reportPattern = api + 'report.php?*'
  const anonymous = () => browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 960 } })
  const user = n => 'user0' + n + '@example.test'
  const detail = id => api + 'customer-detail.php?id=' + id
  async function http(ctx, endpoint, status = 200, options = {}) {
    const res = await ctx.request.fetch(endpoint, options)
    assert.equal(res.status(), status, endpoint + ' expected ' + status + ' got ' + res.status())
    const result = await res.json()
    assert.deepEqual(Object.keys(result).sort(), ['code', 'data', 'errors', 'message', 'success'])
    assert.equal(result.code, status)
    assert.equal(result.success, status < 400)
    assert.match(res.headers()['cache-control'], /no-store/)
    return result
  }
  async function post(ctx, endpoint, data, method = 'POST', status = 200) {
    const token = (await http(ctx, api + 'csrf.php')).data.csrf_token
    return http(ctx, endpoint, status, { method, data, headers: { 'X-CSRF-Token': token } })
  }
  const login = (ctx, identifier) => post(ctx, api + 'login.php', { identifier, password })
  async function signed(identifier) {
    const ctx = await anonymous()
    await login(ctx, identifier)
    return ctx
  }
  async function compare(ctx, owner, from = first, to = now) {
    const ref = expected(sql, owner, from, to)
    const response = await http(ctx, url(from, to) + '&user_id=' + (owner === 1 ? 2 : 1))
    assert.deepEqual(response.data, ref.data)
    for (const key of series.filter(key => key !== 'total_customers')) {
      assert.equal(response.data[key].reduce((s, n) => s + BigInt(n), 0n), BigInt(response.data.kpi[key]))
    }
    assert.equal(response.data.total_customers.at(-1), response.data.kpi.total_customers)
    return ref
  }
  async function checkOrders(ctx, from, to, rows, revenue, paid, page = 1, size = 10) {
    const end = sql("SELECT LAST_DAY('" + to + "-01')")
    const { data } = await http(ctx, api + 'orders.php?order_date_from=' + from + '-01&order_date_to=' + end +
      '&per_page=' + size + '&page=' + page)
    assert.equal(data.total, rows)
    assert.equal(data.page, page)
    assert.equal(data.per_page, size)
    assert.match(data.session_marker, /^[a-f0-9]{32}$/)
    assert.equal(data.items.length, Math.min(size, rows - (page - 1) * size))
    assert.deepEqual(data.totals, { revenue: String(revenue), paid: String(paid), outstanding: String(revenue - paid) })
    return data.items
  }
  async function orderTable(page, rows, revenue, paid, index = 1, size = 10) {
    await expect(page.locator('.result-count strong')).toHaveText(String(rows))
    await expect(page.locator('.order-totals dd')).toHaveText([revenue, paid, revenue - paid].map(money))
    await expect(page.locator('.pagination span')).toHaveText('Trang ' + index + ' / ' + Math.max(1, Math.ceil(rows / size)))
    await expect(page.locator('.table-scroll tbody tr')).toHaveCount(Math.min(size, rows - (index - 1) * size))
  }
  async function filterOrders(page, from, to, rows, revenue, paid) {
    const end = sql("SELECT LAST_DAY('" + to + "-01')")
    await page.goto(web + '#orders')
    await page.locator('.order-totals').waitFor()
    await page.getByLabel('Ngày đặt từ', { exact: true }).fill((from + '-01').split('-').reverse().join('-'))
    await page.getByLabel('Ngày đặt đến', { exact: true }).fill(end.split('-').reverse().join('-'))
    const [response] = await Promise.all([
      page.waitForResponse(r => {
        const query = new URL(r.url()).searchParams
        return r.url().startsWith(api + 'orders.php?') && r.request().method() === 'GET'
          && query.get('order_date_from') === from + '-01' && query.get('order_date_to') === end
      }),
      button(page, 'Tìm kiếm'),
    ])
    assert.equal(response.status(), 200)
    await orderTable(page, rows, revenue, paid)
  }
  async function deleteOrder(page, code, rows, revenue, paid) {
    page.once('dialog', dialog => dialog.accept())
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === api + 'orders.php' && r.request().method() === 'DELETE'),
      page.locator('tbody tr').filter({ hasText: code }).getByRole('button', { name: 'Xóa' }).click(),
    ])
    assert.equal(response.status(), 200)
    await orderTable(page, rows, revenue, paid)
  }
  async function open(ctx, hash = 'reports') {
    const page = await ctx.newPage()
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(6500)
    await page.goto(web + '#' + hash)
    return page
  }
  const ready = page => page.locator('#monthly').waitFor()
  const button = (page, name) => page.getByRole('button', { name, exact: true }).click()
  const kpi = (page, key) => page.locator('[data-kpi="' + key + '"] dd').first()
  const monthly = 'table[aria-labelledby="monthly"] tbody tr'
  const top = 'table[aria-labelledby="ranking"] tbody'
  const empty = 'Chưa có dữ liệu trong khoảng thời gian này.'
  const shot = async (page, name) => {
    if (process.argv.includes('--shots')) {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: docs + name + '.png', fullPage: true, animations: 'disabled' })
    }
  }
  async function reviewShot(page, name) {
    if (process.argv.includes('--review-shots')) {
      await page.evaluate(() => document.fonts.ready)
      await page.locator('main.report').screenshot({ path: docs + name + '.png', animations: 'disabled' })
    }
  }
  async function period(page, from, to) {
    await page.locator('#from').fill(displayMonth(from))
    await page.locator('#to').fill(displayMonth(to))
    await button(page, 'Xem báo cáo')
  }
  async function checkVue(page, data) {
    await ready(page)
    const { kpi: stats } = data
    await expect(page.locator('[data-kpi]')).toHaveCount(7)
    for (const key of ['total_customers', 'new_customers', 'orders', 'conversion', 'average', 'revenue', 'debt']) {
      const n = stats[key]
      const value = n === null ? '—' : ['average', 'revenue', 'debt'].includes(key) ? money(n)
        : n.toLocaleString('vi-VN') + (key === 'conversion' ? '%' : '')
      await expect(kpi(page, key)).toHaveText(value)
    }
    const cells = selector => page.locator(selector).evaluateAll(rows =>
      rows.map(row => Array.from(row.cells, c => c.textContent.trim())))
    assert.deepEqual(await cells(monthly), data.months.map((m, i) => [m.slice(5) + '-' + m.slice(0, 4), ...series.map(key =>
      ['revenue', 'paid'].includes(key) ? money(data[key][i]) : data[key][i].toLocaleString('vi-VN'))]))
    assert.deepEqual(await cells(top + ' tr'), data.top_customers.map(c =>
      [c.code, c.name.trim() || c.code, c.orders.toLocaleString('vi-VN'), money(c.revenue), c.share === null ? '—' : c.share.toLocaleString('vi-VN') + '%']))
    await expect(page.getByText(empty, { exact: true })).toHaveCount(stats.new_customers || stats.converted || stats.orders ? 0 : 1)
  }
  try {
    const guest = await anonymous()
    assert.equal((await http(guest, api + 'report.php', 403)).errors.reason, 'session_required')
    const pre = await guest.request.fetch(url(), { method: 'OPTIONS', headers: { Origin: web.slice(0, -1) } })
    assert.equal(pre.status(), 204)
    assert.equal(pre.headers()['access-control-allow-origin'], web.slice(0, -1))
    for (const method of ['POST', 'PUT', 'DELETE']) await http(guest, url(), 405, { method })
    pass('Guest before validation, OPTIONS 204 and writes 405')
    const admin = await signed('admin001')
    assert.equal((await http(admin, url(), 403)).errors.reason, 'wrong_role')
    const denied = await open(admin, 'home')
    await denied.locator('a[href="#users"]').first().waitFor()
    await expect(denied.locator('a[href="#reports"]')).toHaveCount(0)
    await denied.goto(web + '#reports')
    await denied.locator('#identifier').waitFor()
    assert.equal((await http(admin, api + 'session.php')).data.role, 'admin')
    await denied.close()
    pass('Admin no menu, wrong_role and local redirect without logout')
    const owners = [null, await signed(user(1)), await signed(user(2))]
    const seed = []
    for (const id of [1, 2]) {
      const ctx = owners[id]
      const { data, all } = await compare(ctx, id)
      seed[id] = data
      assert.equal(all, 48)
      assert.deepEqual(data.kpi, {
        total_customers: 24, new_customers: 24, converted: 12, conversion: 50,
        orders: 36, revenue: 9360000, paid: 3960000, average: 260000, debt: 5400000, debt_count: 24,
        change_direction: { total_customers: null, new_customers: null, revenue: null, orders: null },
        change: { total_customers: null, new_customers: null, revenue: null, orders: null },
      })
      for (const [key, n] of Object.entries({ new_customers: 2, converted: 1, revenue: 780000, paid: 330000, orders: 3 }))
        assert.deepEqual(data[key], Array(12).fill(n))
      assert.deepEqual(data.total_customers, Array.from({ length: 12 }, (_, i) => 2 * i + 2))
      assert.deepEqual(data.top_customers.map(c => c.id), [1, 3, 5, 7, 9].map(n => n + (id - 1) * 24))
      assert.ok(data.top_customers.every(c => c.share === 8.3 && c.revenue === 780000 && c.orders === 3))
      pass('U' + id + ' seed ' + first + '..' + now + ' SQL = full GET with forged owner')
      const orders = await open(ctx, 'orders')
      await filterOrders(orders, first, now, 48, 9360000, 3960000)
      for (const size of [10, 20]) {
        const items = []
        if (size === 20) await orders.getByLabel('Dòng mỗi trang').selectOption('20')
        for (let index = 1; index <= Math.ceil(48 / size); index++) {
          if (index > 1) await button(orders, 'Sau')
          await orderTable(orders, 48, 9360000, 3960000, index, size)
          const batch = await checkOrders(ctx, first, now, 48, 9360000, 3960000, index, size)
          await expect(orders.locator('.row-title a')).toHaveText(batch.map(o => o.order_code))
          items.push(...batch)
        }
        assert.equal(new Set(items.map(o => o.id)).size, 48)
        const counted = items.filter(o => o.payment_status !== 4)
        assert.equal(counted.length, data.kpi.orders)
        for (const [field, key] of [['total_amount', 'revenue'], ['paid_amount', 'paid']])
          assert.equal(counted.reduce((sum, o) => sum + Number(o[field]), 0), data.kpi[key])
      }
      if (id === 1) await shot(orders, 'orders-page')
      await orders.close()
      pass('No11 U' + id + ' Vue + API all pages 10/20 and unchanged totals')
      const page = await open(ctx, 'home')
      const summary = page.locator('.reminder-summary dd')
      await expect(summary.nth(2)).toHaveText(String(data.kpi.debt_count))
      await expect(summary.nth(3)).toHaveText(money(data.kpi.debt))
      await page.locator('a.menu-card[href="#reports"]').click()
      await expect(page.locator('.reminder-section')).toHaveCount(0)
      await checkVue(page, data)
      await expect(page.locator('#from')).toHaveValue(displayMonth(first))
      await expect(page.locator('#to')).toHaveValue(displayMonth(now))
      await expect(page.locator('.breadcrumb strong')).toHaveText('Báo cáo')
      await page.reload()
      await checkVue(page, data)
      if (id === 1) await shot(page, 'desktop')
      pass('U' + id + ' Home, F5, seven cards and all cells')
      for (const customer of data.top_customers) {
        const link = page.locator(top + ' a[href="#customer?id=' + customer.id + '"]')
        await expect(link).toHaveText(customer.name)
        await link.click()
        await expect(page.locator('.customer-detail h1')).toHaveText(customer.name)
        const no9 = (await http(ctx, detail(customer.id))).data
        assert.equal(no9.customer.code, customer.code)
        assert.equal(no9.totals.order_count, 3)
        assert.equal(Number(no9.totals.revenue), customer.revenue)
        await expect(page.locator('.customer-detail dl').filter({ hasText: 'Doanh thu' })).toContainText('780.000 đ')
        await page.goBack()
        await ready(page)
      }
      pass('U' + id + ' five actual No9 links, money, counts and Back')
      const foreign = id === 1 ? 25 : 1
      await http(ctx, detail(foreign) + '&user_id=' + (3 - id), 404)
      await page.goto(web + '#customer?id=' + foreign)
      await page.getByText('Không tìm thấy khách hàng.', { exact: true }).first().waitFor()
      await post(ctx, api + 'customers.php', { id: foreign }, 'DELETE', 404)
      await compare(ctx, id)
      await page.close()
      pass('U' + id + ' cross-owner No9 URL, request and DELETE blocked')
    }

    const ctx = owners[1]
    const page = await open(ctx)
    await ready(page)
    await button(page, 'Chọn từ tháng')
    await expect(page.locator('dialog')).toContainText('Năm ' + first.slice(0, 4))
    await button(page, 'Năm trước')
    await button(page, 'Tháng 2')
    await expect(page.locator('#from')).toHaveValue('02/' + (Number(first.slice(0, 4)) - 1))
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.locator('#from')).toHaveValue('02/' + (Number(first.slice(0, 4)) - 1))
    await expect(page.locator('#monthly')).toHaveCount(0)
    await button(page, 'Chọn đến tháng')
    await shot(page, 'month-picker')
    await button(page, 'Đóng')
    await page.locator('#from').fill('13/2024')
    await button(page, 'Xem báo cáo')
    await expect(page.locator('#from-error')).toContainText('MM/YYYY')
    pass('Vietnamese month picker and localized validation on English Chromium')
    const apiErrors = [
      ['', ['from', 'to']], ['from=' + first, ['to']], ['to=' + now, ['from']],
      ['from=' + now + '&to=' + first, ['from']],
      ['from=' + now + '&to=' + month(now, 1), ['to']],
      ['from=' + month(now, -24) + '&to=' + now, ['to']],
      ['from[]=2024-02&to[]=2024-02', ['from', 'to']],
      ...['2024-00', '2024-13', '2024-2', '2024-02-01', '0000-01', '2024-02%0A', 'x']
        .map(m => ['from=' + m + '&to=' + m, ['from', 'to']]),
    ]
    for (const [query, fields] of apiErrors) {
      const res = await http(ctx, api + 'report.php?' + query, 422)
      assert.deepEqual(Object.keys(res.errors), fields)
      assert.equal(res.data, null)
    }
    pass('14 direct 422 requests, including missing, array, invalid, future and 25 months')
    let requests = 0
    page.on('request', r => { if (r.url().includes('/report.php')) requests++ })
    for (const [from, to, messages] of [
      ['', '', ['Hãy chọn từ tháng.', 'Hãy chọn đến tháng.']],
      ['', now, ['Hãy chọn từ tháng.']], [now, '', ['Hãy chọn đến tháng.']],
      [now, first, ['Từ tháng phải trước hoặc bằng Đến tháng.']],
      [now, month(now, 1), ['Không chọn tháng trong tương lai.']],
      [month(now, -24), now, ['Chỉ xem tối đa 24 tháng.']],
    ]) {
      await period(page, from, to)
      assert.deepEqual(await page.locator('.field-error').allTextContents(), messages)
      await expect(page.locator('#monthly')).toHaveCount(0)
    }
    assert.equal(requests, 0)
    pass('Six Vue field failures, no stale result or GET')
    for (const [from, to] of [[now, now], [month(now, -23), now], ['2023-12', '2024-02']]) {
      const { data } = await compare(ctx, 1, from, to)
      await period(page, from, to)
      await checkVue(page, data)
      if (from === now) {
        assert.equal(data.kpi.change.revenue, 0)
        await expect(page.locator('[data-kpi="revenue"] strong')).toHaveText('0%')
      }
    }
    pass('Vue/HTTP/SQL 1 and 24 months, year crossing, leap year, unchanged 0%')

    // Hold a real PHP result in transit. A late 403 is also exercised without cancellation in Node.
    async function hold(status) {
      const started = Promise.withResolvers()
      const release = Promise.withResolvers()
      const finished = Promise.withResolvers()
      await page.route(reportPattern, async route => {
        const response = await route.fetch()
        started.resolve()
        await release.promise
        try {
          if (status === 200) await route.fulfill({ response })
          else await route.fulfill({ response, status, json: {
            success: false, code: 403, message: 'Expired', data: null, errors: { reason: 'session_required' },
          } })
        } catch (error) {
          if (!/closed|cancel|aborted|disposed/i.test(error.message)) errors.push(error.message)
        } finally { finished.resolve() }
      }, { times: 1 })
      await period(page, first, now)
      await page.getByText('Đang tải báo cáo…').waitFor()
      await started.promise
      return async () => { release.resolve(); await finished.promise }
    }
    for (const status of [200, 403]) {
      const release = await hold(status)
      await period(page, now, now)
      await ready(page)
      await release()
      await expect(page.locator(monthly)).toHaveCount(1)
      await expect(kpi(page, 'revenue')).toHaveText('780.000 đ')
      pass('Delayed ' + status + ' after a newer successful filter')
    }
    // Leave the first request unanswered, including headers, until the retry succeeds.
    const pending = Promise.withResolvers()
    await page.route(reportPattern, route => pending.resolve(route), { times: 1 })
    await button(page, 'Xem báo cáo')
    await page.getByText('Đang tải báo cáo…').waitFor()
    const stalled = await pending.promise
    await expect(page.locator('.metrics')).toHaveCount(0)
    await button(page, 'Xem báo cáo')
    await expect(kpi(page, 'revenue')).toHaveText('780.000 đ')
    await stalled.abort()
    const releaseInvalid = await hold(200)
    await period(page, '', now)
    await releaseInvalid()
    await expect(page.locator('#from-error')).toBeVisible()
    await expect(page.locator('.metrics')).toHaveCount(0)
    pass('Same-period retry without headers, invalid filter cancels pending report')

    const headers = { 'Access-Control-Allow-Origin': web.slice(0, -1), 'Access-Control-Allow-Credentials': 'true' }
    for (const failure of [
      r => r.abort('failed'),
      r => r.fulfill({ status: 503, headers, body: 'private data' }),
      r => r.fulfill({ status: 403, headers, contentType: 'text/html', body: '<h1>private data</h1>' }),
      r => r.fulfill({ status: 200, headers, body: '{' }),
      r => r.fulfill({ headers, json: { success: true, code: 200, message: '', errors: {}, data: { months: [] } } }),
    ]) {
      await page.route(reportPattern, failure, { times: 1 })
      await period(page, now, now)
      await expect(page.locator('main [role="alert"]')).toContainText('Không thể tải báo cáo')
      await expect(page.locator('body')).not.toContainText('private data')
      await expect(page.locator('.metrics')).toHaveCount(0)
      await button(page, 'Thử lại')
      await ready(page)
      await expect(page.locator(monthly)).toHaveCount(1)
    }
    pass('Network failure, 503, HTML 403, malformed JSON, invalid data and five successful retries')
    await page.route(reportPattern, r => r.continue({ url: url(now, first) }), { times: 1 })
    await period(page, first, now)
    await expect(page.locator('#from-error')).toHaveText('Từ tháng phải trước hoặc bằng Đến tháng.')
    pass('Real 422 from PHP mapped to the Vue field')
    await period(page, now, now)
    await ready(page)
    await page.route(api + 'session.php', r => r.abort(), { times: 1 })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.getByText('Chưa thể kiểm tra phiên đăng nhập.').waitFor()
    await expect(page.locator('.app-workspace')).toHaveCount(0)
    await button(page, 'Thử lại')
    await ready(page)
    await expect(page.locator(monthly)).toHaveCount(1)
    pass('Failed session check hides workspace, retry preserves verified filter')

    await verify()
    const insert = (id, customer, date, code, price, status = 3, paid = price, qty = 1) =>
      sql("INSERT INTO orders (user_id,customer_id,order_date,order_code,product_name,quantity,unit_price," +
        "total_amount,payment_status,paid_amount) VALUES (" + id + "," + customer + ",'" + date + "','" +
        code + "','Report test'," + [qty, price, price * qty, status, paid].join(',') + ")")
    const addCustomer = (id, code, date, conversion = null, name = code) =>
      Number(sql("INSERT INTO customers (user_id,code,name,email,created,customer_type,converted_at) VALUES (" +
        id + ",'" + code + "','" + name + "','" + code + "@example.test','" + date + "'," +
        (conversion ? "2,'" + conversion + "'" : "1,NULL") + "); SELECT LAST_INSERT_ID()"))
    const addUser = email => Number(sql("INSERT INTO users (email,password,name,avatar,status) SELECT '" + email +
      "',password,'No14','','1' FROM users WHERE id=1; SELECT LAST_INSERT_ID()"))
    const html = '<img src=x onerror=alert(1)> & Khách thử'
    sql("UPDATE customers SET name='" + html + "' WHERE id=25 AND user_id=2")
    insert(2, 25, now + '-01', 'DH000049', 80000, 1, 0)
    const changed = (await compare(owners[2], 2)).data
    assert.equal(changed.kpi.revenue, 9440000)
    assert.equal(changed.kpi.debt, 5480000)
    assert.deepEqual([changed.kpi.orders, changed.kpi.paid], [37, 3960000])
    assert.equal(changed.top_customers[0].code, seed[1].top_customers[0].code)
    assert.deepEqual((await compare(ctx, 1)).data, seed[1])
    pass('Same code, different owner, name, ID, amounts and series. U1 unchanged')
    const releaseTab = await hold(200)
    const other = await open(ctx)
    await ready(other)
    await other.locator('.user-trigger').click()
    await button(other, 'Logout')
    await other.locator('#identifier').waitFor()
    assert.equal((await http(ctx, url(), 403)).errors.reason, 'session_required')
    await other.locator('#identifier').fill(user(2))
    await other.locator('#password').fill(password)
    await button(other, 'Đăng nhập')
    await other.locator('a.menu-card[href="#reports"]').waitFor()
    await page.bringToFront()
    if (new URL(page.url()).hash !== '#reports') await page.goto(web + '#reports')
    await checkVue(page, changed)
    await releaseTab()
    await checkVue(page, changed)
    await expect(page.locator(top + ' img')).toHaveCount(0)
    await expect(page.locator(top + ' a').first()).toHaveText(html)
    await other.close()
    pass('Actual logout and login U2 in second tab during GET, 403 after logout, literal HTML')
    const resume = await hold(200)
    await post(ctx, api + 'logout.php', {})
    await login(ctx, user(1))
    await resume()
    await checkVue(page, seed[1])
    await expect(page.locator(top + ' a').first()).not.toHaveText(html)
    pass('Cookie changed without focus or storage while U2 report was in flight, only U1 rendered')
    await page.close()

    const m1 = month(now, -3)
    const m2 = month(now, -2)
    const m3 = month(now, -1)
    const start = m1 + '-01'
    const last = sql("SELECT LAST_DAY('" + m3 + "-01')")
    const prev = month(now, -6) + '-01'
    const old = month(now, -7) + '-01'
    const b = addUser('b47@example.test')
    const bCtx = await signed('b47@example.test')
    const a = addCustomer(b, 'KH00001', old, old)
    addCustomer(b, 'KH00002', old)
    addCustomer(b, 'KH00003', old)
    const d = addCustomer(b, 'KH00004', prev, start, 'Khách D')
    addCustomer(b, 'KH00005', start)
    addCustomer(b, 'KH00006', last + ' 23:59:59')
    addCustomer(b, 'KH00007', now + '-01', now + '-01')
    for (let i = 1; i <= 4; i++) insert(b, a, prev, 'DH00000' + i, 150000)
    insert(b, d, start, 'DH000005', 100000, 2, 50000, 2)
    insert(b, d, last, 'DH000006', 300000)
    insert(b, d, last, 'DH000007', 90000, 4, 0)
    sql("INSERT INTO customer_activities (user_id,customer_id,activity_type,activity_at,content) VALUES (" +
      b + "," + d + ",1,'" + start + "','A'),(" + b + "," + d + ",2,'" + last + "','B')")
    const stats = await compare(bCtx, b, m1, m3)
    assert.deepEqual([stats.opening, stats.prevNew, stats.prevOrders, stats.prevRevenue, stats.all, stats.outside],
      [4, 1, 4, 600000, 3, 0])
    const before = stats.data
    assert.deepEqual(before, {
      months: [m1, m2, m3], new_customers: [1, 0, 1], converted: [1, 0, 0], total_customers: [5, 5, 6],
      revenue: [200000, 0, 300000], paid: [50000, 0, 300000], orders: [1, 0, 1],
      kpi: { total_customers: 6, new_customers: 2, converted: 1, conversion: 50, orders: 2,
        revenue: 500000, paid: 350000, average: 250000, debt: 150000, debt_count: 1,
        change_direction: { total_customers: 1, new_customers: 1, orders: -1, revenue: -1 },
        change: { total_customers: 50, new_customers: 100, orders: -50, revenue: -16.7 } },
      top_customers: [{ id: d, code: 'KH00004', name: 'Khách D', orders: 2, revenue: 500000, share: 100 }],
    })
    console.log('B', b, d, start, last, 'opening/previous', stats.opening, stats.prevNew, stats.prevOrders, stats.prevRevenue)
    const bPage = await open(bCtx)
    await ready(bPage)
    await period(bPage, m1, m3)
    await checkVue(bPage, before)
    await expect(bPage.locator('[data-kpi] strong')).toHaveText(['▲ 50%', '▲ 100%', '▼ -16,7%', '▼ -50%'])
    await expect(bPage.locator('strong.up')).toHaveCount(2)
    await expect(bPage.locator('strong.down')).toHaveCount(2)
    await expect(bPage.locator('[data-kpi="revenue"] strong')).toHaveText('▼ -16,7%')
    assert.equal(sql("SELECT COUNT(*) FROM orders WHERE customer_id=" + d +
      " AND DATE_FORMAT(created,'%Y-%m')<>DATE_FORMAT(order_date,'%Y-%m')"), '3')
    const detailD = (await http(bCtx, detail(d))).data
    assert.deepEqual([detailD.totals.order_count, Number(detailD.totals.revenue), Number(detailD.totals.paid),
      Number(detailD.totals.outstanding), detailD.customer.converted_at], [2, 500000, 350000, 150000, start + ' 00:00:00'])
    assert.equal((await http(bCtx, api + 'orders.php?customer=KH00004')).data.total, 3)
    await shot(bPage, 'three-months')
    pass('B exact KPI, comparisons, boundaries, old conversion, 2 activities, 3 rows, No9 & No11')
    for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
      await bPage.setViewportSize({ width, height: 850 })
      assert.ok(await bPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'width ' + width)
      await checkVue(bPage, before)
      if (width === 390) await shot(bPage, 'mobile')
    }
    pass('B responsive layout 320/375/390/430/768/1024/1440, all visible values')
    insert(b, a, now + '-01', 'DH000008', 80000, 1, 0)
    const after = await compare(bCtx, b, m1, m3)
    assert.equal(after.outside, 80000)
    assert.deepEqual(after.data, { ...before, kpi: { ...before.kpi, debt: 230000, debt_count: 2 } })
    await period(bPage, m1, m3)
    await checkVue(bPage, after.data)
    pass('B at E only current debt changes to 230000 / 2')
    await checkOrders(bCtx, m1, m3, 3, 500000, 350000)
    const bOrders = await open(bCtx, 'orders')
    await filterOrders(bOrders, m1, m3, 3, 500000, 350000)
    await expect(bOrders.locator('tbody .badge[data-status="4"]')).toHaveCount(1)
    await shot(bOrders, 'orders-filter')
    await bOrders.close()
    await bPage.bringToFront()
    await checkVue(bPage, after.data)
    pass('No11 Vue B filtered 3 rows, 150000 due while No14 current due 230000')
    const blank = (await compare(bCtx, b, m2, m2)).data
    assert.deepEqual([blank.kpi.total_customers, blank.kpi.debt, blank.kpi.average, blank.kpi.conversion], [5, 230000, null, null])
    await period(bPage, m2, m2)
    await checkVue(bPage, blank)
    await shot(bPage, 'empty')
    pass('B empty month with cumulative 5 and debt 230000, no stale top')
    await bPage.close()

    const edgeId = addUser('edge47@example.test')
    const edgeCtx = await signed('edge47@example.test')
    const edgePage = await open(edgeCtx)
    await ready(edgePage)
    const edge = async (from = '2024-02') => {
      const { data } = await compare(edgeCtx, edgeId, from, from)
      await period(edgePage, from, from)
      await checkVue(edgePage, data)
      return data
    }
    const zero = addCustomer(edgeId, 'KH00001', '2023-12-31', '2024-02-01')
    const cancelled = addCustomer(edgeId, 'KH00002', '2023-12-31', '2024-02-29 23:59:59')
    insert(edgeId, cancelled, '2024-01-30', 'DH000001', 90000, 4, 0)
    const onlyCancelled = await edge('2024-01')
    assert.equal(onlyCancelled.top_customers.length, 0)
    assert.equal(onlyCancelled.kpi.orders, 0)
    const onlyConverted = await edge()
    assert.equal(onlyConverted.kpi.conversion, null)
    assert.equal(onlyConverted.kpi.converted, 2)
    await expect(edgePage.locator('[data-kpi="conversion"]')).toContainText('2 khách đã chuyển đổi')
    pass('Cancelled-only month, leap day old conversions / zero new, no orders')
    addCustomer(edgeId, 'KH00003', '2024-02-29 23:59:59')
    const over = await edge()
    assert.equal(over.kpi.conversion, 200)
    assert.equal(over.top_customers.length, 0)
    pass('200% conversion and top empty, period still active')
    insert(edgeId, zero, '2024-03-01', 'DH000002', 0)
    const free = await edge('2024-03')
    assert.equal(free.top_customers[0].share, null)
    assert.equal(free.kpi.average, 0)
    assert.equal(free.kpi.orders, 1)
    pass('Zero-price order stays in top with null share, average zero')
    for (let i = 4; i <= 9; i++) {
      const customer = addCustomer(edgeId, 'KH0000' + i, '2023-12-01', '2023-12-01')
      insert(edgeId, customer, '2024-02-29', 'DH00000' + i, i < 8 ? 100000 : 50000)
      if (i === 8) {
        const five = await edge()
        assert.equal(five.top_customers.length, 5)
        assert.equal(five.top_customers[4].share, 11.1)
      }
    }
    insert(edgeId, cancelled, '2024-02-29', 'DH000010', 999999, 4, 0)
    const tie = await edge()
    assert.equal(tie.top_customers[4].code, 'KH00008')
    assert.equal(tie.top_customers[4].share, 10)
    assert.deepEqual(tie, (await compare(edgeCtx, edgeId, '2024-02', '2024-02')).data)
    pass('Exactly five, tie for fifth out of six, cancelled-only customer excluded')
    sql("INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price," +
      "total_amount,payment_status,paid_amount) SELECT " + edgeId + "," + zero +
      ",CONCAT('L',seq),'2024-04-01','Large',999,999999999,998999999001,1,0 FROM seq_1_to_10001")
    const large = await edge('2024-04')
    assert.equal(large.kpi.revenue, '9990998990009001')
    assert.equal(large.kpi.debt, '9990998990009001')
    assert.equal(large.kpi.average, 998999999001)
    await checkMetricLayout(edgePage)
    await shot(edgePage, 'large-debt')
    await verify()
    sql("UPDATE orders SET payment_status=3, paid_amount=total_amount WHERE user_id=" + edgeId +
      " AND order_date='2024-04-01' AND payment_status=1")
    const paid = await edge('2024-04')
    assert.equal(paid.kpi.paid, large.kpi.revenue)
    assert.equal(paid.kpi.debt, 0)
    await checkMetricLayout(edgePage, shot)
    pass('10001 orders, exact amounts on one line in 4/2/1 columns without overflow')
    sql("UPDATE customers SET name=CONVERT(0xEFBBBF20EFBBBF USING utf8mb4) WHERE id=" + zero)
    await edge('2024-03')
    await expect(edgePage.locator(top + ' a')).toHaveText('KH00001')
    pass('Legacy blank name still has a visible No9 link using customer code')
    const oldLogin = await signed('edge47@example.test')
    const version = Number(sql('SELECT session_version FROM users WHERE id=' + edgeId))
    await post(admin, api + 'users.php', { action: 'lock', id: edgeId })
    await button(edgePage, 'Xem báo cáo')
    await edgePage.locator('#identifier').waitFor()
    assert.equal((await http(edgeCtx, url(), 403)).errors.reason, 'session_required')
    await edgePage.close()
    pass('Admin locked account during active session, real report 403 and login')
    await post(admin, api + 'users.php', { action: 'unlock', id: edgeId })
    assert.ok(Number(sql('SELECT session_version FROM users WHERE id=' + edgeId)) > version)
    assert.equal((await http(oldLogin, url(), 403)).errors.reason, 'session_required')
    await login(oldLogin, 'edge47@example.test')
    await compare(oldLogin, edgeId)
    pass('Unlock does not revive an older session, fresh login succeeds')

    await verify()
    const live = addUser('live47@example.test')
    const lead = addCustomer(live, 'KH00001', now + '-01')
    const liveCtx = await signed('live47@example.test')
    const edit = await open(liveCtx, 'orders/new?customer_id=' + lead)
    await edit.locator('#product_name').fill('Gói thử No14')
    await edit.locator('#quantity').fill('2')
    await edit.locator('#unit_price').fill('100000')
    const missingCsrf = await http(liveCtx, api + 'order-create.php', 403, { method: 'POST', data: {} })
    assert.equal(missingCsrf.errors.reason, 'invalid_csrf')
    let stamp
    let order
    for (const [status, total, paid] of [[2, 200000, 50000], [3, 300000, 300000], [4, 0, 0]]) {
      if (order) await edit.goto(web + '#orders/edit?id=' + order)
      if (status === 3) await edit.locator('#quantity').fill('3')
      await edit.locator('#payment_status').selectOption(String(status))
      if (status === 2) await edit.locator('#paid_amount').fill('50000')
      await button(edit, 'Xác nhận')
      await button(edit, order ? 'Cập nhật' : 'Đăng ký')
      await edit.getByText(/thành công đơn hàng/).waitFor()
      order = Number(sql('SELECT id FROM orders WHERE user_id=' + live))
      assert.ok(order)
      const current = sql('SELECT converted_at FROM customers WHERE id=' + lead)
      assert.ok(current.startsWith(now))
      stamp ??= current
      assert.equal(current, stamp)
      const no9 = (await http(liveCtx, detail(lead))).data
      assert.equal(no9.customer.converted_at, stamp)
      assert.deepEqual([no9.totals.order_count, Number(no9.totals.revenue), Number(no9.totals.paid)],
        [status === 4 ? 0 : 1, total, paid])
      const { data } = await compare(liveCtx, live)
      assert.deepEqual([data.kpi.converted, data.kpi.revenue, data.kpi.paid, data.kpi.debt], [1, total, paid, total - paid])
      await edit.goto(web + '#reports')
      await checkVue(edit, data)
      await checkOrders(liveCtx, first, now, 1, total, paid)
      await filterOrders(edit, first, now, 1, total, paid)
      await expect(edit.locator('tbody .badge')).toHaveAttribute('data-status', String(status))
      pass('No12/13 → No9, No11 & No14, status ' + status + ' stable converted_at')
    }
    {
      const item = api + 'orders.php'
      assert.equal((await http(liveCtx, item, 403, { method: 'DELETE', data: { id: order } })).errors.reason, 'invalid_csrf')
      await post(owners[2], item, { id: order }, 'DELETE', 404)
      const stale = await post(liveCtx, item, { id: order, session_marker: '0'.repeat(32) }, 'DELETE', 409)
      assert.equal(stale.errors.reason, 'session_changed')
      await deleteOrder(edit, 'DH000001', 0, 0, 0)
      await checkOrders(liveCtx, first, now, 0, 0, 0)
      const result = (await compare(liveCtx, live)).data
      assert.equal(result.kpi.converted, 1)
      assert.equal((await http(liveCtx, detail(lead))).data.customer.converted_at, stamp)
      await edit.goto(web + '#reports')
      await checkVue(edit, result)
      pass('No11 Vue DELETE requires CSRF, cross-owner blocked, cancelled row removed without reversing conversion')
      const remaining = await open(bCtx, 'orders')
      await filterOrders(remaining, m1, m3, 3, 500000, 350000)
      await deleteOrder(remaining, 'DH000006', 2, 200000, 50000)
      await checkOrders(bCtx, m1, m3, 2, 200000, 50000)
      const partial = (await compare(bCtx, b, m1, m3)).data
      assert.deepEqual([partial.kpi.revenue, partial.kpi.paid, partial.kpi.debt, partial.kpi.average], [200000, 50000, 230000, 200000])
      assert.equal(Number((await http(bCtx, detail(d))).data.totals.revenue), 200000)
      await remaining.goto(web + '#reports')
      await ready(remaining)
      await period(remaining, m1, m3)
      await checkVue(remaining, partial)
      await remaining.close()
      pass('No11 Vue DELETE paid 300000, No9/No14 Vue and period SQL reconcile')
    }
    await edit.close()
    await verify()
    // Keep the same component alive across midnight in Vietnam.
    const storageState = await ctx.storageState()
    for (const [day, next] of [['2026-11-30', 12], ['2026-12-31', 1], ['2025-02-28', 3], ['2024-02-29', 3]]) {
      const clockCtx = await browser.newContext({ timezoneId: 'America/Los_Angeles', storageState })
      const tab = await clockCtx.newPage()
      tab.on('pageerror', e => errors.push(e.message))
      tab.setDefaultTimeout(6500)
      await tab.clock.install({ time: new Date(day + 'T16:59:00Z') })
      await tab.goto(web + '#reports')
      await ready(tab)
      const ym = day.slice(0, 7)
      const nextMonth = month(ym, 1)
      await expect(tab.locator('#from')).toHaveValue(displayMonth(month(ym, -11)))
      await expect(tab.locator('#to')).toHaveValue(displayMonth(ym))
      if (next === 3) await tab.locator('#from').fill('01/' + ym.slice(0, 4))
      const months = tab.locator('.months button')
      const forward = tab.getByRole('button', { name: 'Năm sau' })
      if (next !== 12) {
        await button(tab, 'Chọn đến tháng')
        await expect(next === 1 ? forward : months.nth(next - 1)).toBeDisabled()
      }
      await tab.clock.fastForward(120000)
      if (next === 12) await button(tab, 'Chọn đến tháng')
      if (next === 1) await forward.click()
      await expect(months.nth(next - 1)).toBeEnabled()
      if (next === 12 || next === 1) await reviewShot(tab, 'rollover-' + next)
      await button(tab, 'Đóng')
      if (next === 3) await expect(tab.locator('#from')).toHaveValue('01/' + ym.slice(0, 4))
      await expect(tab.locator('#to')).toHaveValue(displayMonth(ym))
      const december = next === 12 && money(expected(sql, 1, nextMonth, nextMonth).data.kpi.revenue)
      if (next === 12) {
        await tab.locator('#from').fill('12/2026')
        await tab.locator('#to').fill('12/2026')
        await tab.locator('#to').press('Enter')
        await expect(kpi(tab, 'revenue')).toHaveText(december)
      }
      for (const field of ['từ', 'đến']) {
        await button(tab, 'Chọn ' + field + ' tháng')
        for (let i = 0; i < 2 && await forward.isEnabled(); i++) await forward.click()
        if (next < 12) await expect(months.nth(next)).toBeDisabled()
        await months.nth(next - 1).click()
      }
      await expect(tab.locator('#from')).toHaveValue(displayMonth(nextMonth))
      await expect(tab.locator('#to')).toHaveValue(displayMonth(nextMonth))
      if (next === 12) {
        await button(tab, 'Xem báo cáo')
        await expect(kpi(tab, 'revenue')).toHaveText(december)
      }
      await clockCtx.close()
      console.log('FIX-01 ' + day + ' → ' + nextMonth + ' both pickers in Los Angeles')
    }
    const fresh = await signed(user(1))
    const frozen = await snapshot(first, now, () => insert(1, 1, now + '-01', 'DH000049', 12345, 1, 0))
    assert.deepEqual(frozen, seed[1])
    const newer = (await compare(fresh, 1)).data
    assert.equal(newer.kpi.revenue, 9372345)
    assert.equal(newer.kpi.debt, 5412345)
    pass('Concurrent insert after first SELECT: stable snapshot, next GET includes new order')
    const failurePage = await open(fresh)
    await ready(failurePage)
    await unavailable(async () => {
      const response = await http(fresh, url(), 500)
      assert.equal(response.data, null)
      assert.doesNotMatch(JSON.stringify(response), /test47|SQLSTATE|PDO|\.php|stack trace/i)
      await button(failurePage, 'Xem báo cáo')
      await failurePage.getByText('Chưa thể kiểm tra phiên đăng nhập.').waitFor()
      await expect(failurePage.locator('.metrics')).toHaveCount(0)
    })
    await button(failurePage, 'Thử lại')
    await checkVue(failurePage, newer)
    await failurePage.close()
    pass('Real PHP 500 on missing private DB, no internal data, retry restored')

    pass('FIX-01 calendar boundaries, both fields, manual input and Enter')
    await verify()
    const rates = addUser('rates47@example.test')
    const client = addCustomer(rates, 'KH00001', '2020-01-01', '2020-01-01')
    const rateCtx = await signed('rates47@example.test')
    const report = await open(rateCtx)
    await ready(report)
    const trend = report.locator('[data-kpi="revenue"] strong')
    const cases = [
      [0, 0, null], [0, 100000, null], [100000, 100000, 0],
      [100000, 100001, 0], [100001, 100000, 0], [100000, 0, -100],
      [100000, 150000, 50], [600000, 500000, -16.7],
      [100000000, 100049999, 0], [100000000, 100050000, 0.1], [100000000, 99950000, -0.1],
    ]
    for (const [i, [base, current, rate]] of cases.entries()) {
      const ym = month('2021-02', i * 2)
      const code = n => 'DH' + String(i * 2 + n).padStart(6, '0')
      insert(rates, client, month(ym, -1) + '-01', code(1), base)
      insert(rates, client, ym + '-01', code(2), current)
      const { data } = await compare(rateCtx, rates, ym, ym)
      assert.equal(data.kpi.change.revenue, rate)
      await period(report, ym, ym)
      await checkVue(report, data)
      const direction = base ? Math.sign(current - base) : null
      const arrow = direction === 1 ? '▲ ' : direction === -1 ? '▼ ' : ''
      const label = rate === null ? '—' : arrow + rate.toLocaleString('vi-VN') + '%'
      assert.equal((await trend.innerText()).trim(), label)
      assert.equal(await trend.getAttribute('class'), direction === 1 ? 'up' : direction === -1 ? 'down' : '')
      assert.equal(data.kpi.change_direction.revenue, direction)
      if ([2, 3, 4].includes(i)) await reviewShot(report, ['equal', 'increase', 'decrease'][i - 2])
      pass('FIX-02 ' + base + ' → ' + current + ' ' + label)
    }

    insert(rates, client, '2024-01-31', 'DH000100', 3)
    sql("INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,unit_price," +
      "total_amount,payment_status,paid_amount) SELECT " + rates + "," + client +
      ",CONCAT('DH',LPAD(100+seq,6,'0')),'2024-02-01','Large',1000,999999999,999999999000,3,999999999000 FROM seq_1_to_100")
    insert(rates, client, '2024-02-29', 'DH000201', 99998)
    insert(rates, client, '2024-03-01', 'DH000202', 500, 1, 0)
    const feb = '2024-02'
    const tenths = ((99999999999998n - 3n) * 1000n + 1n) / 3n
    const exact = String(tenths / 10n) + '.' + tenths % 10n
    const febKpi = (await http(rateCtx, url(feb, feb))).data.kpi
    await period(report, feb, feb)
    await ready(report)
    assert.deepEqual([febKpi.revenue, febKpi.orders, febKpi.paid, febKpi.debt], [99999999999998, 101, 99999999999998, 500])
    assert.equal(febKpi.change.revenue, exact)
    await expect(trend).toHaveText('▲ 3.333.333.333.333.166,7%')
    await expect(trend).toHaveClass('up')
    await checkVue(report, (await compare(rateCtx, rates, feb, feb)).data)
    await reviewShot(report, 'exact-percent')
    await report.close()
    pass('FIX-03 101 orders, BigInt = SQL = GET = Vue 3.333.333.333.333.166,7%')
    assert.deepEqual(errors, [])
    console.log('No14', passed, 'groups passed, no browser errors')
  } finally {
    await browser.close()
  }
}

async function checkMetricLayout(page, shot) {
  const viewport = page.viewportSize()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, columns] of [
    [1440, 4], [1920, 4], [1420, 4], [1419, 2], [1280, 2], [1024, 2], [901, 2],
    [768, 2], [761, 2], [760, 1], [430, 1], [390, 1], [375, 1], [320, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 })
    const layout = await page.locator('[data-kpi]').evaluateAll(cards => {
      const lastFour = cards.slice(3)
      const values = lastFour.map(card => {
        const value = card.querySelector('dd')
        const range = document.createRange()
        range.selectNodeContents(value)
        const box = value.getBoundingClientRect()
        const text = range.getBoundingClientRect()
        return {
          key: card.dataset.kpi,
          row: card.getBoundingClientRect().top,
          fits: text.height <= parseFloat(getComputedStyle(value).lineHeight) + 1
            && text.left >= box.left - 1 && text.right <= box.right + 1,
        }
      })
      return { values, overflow: document.documentElement.scrollWidth > innerWidth }
    })
    assert.equal(layout.overflow, false, 'page overflow at ' + width)
    for (const { key, fits } of layout.values) assert.ok(fits, key + ' wrapped or clipped at ' + width)
    const rows = Object.values(Object.groupBy(layout.values, item => item.row))
    assert.deepEqual(rows.map(row => row.length), Array(4 / columns).fill(columns), 'columns at ' + width)
    if ([1440, 1024, 390].includes(width)) await shot?.(page, 'large-' + width)
  }
  await page.setViewportSize(viewport)
}

isolated(run).catch(error => {
  console.error(error.stack)
  process.exitCode = 1
})
