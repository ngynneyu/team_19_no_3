const assert = require('node:assert/strict')

// Keep the Lead journey independent of the two unedited No11 portfolios.
module.exports = async function journey({ sql, actor, ref, http, csrf, api, today, check, expect }) {
  const { c, page, id, go, el, button, response, shot } = await actor('C')
  const click = name => button(name).click()
  const fill = (name, value) => el('#' + name).fill(String(value))
  const name = 'Lead T4'
  const code = 'KH00001'
  const fmt = n => n.toLocaleString('vi-VN') + ' đ'
  await go('customers/new')
  await fill('customer-name', name)
  await fill('customer-email', 'LEAD@EXAMPLE.TEST')
  await fill('customer-phone', '090.456-1234')
  await fill('customer-note', '<b>Ghi chú</b>')
  await response('customer-create.php', () => click('Xác nhận'), 200, 'POST')
  await click('Sửa lại')
  await response('customer-create.php', () => click('Xác nhận'), 200, 'POST')
  const lead = await response('customer-create.php', () => click('Đăng ký'), 201, 'POST')
  assert.equal(lead.code, code)
  const x = lead.id
  const hash = 'customer?id=' + x
  const link = `a[href="#${hash}"]`
  const cards = el('.detail-totals dd')
  const rows = el('.activities tbody tr')
  const orderRows = el('[aria-labelledby="customer-orders-title"] tbody tr')
  const detail = (action = () => go(hash)) => response('customer-detail.php', action)
  const report = () => ref(id, x)
  const zero = [0, 0, 0, 0, 0]
  const partial = [1, 1, 200000, 50000, 150000]
  const updated = [1, 1, 200000, 75000, 125000]
  const cancelled = [1, 0, 0, 0, 0]
  const identity = () => sql(`SELECT id,order_code,user_id,created FROM orders WHERE user_id=${id} AND customer_id=${x}`)
  await page.getByText('thành công khách hàng', { exact: false }).waitFor()
  await response('customers.php', () => go('customers'))
  for (const q of ['Lead T4', 'ead@exam', '045612', code]) {
    await fill('customer-keyword', q)
    const d = await response('customers.php', () => click('Tìm kiếm'))
    assert.deepEqual(d.items.map(i => i.id), [x])
    await expect(el(link)).toBeVisible()
  }
  const initial = await detail(() => el(link).click())
  assert.equal(initial.customer.id, x)
  await expect(el('.customer-info')).toContainText('lead@example.test')
  await expect(el('.customer-info')).toContainText('0904561234')
  await expect(el('.customer-note dd')).toHaveText('<b>Ghi chú</b>')
  await expect(el('.customer-note b')).toHaveCount(0)
  let converted = 'NULL'
  async function state(money, last = null, next = null) {
    const r = report()
    assert.deepEqual(r.kh.slice(1, 7), [String(x), code, name, converted === 'NULL' ? '1' : '2', converted, next ?? 'NULL'])
    assert.equal(r.kh[10], '1')
    assert.deepEqual(r.kh.slice(-4).map(Number), money.slice(1))
    assert.deepEqual(r.amounts, money)
    await expect(cards).toHaveText([String(money[1]), ...money.slice(2).map(fmt), last ?? 'Chưa chăm sóc', next ?? '—'])
    await expect(orderRows).toHaveCount(money[0])
    return r
  }
  await state(zero)
  await expect(el('.activities')).toContainText('Chưa có lịch sử chăm sóc.')
  await shot('lead')
  check('J1', `No7 201 → No6 name/email/phone/code → No9 U${id}/${code}#${x} Lead NULL, 0/0`)
  await el(`a[href="#orders/new?customer_id=${x}"]`).click()
  await expect(el('#customer_id')).toHaveValue(String(x))
  await fill('product_name', 'Gói T4')
  await fill('quantity', 2)
  await fill('unit_price', 100000)
  await el('#payment_status').selectOption('2')
  await fill('paid_amount', 50000)
  async function save(editing) {
    const endpoint = editing ? 'order-edit.php' : 'order-create.php'
    const before = report()
    await response(endpoint, () => click('Xác nhận'), 200, 'POST')
    await click('Sửa lại')
    await response(endpoint, () => click('Xác nhận'), 200, 'POST')
    assert.deepEqual(report(), before)
    await response(endpoint, () => click(editing ? 'Cập nhật' : 'Đăng ký'), editing ? 200 : 201, 'POST')
    await page.getByText('thành công đơn hàng', { exact: false }).waitFor()
  }
  await save(false)
  const original = identity()
  const [oid, dh, owner] = original.split('\t')
  assert.deepEqual([dh, owner], ['DH000001', String(id)])
  converted = report().kh[5]
  assert.match(converted, /^\d{4}-/)
  async function compare(money) {
    const orders = await response('orders.php', () => go('orders'))
    assert.deepEqual([orders.total, orders.totals.revenue, orders.totals.paid, orders.totals.outstanding],
      [money[0], ...money.slice(2).map(String)])
    await expect(el('.order-totals dd')).toHaveText(money.slice(2).map(fmt))
    const customers = await response('customers.php', () => go('customers'))
    assert.equal(customers.items[0].order_count, money[1])
    await expect(el('[data-label="Số đơn"]')).toHaveText(String(money[1]))
    assert.equal(Number(customers.items[0].revenue), money[2])
    await expect(el('[data-label="Doanh thu"]')).toHaveText(money[2] ? fmt(money[2]) : '—')
    const d = await detail(() => el(link).click())
    assert.deepEqual(d.totals, { order_count: money[1], revenue: String(money[2]),
      paid: String(money[3]), outstanding: String(money[4]) })
    assert.equal(d.customer.converted_at, converted)
    assert.equal(identity(), money[0] ? original : '')
    await state(money)
  }
  await compare(partial)
  await shot('partial')
  check('J2', `No12 201 ${original} conversion ${converted}, No6/9/11 SQL ${partial.join('/')}`)
  await orderRows.locator('a').click()
  await expect(el('#paid_amount')).toHaveValue('50000')
  for (const price of [25000, 20000]) {
    await fill('unit_price', price)
    await response('order-edit.php', () => click('Xác nhận'), 422, 'POST')
    await expect(el('fieldset > p[role=alert]')).toBeVisible()
    assert.deepEqual(report().amounts, partial)
  }
  await fill('unit_price', 100000)
  await fill('paid_amount', 75000)
  await save(true)
  await compare(updated)
  await shot('edited')
  check('J3', `No13 422 ×2 (50000/40000), 200 same ID/code/owner/created/conversion, No6/9/11 SQL ${updated.join('/')}`)

  const date = n => sql(`SELECT CURRENT_DATE - INTERVAL ${n} DAY`)
  const labels = ['', 'Gọi điện', 'Gặp mặt', 'Nhắn tin', 'Email', 'Khác']
  const entries = {
    A: [1, date(4) + ' 08:15:11', date(2) + ' 09:10:21'],
    B: [2, date(3) + ' 10:30:17', today + ' 23:59:59'],
    C: [3, date(5) + ' 07:20:13', today + ' 12:20:01'],
    D: [4, date(1) + ' 16:12:15', null],
    E: [5, date(4) + ' 08:15:11', today + ' 18:30:22'],
  }
  const ids = {}
  const endpoint = 'customer_activity.php'
  const writes = []
  page.on('request', r => {
    if (r.url() === api + endpoint && ['POST', 'DELETE'].includes(r.method())) writes.push(r.method())
  })
  async function form(k) {
    await page.getByRole('button', { name: 'Thêm chăm sóc', exact: true }).click()
    await page.getByRole('dialog').waitFor()
    await expect(page).toHaveURL(/#customer\?id=\d+$/)
    const [type, time, due] = entries[k]
    await el('#activity-type').selectOption(String(type))
    await fill('activity-at', time.replace(' ', 'T'))
    await fill('activity-content', 'T4-' + k)
    await fill('activity-next', (due ?? '').replace(' ', 'T'))
  }
  async function confirm(action, expected, yes) {
    const [msg] = await Promise.all([page.waitForEvent('dialog').then(async d => {
      const msg = d.message()
      await (yes ? d.accept() : d.dismiss())
      return msg
    }), action()])
    for (const word of expected) assert.ok(msg.includes(word), 'Missing ' + word + ' in confirmation')
  }
  function remove(k, yes) {
    const [type, time] = entries[k]
    return confirm(() => rows.filter({ hasText: 'T4-' + k }).getByRole('button').click(), [time, labels[type]], yes)
  }
  await form('A')
  await click('Hủy')
  await state(updated)
  assert.deepEqual(writes, [])
  check('J-cancel', 'BB Hủy → No9, 0 POST')
  for (const [op, sequence] of [['+A', 'A'], ['+B', 'BA'], ['+C', 'BAC'], ['-C', 'BA'], ['+D', 'DBA'], ['-D', 'BA'],
    ['-B', 'A'], ['+E', 'EA'], ['-E', 'A'], ['-A', '']]) {
    const k = op[1]
    const adding = op[0] === '+'
    const method = adding ? 'POST' : 'DELETE'
    const old = writes.length
    if (op === '-E') {
      const before = report()
      await remove(k, false)
      assert.deepEqual(report(), before)
      assert.equal(writes.length, old)
    }
    if (adding) await form(k)
    const data = await response(endpoint, () => response(endpoint, () => adding ? click('Lưu') : remove(k, true), 200, method))
    assert.deepEqual(writes.slice(old), [method])
    if (adding) ids[k] = data.items.find(i => i.content === 'T4-' + k).id
    const [, last = null, next = null] = entries[sequence[0]] ?? []
    assert.deepEqual([data.last_activity_at, data.next_contact_at], [last, next])
    const expectedIds = [...sequence].map(letter => ids[letter])
    assert.deepEqual(data.items.map(i => i.id), expectedIds)
    const r = await state(updated, last, next)
    assert.deepEqual(r.care.map(line => Number(line[2])), expectedIds)
    assert.equal(r.kh[7], String(expectedIds[0] ?? 'NULL'))
    await expect(rows.locator('td:nth-child(3)')).toHaveText([...sequence].map(letter => 'T4-' + letter))
    if (op === '+B') {
      await expect(cards.last()).toHaveClass(/due/)
      assert.ok(await cards.last().evaluate(e => {
        const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number)
        return r > g && r > b
      }))
      await el('.customer-detail .back-link').click()
      await page.getByRole('checkbox', { name: 'Cần chăm sóc' }).check()
      const d = await response('customers.php', () => click('Tìm kiếm'))
      assert.deepEqual(d.items.map(i => i.id), [x])
      await expect(el('[data-label="Hẹn chăm sóc"] .overdue')).toHaveText(today)
      await detail(() => el(link).click())
    }
    await detail(() => page.reload())
    await state(updated, last, next)
    if (['+C', '+D', '-B', '-A'].includes(op)) await shot('care-' + (adding ? 'add' : 'remove') + k)
    check('J' + op, `${data.server_time} ${method} 200 #${ids[k]} ${sequence || 'empty'} ${last} → ${next} SQL=Vue+F5 1/200000/75000/125000`)
  }
  await orderRows.locator('a').click()
  await el('#payment_status').selectOption('4')
  await save(true)
  await compare(cancelled)
  await expect(orderRows).toContainText('Đã hủy')
  await http(c, 'customers.php', 409, 'DELETE', { id: x }, await csrf(c))
  await shot('cancelled')
  check('J8a', 'No13 cancel → 1/0/0/0/0, No6 DELETE 409, conversion ' + converted)
  const table = await response('orders.php', () => go('orders'))
  const dels = []
  page.on('request', r => {
    if (r.url() === api + 'orders.php' && r.method() === 'DELETE') dels.push(r)
  })
  const del = yes => confirm(() => click('Xóa'), [dh, name], yes)
  await del(false)
  assert.equal(dels.length, 0)
  // Loading also clears the rows. Wait for the refresh and Vue's committed result.
  const refreshed = await response('orders.php', () => response('orders.php', () => del(true), 200, 'DELETE'))
  assert.equal(refreshed.total, 0)
  await expect(el('p.notice[role="status"]')).toHaveText(`Đã xóa đơn hàng ${dh}.`)
  await expect(el('.result-count strong')).toHaveText('0')
  await expect(el('tbody tr')).toHaveCount(0)
  assert.equal(dels.length, 1)
  assert.ok(dels[0].headers()['x-csrf-token'])
  const body = dels[0].postDataJSON()
  assert.ok(body.id === Number(oid) && body.session_marker === table.session_marker)
  await go('home')
  await compare(zero)
  await shot('deleted')
  check('J8b', 'No11 dismiss 0 DELETE, confirm 1 DELETE 200, GET 200 total=0 + notice before Home, SQL=No6/9/11 0/0/0/0/0, conversion ' + converted)
}
