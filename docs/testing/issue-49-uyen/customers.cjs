const assert = require('node:assert/strict')
const path = require('node:path')
const { expect } = require('../../../tests/node_modules/@playwright/test')
const { http } = require('../../../tests/no50/http.cjs')

module.exports = async function validateCustomers({ sql, app, ctxA, ctxB, owner, today }) {
  const endpoint = app.api + 'customer-create.php'
  const open = async (ctx, values) => {
    const form = await http(ctx, endpoint)
    return (action, status, patch = {}) => http(ctx, endpoint, status, 'POST', {
      name: 'Ca biên',
      customer_type: 1,
      ...values,
      ...patch,
      action,
      form_id: form.form_id,
    }, form.csrf_token)
  }
  const fields = {
    code: 'A-' + '9'.repeat(18),
    name: 'Tên'.padEnd(100, 'x'),
    email: 'A'.repeat(64) + '@' + 'b'.repeat(30) + '.test',
    phone: '0912.345.678',
    facebook_url: 'https://www.facebook.com/' + 'p'.repeat(230),
    note: 'a\n' + 'b'.repeat(998),
  }
  const first = await open(ctxA, fields)
  await first('validate', 200)
  assert.equal(sql('SELECT COUNT(*) FROM customers WHERE user_id=' + owner.id), '1')
  const competing = await open(ctxA, fields)
  const row = await competing('create', 201, {customer_type: 2})
  const lost = await first('create', 422)
  assert.deepEqual(Object.keys(lost).sort(), ['code', 'email', 'phone'])
  const state = sql(`SELECT CHAR_LENGTH(code),CHAR_LENGTH(name),CHAR_LENGTH(email),CHAR_LENGTH(facebook_url),
    CHAR_LENGTH(note),phone,email=LOWER(email) COLLATE utf8mb4_bin,customer_type,
    IF(converted_at=created,1,0) FROM customers WHERE id=${row.id}`)
  assert.equal(state, '20\t100\t100\t255\t1000\t0912345678\t1\t2\t1')
  await (await open(ctxB, fields))('create', 201)
  const invalid = [
    ['code', fields.code + '1'], ['code', 'lower'], ['name', fields.name + 'x'],
    ['email', fields.email + 'x'], ['email', 'broken'], ['phone', '1912-345-678'],
    ['note', fields.note + 'x'], ['facebook_url', fields.facebook_url + 'x'],
    ['facebook_url', 'http://facebook.com/example'], ['facebook_url', 'https://facebook.com.example.test/x'],
  ]
  for (const [field, value] of invalid) {
    const errors = await first('validate', 422, {[field]: value})
    assert.ok(errors[field], field)
  }
  const dashed = await open(ctxA, {phone: '0912-345-678', email: fields.email.toLowerCase()})
  assert.deepEqual(Object.keys(await dashed('create', 422)).sort(), ['email', 'phone'])
  await (await open(ctxA, {code: 'KH999999', facebook_url: 'https://fb.com/test'}))('create', 201)
  const next = await (await open(ctxA, {facebook_url: 'https://facebook.com/test'}))('create', 201)
  assert.equal(next.code, 'KH00002')
  assert.equal(sql('SELECT email IS NULL,phone IS NULL,converted_at IS NULL FROM customers WHERE id=' + next.id), '1\t1\t1')
  console.log('PASS No7 boundaries POST validate 200 / create 201 / 422 per field; SQL lengths/phone/lower/type/converted', state,
    'same normalized contacts cross owner 201, max code skips KH999999, next', next.code, 'NULL x3')

  const page = await ctxA.newPage()
  const base = app.web + '#'
  const wait = (endpoint, method = 'GET') => page.waitForResponse(r =>
    r.url().split('?')[0] === app.api + endpoint && r.request().method() === method)
  const visit = async (hash, endpoint) => {
    const pending = wait(endpoint)
    await page.goto(base + hash)
    const response = await pending
    assert.equal(response.status(), 200)
    return (await response.json()).data
  }
  const detail = await visit('customer?id=' + row.id, 'customer-detail.php')
  const info = page.locator('.customer-info')
  await expect(info.locator('a[href^="mailto:"]')).toHaveAttribute('href', 'mailto:' + fields.email.toLowerCase())
  await expect(info.locator('a[href^="tel:"]')).toHaveAttribute('href', 'tel:0912345678')
  const facebook = info.locator('a[target="_blank"]')
  await expect(facebook).toHaveAttribute('href', fields.facebook_url)
  await expect(facebook).toHaveAttribute('rel', 'noopener')
  await expect(info.locator('.customer-note dd')).toHaveJSProperty('textContent', fields.note)
  await expect(info.locator('.customer-note')).toHaveCSS('white-space', 'pre-wrap')
  await expect(info).toContainText(detail.customer.created.slice(0, 16))
  await expect(info).toContainText(detail.customer.converted_at.slice(0, 10))
  await page.screenshot({path: path.join(__dirname, 'customer-detail.png'), fullPage: true})
  console.log('PASS No9 DOM mailto/tel/Facebook target+noopener, note newline, creation/conversion match GET and SQL')

  sql(`UPDATE customers SET created='${today} 00:00:00' WHERE id=${row.id};
       UPDATE customers SET created='${today} 23:59:59' WHERE id=${next.id}`)
  const list = await visit('customers', 'customers.php')
  assert.equal(list.per_page, 10)
  const rowElement = page.locator('tbody tr').filter({has: page.locator('a[href="#customer?id=' + row.id + '"]')})
  await expect(rowElement.locator('td[data-label="Doanh thu"]')).toHaveText('—')
  await expect(rowElement.locator('a[target="_blank"]')).toHaveAttribute('href', fields.facebook_url)
  await expect(page.locator('td[data-label="STT"]')).toHaveText(list.items.map((_, i) => String(i + 1)))
  await page.getByLabel('Ngày tạo từ').fill(today)
  await page.getByLabel('Ngày tạo đến').fill(today)
  const search = page.getByRole('button', {name: 'Tìm kiếm', exact: true})
  const searchNow = async () => {
    const pending = wait('customers.php')
    await search.click()
    const r = await pending
    assert.equal(r.status(), 200)
    return (await r.json()).data
  }
  const byDate = await searchNow()
  assert.ok(byDate.items.some(c => c.id === row.id))
  assert.ok(byDate.items.some(c => c.id === next.id))
  await page.getByRole('checkbox', {name: 'Cần chăm sóc'}).check()
  const due = await searchNow()
  assert.equal(due.total, 0)
  await expect(page.getByText('Không tìm thấy khách hàng khớp với bộ lọc.')).toBeVisible()
  await page.getByRole('checkbox', {name: 'Cần chăm sóc'}).uncheck()
  assert.equal((await searchNow()).total, byDate.total)
  console.log('PASS No6 DOM STT/zero revenue/Facebook, GET same day includes 00:00:00 and 23:59:59, due filter empty, remove filter restores', byDate.total)

  let sent = 0
  page.on('request', r => {
    if (r.method() === 'DELETE' && r.url().startsWith(app.api + 'customers.php')) sent++
  })
  const remove = page.locator('tbody tr').filter({has: page.locator('a[href="#customer?id=' + next.id + '"]')})
    .getByRole('button', {name: /Xóa khách hàng/})
  page.once('dialog', dialog => dialog.dismiss())
  await remove.click()
  assert.equal(sent, 0)
  assert.equal(sql('SELECT COUNT(*) FROM customers WHERE id=' + next.id), '1')
  const deleted = wait('customers.php', 'DELETE')
  page.once('dialog', dialog => dialog.accept())
  await remove.click()
  assert.equal((await deleted).status(), 200)
  await expect(remove).toHaveCount(0)
  assert.equal(sql('SELECT COUNT(*) FROM customers WHERE id=' + next.id), '0')
  assert.equal(sent, 1)
  console.log('PASS No6 delete empty: Cancel sends zero requests, confirm HTTP 200, SQL 1 -> 0')

  const current = await visit('customers/edit?id=' + row.id, 'customer-edit.php')
  const input = name => page.locator('#customer-' + name)
  const confirm = page.getByRole('button', {name: 'Xác nhận', exact: true})
  const tryEdit = async status => {
    const pending = wait('customer-edit.php', 'POST')
    await confirm.click()
    const r = await pending
    assert.equal(r.status(), status)
    return r.json()
  }
  await expect(input('code')).toHaveValue(fields.code)
  const prior = sql('SELECT name,converted_at FROM customers WHERE id=' + row.id)
  await input('code').fill('')
  assert.ok((await tryEdit(422)).errors.code)
  await expect(input('code')).toHaveAttribute('aria-invalid', 'true')
  await input('code').fill(fields.code)
  await input('name').fill(fields.name + '1')
  assert.ok((await tryEdit(422)).errors.name)
  const newName = 'Sửa' + fields.name.slice(3)
  await input('name').fill(newName)
  await input('note').fill(fields.note + '1')
  assert.ok((await tryEdit(422)).errors.note)
  await input('note').fill(fields.note)
  await tryEdit(200)
  assert.equal(sql('SELECT name,converted_at FROM customers WHERE id=' + row.id), prior)
  await page.getByRole('button', {name: 'Sửa lại', exact: true}).click()
  await expect(input('name')).toHaveValue(newName)
  await expect(input('phone')).toHaveValue('0912345678')
  await tryEdit(200)
  const update = wait('customer-edit.php', 'PUT')
  await page.getByRole('button', {name: 'Cập nhật', exact: true}).click()
  assert.equal((await update).status(), 200)
  await expect(page.getByRole('heading', {name: 'Hoàn tất', exact: true})).toBeVisible()
  assert.equal(sql('SELECT name,converted_at FROM customers WHERE id=' + row.id),
    newName + '\t' + prior.split('\t')[1])
  assert.equal(current.fields.name, fields.name)
  await page.screenshot({path: path.join(__dirname, 'customer-edit-complete.png'), fullPage: true})
  console.log('PASS No8 UI code required, name/note limits 422; POST twice leaves SQL intact, preserves draft, PUT 200, same contacts/mốc')
  await page.close()
}
