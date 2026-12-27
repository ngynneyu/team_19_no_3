const assert = require('node:assert/strict')
const { expect } = require('@playwright/test')
const { reconcile, counts, baseline } = require('./database.cjs')

module.exports = async function run40({ browser, web, api, sql, login, password }) {
  const today = sql('SELECT CURRENT_DATE')
  const stamp = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' })
  const passed = new Set()
  function check(key, result) {
    assert.ok(!passed.has(key), key)
    passed.add(key)
    console.log(stamp(), 'PASS', key, result)
  }
  const ctx = async email => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    c.setDefaultTimeout(8000)
    if (email) await login(c, email)
    return c
  }
  async function http(c, path, status = 200, method = 'GET', data, csrf, base = api) {
    const r = await c.request.fetch(base + path, {
      method, data, headers: csrf ? { 'X-CSRF-Token': csrf } : {},
    })
    assert.equal(r.status(), status, method + ' ' + path.split('?')[0] + ' ' + r.status() + ' expected ' + status)
    const j = await r.json()
    assert.deepEqual(Object.keys(j).sort(), ['code', 'data', 'errors', 'message', 'success'])
    assert.equal(j.success, status < 400)
    assert.equal(j.code, status)
    if (!j.success) {
      assert.equal(j.data, null)
      assert.doesNotMatch(j.message, /SQLSTATE|PDOException|Stack trace|\.php:/)
    }
    return j
  }
  const csrf = async c => (await http(c, 'csrf.php')).data.csrf_token
  const users = []
  async function actor(label) {
    const email = 't4-' + label + '@example.test'
    const id = Number(sql(`INSERT INTO users(email,password,name,avatar,status)
      SELECT '${email}',password,'Demo ${label}','',1 FROM users WHERE id=1; SELECT LAST_INSERT_ID()`))
    assert.ok(id > 4)
    users.push(id)
    const c = await ctx(email)
    const page = await c.newPage()
    const el = selector => page.locator(selector)
    const button = name => page.getByRole('button', { name, exact: true })
    const go = hash => page.goto(web + '#' + hash)
    const shot = async name => {
      if (!process.env.NO40_SHOTS) return
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await page.screenshot({
        fullPage: true, path: process.env.NO40_SHOTS + '/' + name + '.png',
        style: '.customer-info dd:has(a) { background: #c7d2df !important; } ' +
          '.customer-info a { visibility: hidden !important; transition: none !important; }',
      })
    }
    const response = async (endpoint, action, status = 200, method = 'GET') => {
      const [r] = await Promise.all([page.waitForResponse(r => r.url().split('?')[0] === api + endpoint &&
        r.request().method() === method), action()])
      assert.equal(r.status(), status, endpoint)
      const json = await r.json()
      assert.equal(json.code, status)
      return json.data
    }
    return { c, id, page, email, el, button, go, shot, response }
  }
  const state = { sql, password, ctx, actor, http, csrf, api, web, today, check, expect, ref: (...args) => reconcile(sql, ...args) }
  console.log('START', today, stamp(), browser.version(), web, api)
  try {
    await require('./money.cjs')(state)
    await require('./access.cjs')(state)
    await require('./journey.cjs')(state)
    assert.equal(sql('SELECT CURRENT_DATE'), today, 'Retry after midnight')
    console.log('NO40', passed.size, 'passed')
  } finally {
    for (const c of browser.contexts()) await c.close()
    if (users.length) {
      const ids = users.join(',')
      sql(`START TRANSACTION;
        DELETE FROM customer_activities WHERE user_id IN (${ids});
        DELETE FROM orders WHERE user_id IN (${ids});
        DELETE FROM customers WHERE user_id IN (${ids});
        DELETE FROM users WHERE id IN (${ids}); COMMIT;`)
    }
    assert.equal(sql(counts), baseline)
    console.log('CLEAN', stamp(), 'FK + counts', baseline)
  }
}
