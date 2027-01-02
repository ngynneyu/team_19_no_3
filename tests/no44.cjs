// From the repo root: node tests/no44.cjs [--t2] [--shots] [--draft=47|--draft=48]
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { expect } = require('@playwright/test')
const isolated = require('./no44-env.cjs')
const evidence = 'docs/testing/issue-44-no9/'
const password = fs.readFileSync('database/01_admins_users.sql', 'utf8').match(/local: (\S+)/)[1]
const activity = 'customer_activity.php'
const types = ['', 'Gọi điện', 'Gặp mặt', 'Nhắn tin', 'Email', 'Khác']
const draft = process.argv.find(x => x.startsWith('--draft='))?.slice(8) ?? ''
let passed = 0
function check(id, description) { console.log('PASS', ++passed, id, description) }

async function run(env) {
  const { sql, tag, today, api, browser, verify, web } = env
  const errors = []
  const at = (days, time) => {
    const date = new Date(today + 'T00:00:00Z')
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10) + ' ' + time
  }
  const account = label => {
    const email = tag + '-' + label + '@example.test'
    const id = Number(sql(`INSERT INTO users(email,password,name,avatar,status)
      SELECT '${email}',password,'Kiểm thử ${label}','',1 FROM users WHERE id=1; SELECT LAST_INSERT_ID()`))
    assert.ok(Number.isSafeInteger(id) && id > 4)
    return { email, id }
  }
  const customer = (uid, label, code) => {
    const id = Number(sql(`INSERT INTO customers(user_id,code,name,customer_type,converted_at,note,created)
      VALUES(${uid},'${code}','Khách ${label}',2,CURRENT_DATE-INTERVAL 6 DAY,'${tag}',CURRENT_DATE-INTERVAL 7 DAY);
      SELECT LAST_INSERT_ID()`))
    assert.ok(Number.isSafeInteger(id) && id > 48)
    return id
  }
  const snapshots = () => sql(['customers', 'orders', 'customer_activities'].map(t =>
    `SELECT * FROM ${t} ORDER BY id;`).join('\n'))
  async function http(ctx, url, status = 200, method = 'GET', data, token, base = api) {
    const res = await ctx.request.fetch(base + url, {
      method, data, headers: token ? { 'X-CSRF-Token': token } : {},
    })
    const j = await res.json()
    assert.equal(res.status(), status, method + ' ' + url + ' HTTP ' + res.status())
    assert.deepEqual(Object.keys(j).sort(), ['code', 'data', 'errors', 'message', 'success'])
    assert.equal(j.code, status)
    assert.equal(j.success, status === 200)
    assert.ok(typeof j.message === 'string' && j.errors && !Array.isArray(j.errors))
    if (status !== 200) assert.equal(j.data, null)
    else if (url === activity) assert.deepEqual(j, { success: true, code: 200, message: 'OK', data: null, errors: {} })
    return j
  }
  const login = (ctx, identifier) => http(ctx, 'login.php', 200, 'POST', { identifier, password })
  const logout = ctx => http(ctx, 'logout.php', 200, 'POST', {})
  async function context(identifier, timezoneId = 'Asia/Ho_Chi_Minh') {
    const ctx = await browser.newContext({ timezoneId, viewport: { width: 1440, height: 930 } })
    ctx.setDefaultTimeout(8000)
    ctx.on('weberror', e => errors.push(e.error().name))
    if (identifier) await login(ctx, identifier)
    return ctx
  }
  async function shot(page, name) {
    if (!process.argv.includes('--shots')) return
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: evidence + (draft || 'popup') + '-' + name + '.png',
      fullPage: true, animations: 'disabled' })
  }
  await verify()
  const users = []
  try {
    const u = account('A')
    users.push(u)
    const v = account('B')
    users.push(v)
    const x = customer(u.id, 'X', 'KH00001')
    const y = customer(u.id, 'Y', 'KH00002')
    const z = customer(v.id, 'Z', 'KH00001')
    sql(`INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
      VALUES (${u.id},${x},'DH000001',CURRENT_DATE,'Bút',2,100000,200000,2,50000),
      (${u.id},${x},'DH000002',CURRENT_DATE-INTERVAL 1 DAY,'Sổ',1,90000,90000,4,0)`)
    console.log('U', u.id, 'V', v.id, 'X/Y/Z', x, y, z, 'T', today)
    const a = await context(u.email, 'America/Los_Angeles')
    const b = await context(v.email)
    const page = await a.newPage()
    const writes = []
    page.on('request', r => {
      if (r.url() === api + activity && ['POST', 'DELETE'].includes(r.method())) writes.push(r.method())
    })
    const get = (ctx, id) => http(ctx, activity + '?customer_id=' + id).then(j => j.data)
    const visit = (label, type = 1, time = at(-4, '08:15:11'), next = null, id = x) => ({
      customer_id: id, activity_type: type, activity_at: time, content: tag + '-' + label, next_contact_at: next,
    })
    const suite = { ...env, a, b, u, v, x, y, z, page, writes, login, logout, context, http, get, snapshots,
      shot, check, at, visit, types, activity, evidence, expect, password }
    await page.goto(web + '#customers')
    await require('./no44-journey.cjs')(suite)
    if (!draft) {
      await require('./no44-http.cjs')(suite)
      await require('./no44-errors.cjs')(suite)
    }
    assert.deepEqual(errors, [])
  } finally {
    await Promise.all(browser.contexts().map(c => c.close()))
    await verify()
    for (const { id, email } of users) {
      const owned = `SELECT id FROM customers WHERE user_id=${id} AND note='${tag}'`
      sql(`START TRANSACTION;
        DELETE FROM customer_activities WHERE user_id=${id} AND customer_id IN (${owned});
        DELETE FROM orders WHERE user_id=${id} AND customer_id IN (${owned});
        DELETE FROM customers WHERE user_id=${id} AND note='${tag}';
        DELETE FROM users WHERE id=${id} AND email='${email}'; COMMIT;`)
    }
  }
}

if (require.main === module) {
  isolated(draft, run).then(() => console.log('OK', draft || 'popup', passed, 'nhóm')).catch(error => {
    console.error(error.stack)
    process.exitCode = 1
  })
}
