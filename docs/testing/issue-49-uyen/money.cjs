const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const isolated = require('../../../tests/no50/env.cjs')
const fixtures = require('../../../tests/no50/fixtures.cjs')
const { snapshot } = require('../../../tests/no50/read.cjs')
const api = require('../../../tests/no50/http.cjs')
const vue = require('../../../tests/no50/vue.cjs')

isolated({}, async env => {
  const { sql, today, apps: [app] } = env
  const f = fixtures(env)
  const a = f.user('U1')
  const b = f.user('U2')
  const capture = () => sql('SOURCE docs/testing/issue-49-uyen/snapshot.sql')
  await env.verify()
  const initial = capture()
  console.log('SQL BEFORE\n' + initial)
  const cidA = f.client(a, 1, f.at(-1), f.at(-1), today + ' 23:59:59')
  const cidB = f.client(b, 1, f.at(-1))
  f.order(a, cidA, 1, 100000, 1)
  f.order(a, cidA, 2, 200000, 2, 50000)
  f.order(a, cidA, 3, 300000, 3, 300000)
  f.order(a, cidA, 4, 900000, 4)
  f.order(b, cidB, 1, 410000, 2, 60000)
  const ctxA = await api.login(env, a.email)
  const ctxB = await api.login(env, b.email)
  const other = () => sql('SELECT * FROM customers WHERE user_id=' + b.id + '; SELECT * FROM orders WHERE user_id=' + b.id)
  const beforeB = other()
  await env.verify()
  const resource = 'customer_activity.php?customer_id=' + cidA
  const history = await api.http(ctxA, app.api + resource)
  await api.http(ctxA, app.api + 'customer_activity.php', 200, 'POST', {
    customer_id: cidA,
    activity_type: 2,
    activity_at: f.day(-1) + ' 00:00:00',
    next_contact_at: today + ' 23:59:59',
    content: 'Hai lần chăm sóc',
  }, history.csrf_token)
  const populated = capture()
  console.log('SQL AFTER\n' + populated)
  for (const [actor, ctx, cid, expected] of [
    [a, ctxA, cidA, [3, 600000, 350000, 250000]],
    [b, ctxB, cidB, [1, 410000, 60000, 350000]],
  ]) {
    const s = snapshot(sql, actor.id, f.month(-1), f.month(-1), today)
    const c = s.customers[0]
    assert.deepEqual([c.order_count, c.revenue, c.paid, c.outstanding], expected)
    await api.compare(app, ctx, s, true)
    await vue.compare(app, ctx, s, 'Money-' + actor.key, true)
    const page = await ctx.newPage()
    const target = app.api + 'customer-detail.php?id=' + cid
    const pending = page.waitForResponse(r => r.url() === target)
    const url = app.web + '#customer?id=' + cid
    await page.goto(url)
    const response = await pending
    const payload = await response.json()
    assert.equal(response.status(), 200)
    await page.locator('.customer-detail h1').waitFor()
    const redact = (key, value) => /token|marker|password|cookie|session/i.test(key) ? undefined : value
    console.log('Vue', url, response.request().method(), target, response.status(), JSON.stringify(payload, redact))
    await page.screenshot({path: path.join(__dirname, 'money-' + actor.key + '.png'), fullPage: true})
    await page.close()
  }
  assert.equal(other(), beforeB)
  assert.equal(capture(), populated)
  console.log('PASS exact four-order money case, two visits, independent owners, SQL = HTTP = Vue; reads leave DB unchanged')
  await require('./customers.cjs')({sql, app, ctxA, ctxB, owner: a, today})
}).catch(error => {
  console.error(error.stack)
  process.exitCode = 1
})
