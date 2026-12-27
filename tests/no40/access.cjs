const assert = require('node:assert/strict')
const { setTimeout: delay } = require('node:timers/promises')

module.exports = async function access({ password, ref, ctx, actor, http, csrf, api, web, today, sql, check, expect }) {
  const admin = await ctx('admin001')
  const a = await ctx('user01@example.test')
  const b = await ctx('user02@example.test')
  const activity = 'customer_activity.php'
  const history = id => activity + '?customer_id=' + id
  const yesterday = sql('SELECT CURRENT_DATE - INTERVAL 1 DAY')
  const visit = { customer_id: 1, activity_type: 1, activity_at: yesterday + ' 09:00:00', content: 'T4', next_contact_at: null }
  const snapshot = () => sql('SELECT * FROM customers ORDER BY id; SELECT * FROM orders ORDER BY id; SELECT * FROM customer_activities ORDER BY id;')
  const before = snapshot()
  for (const n of [3, 4]) {
    const inactive = await ctx()
    const identifier = sql('SELECT email FROM users WHERE id=' + n)
    await http(inactive, 'login.php', 403, 'POST', { identifier, password })
    await http(inactive, 'session.php', 401)
  }
  assert.equal((await http(a, 'users.php', 403)).errors.reason, 'wrong_role')
  const expired = await ctx('user01@example.test')
  await expired.clearCookies()
  await http(expired, 'session.php', 401)
  assert.equal((await http(expired, 'orders.php', 403)).errors.reason, 'session_required')
  check('P-status', 'Users 3/4 denied 403, User → Admin 403 wrong_role, removed cookie 401/403')
  for (const [owner, client, cid] of [[1, a, 1], [2, b, 25]]) {
    const amounts = [[3600000, 0], [2880000, 1080000], [2880000, 2880000], [0, 0]]
    for (const [i, [gross, paid]] of amounts.entries()) {
      const r = ref(owner, cid, { states: String(i + 1), size: 20 })
      const d = (await http(client, 'orders.php?per_page=20&payment_status[]=' + (i + 1))).data
      assert.deepEqual(r.amounts, [12, i === 3 ? 0 : 12, gross, paid, gross - paid])
      assert.deepEqual(d.items.map(row => row.id), r.ids)
      assert.deepEqual([d.total, d.totals.revenue, d.totals.paid, d.totals.outstanding],
        [12, String(gross), String(paid), String(gross - paid)])
    }
    check('S' + owner, 'No11 statuses 1…4, each 12, SQL IDs + amounts = HTTP')
  }
  for (const [who, client] of [['guest', await ctx()], ['admin', admin], ['logout', await ctx('user02@example.test')]]) {
    if (who === 'logout') await http(client, 'logout.php', 200, 'POST')
    if (who !== 'admin') await http(client, 'session.php', 401)
    const reason = who === 'admin' ? 'wrong_role' : 'session_required'
    for (const path of ['customers.php', 'customer-detail.php?id=1', 'customer-create.php', 'customer-edit.php?id=1',
      'order-create.php', 'order-edit.php?id=1', 'orders.php', history(1)]) {
      assert.equal((await http(client, path, 403)).errors.reason, reason)
    }
    for (const method of ['POST', 'DELETE']) {
      assert.equal((await http(client, activity, 403, method, { ...visit, id: 1 })).errors.reason, reason)
    }
    assert.ok(before === snapshot())
    check('P-' + who, '8 GET + CS POST/DELETE 403 ' + reason + ', DB unchanged')
  }
  for (const [client, mine, other, foreignOrder, owner] of [[a, 1, 25, 49, 2], [b, 25, 1, 1, 1]]) {
    const edit = 'customer-edit.php?id='
    const f = (await http(client, edit + mine)).data
    const token = await csrf(client)
    const care = (await http(client, history(mine))).data.csrf_token
    const foreign = Number(sql('SELECT MIN(id) FROM customer_activities WHERE customer_id=' + other))
    const same = Number(sql(`SELECT MIN(id) FROM customer_activities WHERE user_id<>${owner} AND customer_id<>${mine}`))
    assert.ok(same > 0 && foreign > 0)
    for (const path of ['customer-detail.php?id=', edit]) await http(client, path + other, 404)
    for (const method of ['POST', 'PUT']) {
      await http(client, edit + other, 404, method, { ...f.fields, form_id: f.form_id, user_id: owner }, token)
    }
    await http(client, 'customers.php', 404, 'DELETE', { id: other, user_id: owner }, token)
    await http(client, history(other), 404)
    await http(client, activity, 404, 'POST', { ...visit, customer_id: other, user_id: owner }, care)
    for (const [customer_id, id] of [[other, foreign], [mine, foreign], [mine, same]]) {
      const r = await http(client, activity, 404, 'DELETE', { customer_id, id }, care)
      if (customer_id === mine) assert.equal(r.errors.reason, 'activity_missing')
    }
    const marker = (await http(client, 'orders.php')).data.session_marker
    await http(client, 'orders.php', 404, 'DELETE', { id: foreignOrder, user_id: owner, session_marker: marker }, token)
    await http(client, 'order-edit.php?id=' + foreignOrder, 404)
    for (const path of ['order-create.php', 'order-edit.php?id=' + (foreignOrder === 1 ? 49 : 1)]) {
      const form = (await http(client, path)).data
      const order = { action: 'validate', form_id: form.form_id, customer_id: other, order_date: today,
        product_name: 'T4', quantity: 1, unit_price: 1, payment_status: 1, note: '' }
      assert.ok((await http(client, path, 422, 'POST', order, form.csrf_token)).errors.customer_id)
      if (path.includes('edit')) await http(client, 'order-edit.php?id=' + foreignOrder, 404, 'POST',
        { ...order, action: 'update', customer_id: mine }, form.csrf_token)
    }
    for (const bad of [undefined, 'invalid']) {
      for (const method of ['POST', 'DELETE']) {
        const r = await http(client, activity, 403, method, { ...visit, customer_id: mine, id: same }, bad)
        assert.equal(r.errors.reason, 'invalid_csrf')
      }
      assert.equal((await http(client, 'customers.php', 403, 'DELETE', { id: mine }, bad)).errors.reason, 'invalid_csrf')
    }
    assert.ok(before === snapshot())
    check('P-' + mine, `KH${mine} → KH${other}/order#${foreignOrder}/CS#${foreign}, wrong customer CS#${same} 404, selection 422, CSRF 403, DB unchanged`)
  }
  const page = await a.newPage()
  await page.goto(web + '#customers')
  const rows = page.locator('tbody tr')
  const size = page.getByLabel('Dòng mỗi trang')
  for (const n of [10, 20]) {
    if (n === 20) await size.selectOption('20')
    const all = []
    for (let i = 0; i < 24; i += n) {
      if (i) await page.getByRole('button', { name: 'Sau', exact: true }).click()
      await expect(rows).toHaveCount(Math.min(n, 24 - i))
      await expect(rows.first().locator('a[href^="#customer?"]')).toHaveAttribute('href', '#customer?id=' + (24 - i))
      all.push(...await rows.locator('a[href^="#customer?"]').evaluateAll(as => as.map(a => Number(a.hash.split('=')[1]))))
    }
    assert.deepEqual(all, Array.from({ length: 24 }, (_, i) => 24 - i))
  }
  check('B6-page', 'Vue 24…1, 10/10/4 + 20/4')
  for (const route of ['customer', 'customer?id=bad', 'customer?id=25', 'customers/edit?id=25', 'activity-new?customer_id=25']) {
    await page.goto(web + '#' + route)
    await expect(page).toHaveURL(web + '#customers')
    await expect(page.locator('#customer-keyword')).toBeVisible()
    await expect(page.locator('body')).not.toContainText('Nguyễn Hải An')
  }
  await http(a, 'logout.php', 200, 'POST')
  await page.reload()
  await expect(page.locator('#identifier')).toBeVisible()
  await page.goBack()
  await expect(page.locator('#identifier')).toBeVisible()
  await expect(rows).toHaveCount(0)
  check('B9-route', 'Missing, invalid, foreign No9/8/CS → No6, logout + F5 + Back → login')

  const u = await actor('KT')
  const formPath = 'customer-create.php'
  const draft = { name: 'Khách thử', code: '', customer_type: 1, email: '  SAME@EXAMPLE.TEST ',
    phone: '090.123-4567', facebook_url: '', note: '' }
  async function open(c, fields, base = api) {
    const form = (await http(c, formPath, 200, 'GET', undefined, undefined, base)).data
    return (action, status, patch = {}) => http(c, formPath, status, 'POST',
      { ...fields, ...patch, action, form_id: form.form_id, user_id: 2 }, form.csrf_token, base)
  }
  const one = await open(u.c, draft)
  assert.ok((await one('validate', 422, { phone: '', email: '' })).errors.contact)
  await one('validate', 200)
  const x = (await one('create', 201)).data
  assert.equal(x.code, 'KH00001')
  assert.equal(sql('SELECT user_id,email,phone FROM customers WHERE id=' + x.id), u.id + '\tsame@example.test\t0901234567')
  const another = await open(u.c, { ...draft, email: 'same@example.test', phone: '090 123 4567' })
  for (const action of ['validate', 'create']) {
    const r = await another(action, 422)
    assert.ok(r.errors.phone && r.errors.email)
  }
  const v = await actor('KT2')
  const copy = await open(v.c, { ...draft, phone: '090 123 4567' })
  await copy('validate', 200)
  assert.equal((await copy('create', 201)).data.code, x.code)
  check('B7-contact', 'Missing 422, duplicate phone + email 422 twice, two owners 201 KH00001, leading 0')
  const twin = await ctx(u.email)
  const create = async (c, suffix, base) => {
    const send = await open(c, { ...draft, email: '', phone: '', facebook_url: 'https://fb.com/demo' + suffix }, base)
    await send('validate', 200)
    return send
  }
  const t1 = await create(u.c, 1, api)
  const t2 = await create(twin, 2, api.replace('18351', '18352'))
  sql(`CREATE TRIGGER slow40 BEFORE INSERT ON customers FOR EACH ROW DO SLEEP(1.5)`)
  const pending = [t1('create', 201), t2('create', 201)]
  await delay(350)
  const locks = sql("SELECT INFO FROM information_schema.PROCESSLIST WHERE DB=DATABASE() AND ID<>CONNECTION_ID()")
  const created = (await Promise.all(pending)).map(j => j.data.code).sort()
  assert.match(locks, /sleep/i)
  assert.match(locks, /FOR UPDATE/i)
  assert.deepEqual(created, ['KH00002', 'KH00003'])
  sql('DROP TRIGGER slow40')
  check('B7-parallel', 'Two PHP workers, two sessions, SLEEP / FOR UPDATE → 201 KH00002, KH00003')
  const query = `customers.php?types[]=1&created_from=${today}&created_to=${today}&q=Kh%C3%A1ch`
  assert.equal((await http(u.c, query)).data.total, 3)
  assert.equal((await http(u.c, query.replace('[]=1', '[]=2'))).data.total, 0)
  const edit = 'customer-edit.php?id=' + x.id
  const form = (await http(u.c, edit)).data
  assert.ok((await http(u.c, edit, 422, 'POST', { ...form.fields, form_id: form.form_id, code: created[0] },
    form.csrf_token)).errors.code)
  check('B6-filter', 'types[] + q + created same day Lead=3 Customer=0, No8 duplicate code 422')
  await require('./care.cjs')({ ...u, twin, x: x.id, http, csrf, check, sql, expect, visit, activity, history, today, api })

  const manage = async (action, status = 200) => http(admin, 'users.php', status, 'POST',
    { action, id: u.id }, await csrf(admin))
  await manage('delete', 409)
  const version = () => sql('SELECT status,session_version FROM users WHERE id=' + u.id)
  assert.equal(version(), '1\t0')
  const current = await ctx(u.email)
  const stillOwned = Number(sql('SELECT MIN(id) FROM customers WHERE user_id=' + u.id))
  const prior = (await http(u.c, history(stillOwned))).data.csrf_token
  await manage('lock')
  assert.equal((await http(u.c, activity, 403, 'POST', { ...visit, customer_id: stillOwned }, prior)).errors.reason,
    'session_required')
  assert.equal(version(), '2\t1')
  assert.equal((await http(current, 'customers.php', 403)).errors.reason, 'session_required')
  await http(current, 'session.php', 401)
  await manage('unlock')
  assert.equal((await http(twin, 'orders.php', 403)).errors.reason, 'session_required')
  await http(twin, 'session.php', 401)
  await http(await ctx(u.email), 'orders.php')
  check('P-lock', 'Admin delete 409, lock 2/1, unlock ' + version() + ', two old sessions 403/401, fresh 200')
}
