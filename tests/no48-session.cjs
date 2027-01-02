// F / KT-02. CLI runner verifies the same disposable DB on PHP and SQL before calling.
const assert = require('node:assert/strict')
const { expect } = require('@playwright/test')

module.exports = async function ({ browser, web, api, sql, check, shot, password }) {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(web).hostname))
  assert.equal(new URL(api).hostname, new URL(web).hostname)
  const endpoint = api + '/reminders.php'
  const user = n => `user0${n}@example.test`
  const snapshot = () => ['customers', 'customer_activities', 'orders'].map(table =>
    sql(`SELECT * FROM ${table} WHERE user_id IN (1,2) ORDER BY id`)).join('\n')
  const before = snapshot()
  const unchanged = () => assert.ok(snapshot() === before, 'Dữ liệu CRM U1/U2 thay đổi ngoài dự kiến')
  const seed = {}
  for (const n of [1, 2]) {
    const ids = query => sql(query).split('\n').map(Number)
    const customers = ids(`SELECT id FROM customers WHERE user_id=${n} AND next_contact_at IS NOT NULL
      AND next_contact_at < CURRENT_DATE + INTERVAL 1 DAY ORDER BY next_contact_at,id LIMIT 10`)
    const orders = ids(`SELECT id FROM orders WHERE user_id=${n} AND payment_status IN (1,2) ORDER BY order_date,id LIMIT 10`)
    assert.deepEqual([customers.length, orders.length, customers[0], orders[0]], [10, 10, n === 1 ? 1 : 25, n === 1 ? 2 : 50])
    seed[n] = { customers, orders, name: sql(`SELECT name FROM users WHERE id=${n} AND status=1`),
      customer: sql(`SELECT name FROM customers WHERE user_id=${n} AND code='KH00001'`) }
  }

  const ctx = await browser.newContext()
  try {
    ctx.setDefaultTimeout(8000)
    const page = await ctx.newPage()
    const errors = []
    ctx.on('weberror', e => errors.push(e.error().message))
    const section = page.locator('.reminder-section')
    const retry = section.getByRole('button', { name: 'Thử lại' })
    const headers = { 'Access-Control-Allow-Origin': new URL(web).origin, 'Access-Control-Allow-Credentials': 'true' }
    let calls = 0
    ctx.on('request', r => { if (r.url().split('?')[0] === endpoint) calls++ })

    async function http(path, status = 200, data, csrf) {
      const res = await ctx.request.fetch(api + '/' + path, { method: data ? 'POST' : 'GET', data,
        headers: csrf ? { 'X-CSRF-Token': csrf } : {} })
      assert.equal(res.status(), status, path + ' HTTP ' + res.status())
      const j = await res.json()
      assert.deepEqual(Object.keys(j).sort(), ['code', 'data', 'errors', 'message', 'success'])
      assert.equal(j.code, status)
      assert.equal(j.success, status === 200)
      assert.ok(typeof j.message === 'string' && j.errors && !Array.isArray(j.errors) && typeof j.errors === 'object')
      if (status !== 200) assert.ok(j.data === null, path + ' trả dữ liệu khi từ chối')
      if (path.startsWith('reminders.php')) assert.match(res.headers()['cache-control'], /no-store/)
      return j
    }
    const login = identifier => http('login.php', 200, { identifier, password })
    const logout = () => http('logout.php', 200, {})
    const denied = async (label, reason = 'session_required') => {
      assert.deepEqual((await http('reminders.php', 403)).errors, { reason })
      unchanged()
      check(`F ${label}: GET 403 ${reason}, data=null, SQL U1/U2 không đổi`)
    }
    async function noData() {
      await expect(section).toHaveCount(0)
      await expect(page.locator('body')).not.toContainText('5.400.000')
      await expect(page.locator('a[href^="#orders/edit?id="], a[href^="#customer?id="]')).toHaveCount(0)
    }
    async function view(n) {
      const ref = seed[n]
      await expect(page.getByRole('button', { name: 'Tài khoản của ' + ref.name, exact: true })).toBeVisible()
      await expect(section.locator('h2')).toContainText('Nhắc việc hôm nay')
      const tables = section.locator('table')
      await expect(tables).toHaveCount(2)
      for (const [table, prefix, ids] of [[tables.first(), '#customer?id=', ref.customers],
        [tables.last(), '#orders/edit?id=', ref.orders]]) {
        const links = table.locator(`tbody a[href^="${prefix}"]`)
        assert.deepEqual(await links.evaluateAll(as => as.map(a => a.hash)), ids.map(id => prefix + id))
      }
      await expect(section).toContainText(ref.customer)
      await expect(section).not.toContainText(seed[3 - n].customer)
      await expect(section).toContainText(/5\.400\.000\s*đ/)
      await expect(section.getByRole('alert')).toHaveCount(0)
    }
    async function get(path, action, status) {
      const [res] = await Promise.all([page.waitForResponse(r => r.url() === api + '/' + path && r.request().method() === 'GET'), action()])
      assert.equal(res.status(), status, path + ' HTTP ' + res.status())
      return (await res.json()).data
    }
    function owned(data, n) {
      assert.deepEqual(data.customers.map(c => c.id), seed[n].customers)
      assert.deepEqual(data.orders.map(o => o.id), seed[n].orders)
      assert.deepEqual([data.orders[0].customer_id, data.debt_count, data.debt], [seed[n].customers[0], 24, '5400000'])
    }
    async function home(n, action) {
      owned(await get('reminders.php', action, 200), n)
      await view(n)
    }

    await denied('Guest')
    await page.goto(web)
    await expect(page.locator('#identifier')).toBeVisible()
    await noData()
    await login('admin001')
    await denied('Admin', 'wrong_role')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Trang chủ Quản trị viên' })).toBeVisible()
    await noData()
    await logout()
    await denied('Sau logout')
    await page.goto('about:blank')
    await login(user(1))
    const status = () => sql("SELECT status FROM users WHERE id=1 AND email='user01@example.test'")
    assert.equal(status(), '1')
    try {
      sql('UPDATE users SET status=2,updated=updated WHERE id=1 AND status=1')
      assert.equal(status(), '2')
      await denied('Khóa U1 giữa phiên')
    } finally {
      sql('UPDATE users SET status=1,updated=updated WHERE id=1 AND status=2')
      assert.equal(status(), '1')
    }
    await http('session.php', 401)

    for (const n of [1, 2]) {
      const other = 3 - n
      const [cid, oid] = [seed[n].customers[0], seed[n].orders[0]]
      const [foreign, foreignOrder] = [seed[other].customers[0], seed[other].orders[0]]
      const { data: account } = await login(user(n))
      const { data } = await http(`reminders.php?user_id=${other}&today=1970-01-01&limit=1&sort=desc&payment_status[]=4`)
      assert.ok(account.session_marker && data.session_marker === account.session_marker, 'Sai phiên Home')
      owned(data, n)
      const detail = `customer-detail.php?id=${foreign}`
      const edit = `order-edit.php?id=${foreignOrder}`
      const history = 'customer_activity.php'
      const form = (await http(`order-edit.php?id=${oid}&user_id=${other}`)).data
      const care = (await http(`${history}?customer_id=${cid}&user_id=${other}`)).data
      assert.deepEqual([care.code, care.name, form.order.order_code, form.order.customer_id],
        ['KH00001', seed[n].customer, 'DH000002', cid])
      for (const path of [detail, edit, `${history}?customer_id=${foreign}`]) await http(`${path}&user_id=${other}`, 404)
      const activity = { customer_id: cid, activity_type: 1, activity_at: care.server_time, content: 'KT-02', user_id: other }
      const update = { ...form.order, note: 'KT-02', form_id: form.form_id, user_id: other, action: 'update' }
      const own = `order-edit.php?id=${oid}`
      await http(history, 404, { ...activity, customer_id: foreign }, care.csrf_token)
      await http(own, 200, { ...update, action: 'validate' }, form.csrf_token)
      await http(edit, 404, { ...update, customer_id: foreign }, form.csrf_token)
      for (const token of [undefined, 'invalid']) {
        for (const [path, body] of [[history, activity], [own, update]]) {
          assert.equal((await http(path, 403, body, token)).errors.reason, 'invalid_csrf')
        }
      }
      unchanged()
      check(`F U${n}: chủ giả bị bỏ qua, KH00001/${cid}, DH000002/${oid}; GET/POST chéo 404, CSRF thiếu/sai No9+13 403, SQL không đổi`)
      await get(detail, () => page.goto(web + `#customer?id=${foreign}`), 404)
      await expect(page).toHaveURL(web + '#customers')
      await expect(page.getByText('Không tìm thấy khách hàng.', { exact: true })).toBeVisible()
      await get(edit, () => page.goto(web + `#orders/edit?id=${foreignOrder}`), 404)
      await expect(page).toHaveURL(web + '#orders')
      await expect(page.getByPlaceholder('Tên sản phẩm')).toBeVisible()
      await expect(page.locator('#product_name, .detail-totals')).toHaveCount(0)
      await page.goto('about:blank')
      await logout()
      unchanged()
      check(`F U${n}: No9/${foreign} → No6, No13/${foreignOrder} → No11 sau 404; SQL U1/U2 không đổi`)
    }
    await login(user(1))
    for (const hash of ['profile', 'reports', 'unknown-48']) {
      await page.goto(web + '#' + hash)
      if (hash === 'profile') {
        const profile = page.locator('.profile-page')
        await expect(profile.getByRole('heading', { name: 'Hồ sơ cá nhân' })).toBeVisible()
        await expect(profile.locator('dd')).toHaveText(user(1))
        await expect(profile.locator('#profile-name')).toHaveValue(seed[1].name)
        await noData()
      } else if (hash === 'reports') {
        // No14 has its own debt card and customer links for this same User.
        await expect(section).toHaveCount(0)
        await expect(page.locator('[data-kpi="debt"] dd').first()).toHaveText('5.400.000 đ')
        await expect(page.locator('table[aria-labelledby="ranking"] a')).toHaveCount(5)
        await expect(page.locator('a[href^="#orders/edit?id="]')).toHaveCount(0)
      } else {
        await expect(page.locator('.menu-grid')).toBeVisible()
        await noData()
      }
      if (hash === 'unknown-48') await expect(page.locator('#navigation [aria-current]')).toHaveCount(0)
      else await expect(page.locator('#navigation [aria-current]')).toHaveAttribute('href', '#' + hash)
    }
    assert.equal(calls, 0)
    check('F Login, Admin, No9/13 → No6/11, profile, reports, route lạ: 0 GET nhắc việc')
    await page.goto('about:blank')
    await home(1, () => page.goto(web))
    await home(1, () => page.reload())
    await home(1, () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))))
    check('F Home mặc định, F5, visibilitychange: mỗi lần nhận HTTP 200 và đúng 10+10 ID U1')

    const logoutCount = calls
    let pendingLogout
    await page.route(api + '/logout.php', route => { pendingLogout = route }, { times: 1 })
    await page.getByRole('button', { name: /Tài khoản của/ }).click()
    await page.getByRole('button', { name: 'Logout' }).click()
    await expect.poll(() => pendingLogout?.request().method()).toBe('POST')
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await noData()
    await pendingLogout.continue()
    await expect(page.locator('#identifier')).toBeVisible()
    assert.equal(calls, logoutCount)
    await http('session.php', 401)
    check('F Menu tài khoản → Logout: gỡ bảng trước khi gửi POST, focus không phát GET, phiên 401')
    await login(user(1))

    async function failOnce(handler = route => route.abort()) {
      await page.route(endpoint, handler, { times: 1 })
      await page.reload()
      await expect(section.getByRole('alert')).toBeVisible()
      await expect(retry).toBeVisible()
      await expect(section.locator('table, .reminder-summary')).toHaveCount(0)
      await expect(section).not.toContainText(/Không có khách hàng|Không có đơn hàng|\b0\s*đ/)
      await expect(page.locator('.menu-grid a[href="#customers"]')).toBeVisible()
      await expect(page.getByRole('button', { name: /Tài khoản của/ })).toBeVisible()
    }
    for (const [label, handler] of [
      ['Mất mạng'],
      ['503', r => r.fulfill({ headers, status: 503, json: { success: false, code: 503, message: 'Lỗi', data: null, errors: {} } })],
      ['HTML 403', r => r.fulfill({ headers, status: 403, contentType: 'text/html', body: '<h1>Forbidden</h1>' })],
      ['JSON hỏng', r => r.fulfill({ headers, contentType: 'application/json', body: '{' })],
      ['Thiếu orders', async r => {
        const json = await (await r.fetch()).json()
        delete json.data.orders
        await r.fulfill({ headers, json })
      }],
    ]) {
      await failOnce(handler)
      if (label === '503') await shot?.('f-503', page)
      await home(1, () => retry.click())
      check(`F ${label}: cảnh báo riêng, còn menu, không bảng/0 giả → Thử lại 200, đúng ID U1`)
    }

    // Keep only the reply in flight. PHP has finished and released its session lock.
    async function hold(action, status, during) {
      let route
      await page.route(endpoint, r => { route = r }, { times: 1 })
      await action()
      await expect.poll(() => !!route).toBe(true)
      const response = await route.fetch()
      const request = route.request()
      try {
        assert.equal(response.status(), status)
        const json = await response.json()
        if (status === 200) owned(json.data, 1)
        else assert.equal(json.errors.reason, 'session_required')
        await expect(section.locator('h2')).toBeVisible()
        await expect(section.locator('table')).toHaveCount(0)
        await during()
      } finally {
        await route.fulfill({ response })
      }
      await expect.poll(() => !!(request.failure() || request.existingResponse())).toBe(true)
      await request.existingResponse()?.finished()
      return request.failure() ? 'hủy request' : 'nhận muộn'
    }
    const left = await hold(() => page.reload(), 200, async () => {
      await page.locator('#navigation a[href="#profile"]').click()
      await expect(page).toHaveURL(web + '#profile')
      await noData()
    })
    await noData()
    await home(1, () => page.goBack())
    check(`F Rời Home khi tải (${left}) → profile sạch → Back GET 200 U1`)

    await logout()
    await login(user(2)) // Shared cookie, no Vue storage event.
    await page.route(api + '/session.php', r => r.abort(), { times: 1 })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    const verify = page.getByRole('button', { name: 'Thử lại' })
    await expect(verify).toBeVisible()
    await noData()
    await expect(page.locator('.app-header')).toHaveCount(0)
    await shot?.('f-session-retry', page)
    await home(2, () => verify.click())
    check('F Cookie U1 → U2 không storage, focus lỗi: gỡ dữ liệu + header → Thử lại GET 200 đúng U2')

    await failOnce()
    await logout()
    await login(user(1))
    await home(1, () => retry.click())
    check('F Đổi cookie U2 → U1 trước Thử lại: đồng bộ header và bảng U1 theo phiên mới')
    for (const reason of ['wrong_role', 'session_required']) {
      await failOnce()
      await logout()
      if (reason === 'wrong_role') await login('admin001')
      const [res] = await Promise.all([page.waitForResponse(endpoint), retry.click()])
      assert.equal(res.status(), 403)
      assert.equal((await res.json()).errors.reason, reason)
      await expect(page.locator('#identifier')).toBeVisible()
      await noData()
      if (reason === 'wrong_role') {
        assert.equal((await http('session.php')).data.role, 'admin')
        await logout()
        await login(user(1))
      }
      check(`F GET thật 403 ${reason}: về đăng nhập, xóa dữ liệu${reason === 'wrong_role' ? ', giữ phiên Admin' : ''}`)
    }

    const tab = await ctx.newPage()
    async function signInTab(identifier) {
      await tab.goto(web)
      await tab.locator('#identifier').fill(identifier)
      await tab.locator('#password').fill(password)
      await tab.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    }
    async function signOutTab() {
      await tab.getByRole('button', { name: /Tài khoản của/ }).click()
      await tab.getByRole('button', { name: 'Logout' }).click()
      await expect(tab.locator('#identifier')).toBeVisible()
      await expect(page.locator('#identifier')).toBeVisible()
      await noData()
      await http('session.php', 401)
      await tab.goto('about:blank')
    }
    for (const status of [200, 403]) {
      await login(user(1))
      await home(1, () => page.reload())
      if (status === 403) {
        await failOnce()
        await logout() // The still-open U1 view will receive a real session_required on retry.
      }
      const result = await hold(() => status === 200 ? page.reload() : retry.click(), status, async () => {
        if (status === 200) await logout()
        await home(2, () => signInTab(user(2)))
        await expect(tab.locator('.reminder-section a[href="#orders/edit?id=50"]')).toBeVisible()
      })
      await view(2)
      assert.equal((await http('session.php')).data.name, seed[2].name)
      if (status === 200) await shot?.('f-tab-u2', page)
      await signOutTab()
      check(`F Hai tab: giữ HTTP ${status} thật từ màn U1 → đăng nhập U2 → thả (${result}), chỉ còn U2 → Logout cả hai, phiên 401`)
    }
    await login(user(1))
    await home(1, () => page.reload())
    await logout()
    const count = calls
    await signInTab('admin001')
    for (const p of [page, tab]) await expect(p.getByRole('heading', { name: 'Trang chủ Quản trị viên' })).toBeVisible()
    await noData()
    await signOutTab()
    assert.equal(calls, count)
    unchanged()
    assert.deepEqual(errors, [])
    check('F Storage User → Admin → Logout: hai tab, 0 GET nhắc việc mới, SQL U1/U2 không đổi, không lỗi JS')
  } finally {
    await ctx.close()
  }
}
