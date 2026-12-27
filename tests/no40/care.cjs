const assert = require('node:assert/strict')

module.exports = async function care({ c, twin, id, x, page, button, el, go, http, csrf, check, sql, expect,
  visit, activity, history, today, api }) {
  const token = (await http(c, history(x))).data.csrf_token
  const input = { ...visit, customer_id: x, user_id: 1 }
  const write = (patch, code = 200, method = 'POST') => http(c, activity, code, method, { ...input, ...patch }, token)
  const list = () => sql('SELECT id,user_id,CHAR_LENGTH(content) FROM customer_activities WHERE customer_id=' + x)
  for (const [field, value] of [['content', ' '], ['content', 'ế'.repeat(1001)], ['activity_type', 6],
    ['activity_at', '2025-02-29 12:30:00'], ['activity_at', '2099-01-01 00:00:00'],
    ['next_contact_at', visit.activity_at], ['next_contact_at', '2000-01-01 00:00:00']]) {
    assert.ok((await write({ [field]: value }, 422)).errors[field])
  }
  assert.equal(list(), '')
  await write({ content: 'ế'.repeat(1000) })
  const row = list()
  const aid = Number(row.split('\t')[0])
  assert.equal(row, [aid, id, 1000].join('\t'))
  check('C-input', '7 × 422 field errors, 1000 Unicode 200, owner from session')
  sql(`CREATE TRIGGER reject40 BEFORE UPDATE ON customers FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'`)
  try {
    await write({}, 500)
    await write({ id: aid }, 500, 'DELETE')
    assert.equal(list(), row)
    assert.equal(sql('SELECT next_contact_at FROM customers WHERE id=' + x), 'NULL')
  } finally {
    sql('DROP TRIGGER reject40')
  }
  await write({ id: aid }, 200, 'DELETE')
  assert.equal(list(), '')
  check('C-rollback', 'Failed appointment update 500 ×2, add/delete rolled back, retry 200')
  const calls = []
  page.on('request', r => {
    if (r.url() === api + activity && ['POST', 'DELETE'].includes(r.method())) calls.push(r.method())
  })
  const lose = async route => {
    assert.equal((await route.fetch()).status(), 200)
    await route.abort()
  }
  await go('activity-new?customer_id=' + x)
  await expect(el('#activity-at')).toHaveValue(new RegExp('^' + today + 'T'))
  await expect(el('#activity-next')).toHaveValue('')
  await button('Lưu').click()
  await expect(el('#type-error')).toHaveText('Hãy chọn hình thức.')
  await expect(el('#content-error')).toHaveText('Hãy nhập nội dung.')
  assert.deepEqual(calls, [])
  await el('#activity-type').selectOption('1')
  await el('#activity-at').fill(visit.activity_at.replace(' ', 'T'))
  await el('#activity-content').fill('<b>T4</b>')
  await page.route(api + activity, route => route.continue({
    postData: JSON.stringify({ ...route.request().postDataJSON(), content: 'ế'.repeat(1001) }),
  }), { times: 1 })
  const rejected = page.waitForResponse(r => r.url() === api + activity && r.request().method() === 'POST')
  await button('Lưu').click()
  assert.equal((await rejected).status(), 422)
  await expect(el('#content-error')).toHaveText('Không nhập quá 1000 ký tự.')
  assert.equal(list(), '')
  assert.deepEqual(calls.splice(0), ['POST'])
  await page.route(api + activity, lose, { times: 1 })
  await button('Lưu').click()
  await expect(el('.activities')).toContainText('Chưa xác nhận được kết quả lưu')
  assert.deepEqual(calls, ['POST'])
  assert.equal(list().split('\n').length, 1)
  await button('Hủy').click()
  const rows = el('.activities tbody tr')
  await expect(rows).toContainText('<b>T4</b>')
  await expect(rows.locator('b')).toHaveCount(0)
  await page.route(api + activity, lose, { times: 1 })
  await page.route(api + history(x), r => r.abort(), { times: 1 })
  page.once('dialog', d => d.accept())
  await rows.getByRole('button').click()
  await expect(el('.detail-totals dd').last()).toHaveText('Chưa cập nhật')
  await expect(el('.detail-totals dd').nth(4)).toHaveText('Chưa cập nhật')
  await button('Thử lại').click()
  await expect(el('.detail-totals dd').nth(4)).toHaveText('Chưa chăm sóc')
  assert.deepEqual(calls, ['POST', 'DELETE'])
  assert.equal(list(), '')
  check('C-lost', 'Lost POST/DELETE 200, no replay, failed GET invalidated → retry synced, literal HTML')

  // Separate sessions and separate PHP servers. Locking the customer serializes the two transactions.
  const peer = api.replace('18351', '18352')
  const other = (await http(twin, history(x), 200, 'GET', undefined, undefined, peer)).data.csrf_token
  const first = { ...input, content: 'Trước', next_contact_at: today + ' 09:00:00' }
  const second = { ...input, content: 'Sau', activity_at: visit.activity_at.slice(0, 10) + ' 11:00:00' }
  sql('CREATE TRIGGER hold40 BEFORE INSERT ON customer_activities FOR EACH ROW DO SLEEP(1.5)')
  try {
    const writes = Promise.all([
      http(c, activity, 200, 'POST', first, token),
      http(twin, activity, 200, 'POST', second, other, peer),
    ])
    await new Promise(resolve => setTimeout(resolve, 400))
    const locks = sql("SELECT INFO FROM information_schema.PROCESSLIST WHERE DB=DATABASE() AND ID<>CONNECTION_ID()")
    await writes
    assert.match(locks, /sleep/i)
    assert.match(locks, /FOR UPDATE/i)
  } finally {
    sql('DROP TRIGGER hold40')
  }
  const data = (await http(c, history(x))).data
  assert.deepEqual(data.items.map(i => i.content), ['Sau', 'Trước'])
  const due = () => sql('SELECT next_contact_at FROM customers WHERE id=' + x)
  assert.equal(due(), 'NULL')
  await write({ id: data.items[0].id }, 200, 'DELETE')
  assert.equal(due(), first.next_contact_at)
  check('C-parallel', 'Two POST 200, SLEEP / FOR UPDATE, newest NULL → DELETE restores prior appointment')
  assert.ok(list())
  await http(c, 'customers.php', 200, 'DELETE', { id: x }, await csrf(c))
  assert.equal(list(), '')
  assert.equal(sql('SELECT COUNT(*) FROM customers WHERE id=' + x), '0')
  check('B6-delete', 'History only → DELETE 200, customer=0 history=0')
}
