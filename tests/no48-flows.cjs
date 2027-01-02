// D/E: the CLI runner owns the verified disposable DB, test account and cleanup.
const assert = require('node:assert/strict')

module.exports = async function ({ page, displayDate, sql, home, check, shot, api, uid, customerId, today, orderId }) {
  for (const id of [uid, customerId, orderId]) assert.ok(Number.isSafeInteger(id) && id > 0)
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/)
  const customer = `user_id=${uid} AND id=${customerId}`
  const owned = `user_id=${uid} AND customer_id=${customerId}`
  const name = sql(`SELECT name FROM customers WHERE ${customer}`)
  const firstOrder = `FROM orders WHERE ${owned} AND id=${orderId} AND order_code='DH000001'`
  const [orderDate, created, outsidePeriod] = sql(`SELECT order_date, DATE(created),
    order_date < DATE_SUB('${today.slice(0, 7)}-01', INTERVAL 11 MONTH) ${firstOrder}`).split('\t')
  assert.equal(outsidePeriod, '1', 'DH000001 phải cũ hơn kỳ mặc định 12 tháng của No14')
  assert.notEqual(orderDate, created)
  assert.equal(sql(`SELECT id, code, customer_type, next_contact_at FROM customers WHERE user_id=${uid}`),
    `${customerId}\tKH00001\t2\tNULL`)
  assert.equal(sql(`SELECT COUNT(*) FROM customer_activities WHERE ${owned}`), '0')

  const reminders = page.locator('.reminder-section')
  const dueRow = reminders.locator('.reminder-customers tbody tr')
  const debtRow = reminders.locator('.reminder-orders tbody tr')
  const customerHash = `#customer?id=${customerId}`
  const customerLink = `a[href="${customerHash}"]`
  const orderHash = `#orders/edit?id=${orderId}`
  const historyUrl = `customer_activity.php?customer_id=${customerId}`
  const editUrl = `order-edit.php?id=${orderId}`
  const add = page.getByRole('button', { name: 'Thêm chăm sóc', exact: true })
  const rows = page.locator('table[aria-label="Lịch sử chăm sóc"] tbody tr')
  const cards = page.locator('dl[aria-label="Số liệu khách hàng"] dd')
  const text = async locator => (await locator.allTextContents()).map(value => value.trim())
  const button = label => page.getByRole('button', { name: label, exact: true })
  const field = label => page.getByLabel(label, { exact: true })
  const lines = values => values.map(row => row.map(v => v ?? 'NULL').join('\t')).join('\n')

  // Observe the browser's own request (including CSRF); never replay a write from the test.
  async function response(method, path, action) {
    const res = await page.waitForResponse(r => r.url() === `${api}/${path}` && r.request().method() === method)
    assert.equal(res.status(), 200, `${method} ${path}`)
    const payload = await res.json()
    assert.equal(payload.code, res.status())
    assert.equal(payload.success, true)
    assert.deepEqual(payload.errors, {})
    if (method !== 'GET') {
      assert.ok(await res.request().headerValue('x-csrf-token'))
      const body = res.request().postDataJSON()
      assert.equal(Number(body.customer_id), customerId)
      assert.ok(!Object.hasOwn(body, 'user_id'))
      if (action) assert.equal(body.action, action)
    }
    return payload.data
  }

  async function openNo9(row) {
    const [detail, history] = await Promise.all([
      response('GET', `customer-detail.php?id=${customerId}`), response('GET', historyUrl),
      row.locator(customerLink).click(),
    ])
    await add.waitFor()
    assert.equal(new URL(page.url()).hash, customerHash)
    assert.equal(detail.today, today)
    assert.equal(detail.customer.id, customerId)
    assert.equal(history.customer_id, customerId)
    await page.getByRole('heading', { name, exact: true, level: 1 }).waitFor()
    return detail
  }

  function ordersInDb(settled) {
    const paid = settled ? 200000 : 50000
    assert.equal(sql(`SELECT order_code, quantity, unit_price, total_amount, payment_status, paid_amount
      FROM orders WHERE ${owned} ORDER BY order_code`), lines([
      ['DH000001', 2, 100000, 200000, settled ? 3 : 2, paid],
      ['DH000002', 1, 300000, 300000, 3, 300000],
      ['DH000003', 1, 90000, 90000, 4, 0],
    ]))
    assert.equal(sql(`SELECT COUNT(*), SUM(total_amount), SUM(paid_amount), SUM(total_amount-paid_amount)
      FROM orders WHERE ${owned} AND payment_status<>4`), settled ? '2\t500000\t500000\t0' : '2\t500000\t350000\t150000')
    assert.equal(sql(`SELECT order_date FROM orders WHERE ${owned} AND id=${orderId}`), orderDate)
  }

  const labels = ['Gọi điện', 'Gặp mặt', 'Nhắn tin', 'Email', 'Khác']
  const type = visit => labels[visit.type - 1]
  const status = visit => visit.days ? `Quá hạn ${visit.days} ngày` : 'Hôm nay'
  async function verifyHome(latest, settled = false) {
    const data = await home()
    const due = latest?.next ? 1 : 0
    const overdue = latest?.days ? 1 : 0
    const count = settled ? 0 : 1
    assert.equal(data.today, today)
    const summary = [data.due_count, data.overdue_count, data.debt_count, data.debt]
    assert.deepEqual(summary, [due, overdue, count, settled ? '0' : '150000'])
    assert.equal(sql(`SELECT COUNT(CASE WHEN DATE(next_contact_at)<='${today}' THEN 1 END),
      COUNT(CASE WHEN DATE(next_contact_at)<'${today}' THEN 1 END),
      (SELECT COUNT(*) FROM orders WHERE user_id=${uid} AND payment_status IN (1,2)),
      (SELECT COALESCE(SUM(total_amount)-SUM(paid_amount),0) FROM orders WHERE user_id=${uid} AND payment_status IN (1,2))
      FROM customers WHERE user_id=${uid}`), summary.join('\t'))
    assert.deepEqual(await text(reminders.locator('.reminder-summary dd')),
      [String(due), String(overdue), String(count), settled ? '0 đ' : '150.000 đ'])
    assert.equal(await dueRow.count(), due)
    assert.equal(await debtRow.count(), count)
    if (due) {
      assert.deepEqual(data.customers, [{ id: customerId, code: 'KH00001', name,
        next_contact_at: latest.next, activity_type: latest.type, days: latest.days }])
      assert.deepEqual(await text(dueRow.locator('th,td')), ['KH00001', name, displayDate(latest.next), type(latest), status(latest)])
      await dueRow.locator(customerLink).waitFor()
    } else {
      assert.deepEqual(data.customers, [])
      await reminders.getByText('Không có khách hàng cần chăm sóc hôm nay.', { exact: true }).waitFor()
    }
    if (settled) {
      assert.deepEqual(data.orders, [])
      await reminders.getByText('Không có đơn hàng còn nợ.', { exact: true }).waitFor()
    } else {
      assert.deepEqual(data.orders, [{ id: orderId, order_code: 'DH000001', customer_id: customerId,
        customer_name: name, order_date: orderDate, total_amount: '200000', remaining: '150000' }])
      assert.deepEqual(await text(debtRow.locator('th,td')), ['DH000001', name, displayDate(orderDate), '200.000 đ', '150.000 đ'])
      await debtRow.locator(customerLink).waitFor()
    }
    return data
  }

  // Offset calendar dates from PHP's Vietnam date, independently of the browser and Windows zones.
  function at(daysAgo, time) {
    const date = new Date(`${today}T00:00:00Z`)
    date.setUTCDate(date.getUTCDate() - daysAgo)
    return date.toISOString().slice(0, 10) + ' ' + time
  }
  const visits = {
    A: { type: 1, time: at(4, '08:15:11'), next: at(2, '09:10:21'), days: 2 },
    B: { type: 2, time: at(3, '10:30:17'), next: at(0, '18:30:22'), days: 0 },
    C: { type: 3, time: at(5, '07:20:13'), next: at(0, '23:59:59'), days: 0 },
    D: { type: 4, time: at(3, '10:30:17'), next: at(1, '14:45:23'), days: 1 },
    N: { type: 5, time: at(1, '16:12:15'), next: null },
  }
  async function fillVisit(key, visit) {
    await add.click()
    await page.getByRole('dialog').waitFor()
    await field('Hình thức').selectOption({ label: type(visit) })
    assert.equal(new URL(page.url()).hash, customerHash)
    await field('Thời gian').fill(visit.time.replace(' ', 'T'))
    await field('Nội dung').fill(`KT06-${key}`)
    if (visit.next) await field('Hẹn chăm sóc tiếp').fill(visit.next.replace(' ', 'T'))
  }
  async function deleteVisit(key, visit) {
    const row = rows.filter({ has: page.getByText(`KT06-${key}`, { exact: true }) })
    await Promise.all([
      page.waitForEvent('dialog').then(async dialog => {
        const expected = `Bạn có chắc chắn muốn xóa lần chăm sóc ${visit.time} (${type(visit)})?`
        if (dialog.type() !== 'confirm' || dialog.message() !== expected) {
          await dialog.dismiss()
          assert.fail(`Hộp thoại xóa không khớp KT06-${key}`)
        }
        await dialog.accept()
      }),
      row.getByRole('button', { name: 'Xóa', exact: true }).click(),
    ])
  }

  ordersInDb(false)
  let source = debtRow
  let lastId = 0
  // Expected history is explicit, newest first. C has the latest appointment, but was entered late.
  for (const [op, order] of [
    ['+A', 'A'], ['+B', 'BA'], ['+C', 'BAC'], ['+D', 'DBAC'], ['-D', 'BAC'],
    ['+N', 'NBAC'], ['-N', 'BAC'], ['-B', 'AC'], ['-A', 'C'], ['-C', ''],
  ]) {
    await openNo9(source)
    const key = op[1]
    const adding = op[0] === '+'
    const method = adding ? 'POST' : 'DELETE'
    // The form loads history too. Observe only the refresh triggered by saving or deleting.
    if (adding) await fillVisit(key, visits[key])
    const [history] = await Promise.all([
      response('GET', historyUrl), response(method, 'customer_activity.php'),
      adding ? button('Lưu').click() : deleteVisit(key, visits[key]),
    ])
    await add.waitFor()
    assert.equal(new URL(page.url()).hash, customerHash)
    assert.equal(history.customer_id, customerId)
    if (adding) {
      const inserted = history.items.find(item => item.content === `KT06-${key}`)
      assert.ok(inserted && inserted.id > lastId, `${op}: ID mới tăng`)
      visits[key].id = inserted.id
      lastId = inserted.id
    }
    const expected = [...order].map(k => {
      const v = visits[k]
      return [v.id, v.time, v.type, `KT06-${k}`, v.next]
    })
    assert.deepEqual(history.items.map(v => [v.id, v.activity_at, v.activity_type, v.content, v.next_contact_at]), expected)
    assert.equal(sql(`SELECT id, activity_at, activity_type, content, next_contact_at FROM customer_activities
      WHERE ${owned} ORDER BY activity_at DESC, id DESC`), lines(expected))
    const latest = visits[order[0]]
    assert.deepEqual([history.last_activity_at, history.next_contact_at], [latest?.time ?? null, latest?.next ?? null])
    assert.equal(sql(`SELECT next_contact_at, DATEDIFF('${today}', next_contact_at) FROM customers WHERE ${customer}`),
      lines([[latest?.next, latest?.days]]))
    assert.deepEqual(await text(cards), ['2', '500.000 đ', '350.000 đ', '150.000 đ',
      latest?.time ?? 'Chưa chăm sóc', latest?.next ?? '—'])
    assert.equal(await rows.count(), expected.length)
    if (latest) {
      assert.deepEqual((await text(rows.first().locator('td'))).slice(0, 4),
        [latest.time, type(latest), `KT06-${order[0]}`, latest.next ?? '—'])
    } else await page.getByText('Chưa có lịch sử chăm sóc.', { exact: true }).waitFor()
    if (op === '+D') await shot('d-no9-trung-gio')
    const data = await verifyHome(latest)
    if (op === '+D') await shot('d-home-trung-gio')
    source = latest?.next ? dueRow : debtRow
    const visible = latest?.next ? `${type(latest)} · ${status(latest)}` : 'không hiện khách'
    check(`D ${op} ID ${visits[key].id} ${method} 200 → No9/SQL ${order || 'rỗng'}, mới nhất ${history.last_activity_at ?? 'NULL'}, ` +
      `hẹn ${history.next_contact_at ?? 'NULL'}; Home ${data.due_count}/${data.overdue_count} đến hạn/quá hạn, ${visible}, nợ ${data.debt}`)
  }

  async function moneyNo9(row, settled) {
    const detail = await openNo9(row)
    ordersInDb(settled)
    assert.deepEqual(detail.totals, { order_count: 2, revenue: '500000',
      paid: settled ? '500000' : '350000', outstanding: settled ? '0' : '150000' })
    assert.deepEqual(await text(cards), ['2', '500.000 đ', settled ? '500.000 đ' : '350.000 đ',
      settled ? '0 đ' : '150.000 đ', 'Chưa chăm sóc', '—'])
    assert.equal(detail.orders.length, 3)
    const order = detail.orders.find(item => item.id === orderId)
    assert.deepEqual([order.order_code, order.order_date, order.payment_status, order.paid_amount],
      ['DH000001', orderDate, settled ? 3 : 2, settled ? '200000' : '50000'])
    const orders = page.locator('[role="region"][aria-label="Đơn hàng của khách hàng"] table')
    assert.equal(await orders.locator('tbody tr').count(), 3)
    await orders.getByText('Đã hủy', { exact: true }).waitFor()
    const first = orders.locator('tbody tr').filter({ has: page.locator(`a[href="${orderHash}"]`) })
    assert.deepEqual((await text(first.locator('td'))).slice(-3),
      ['200.000 đ', settled ? '200.000 đ' : '50.000 đ', settled ? 'Đã thanh toán' : 'Thanh toán một phần'])
    return detail.totals
  }

  const before = await moneyNo9(debtRow, false)
  await verifyHome(null)
  check(`E DH000001 ngày ${orderDate}, tạo ${created} · No9/SQL doanh thu ${before.revenue}, thu ${before.paid}, Home chỉ 1 đơn nợ ${before.outstanding}`)
  const code = debtRow.getByRole('link', { name: 'DH000001', exact: true })
  assert.equal(await code.getAttribute('href'), orderHash)
  const [{ order }] = await Promise.all([response('GET', editUrl), code.click()])
  await page.getByRole('heading', { name: 'Sửa đơn hàng DH000001' }).waitFor()
  assert.equal(new URL(page.url()).hash, orderHash)
  assert.deepEqual([order.id, order.customer_id, order.order_date, order.quantity, order.unit_price, order.payment_status,
    order.paid_amount], [orderId, customerId, orderDate, 2, '100000', 2, '50000'])
  const payment = field('Trạng thái thanh toán')
  assert.equal(await payment.inputValue(), '2')
  assert.equal(await field('Số tiền đã thanh toán (đ)').inputValue(), '50000')
  await payment.selectOption({ label: 'Đã thanh toán' })
  const [preview] = await Promise.all([response('POST', editUrl, 'validate'), button('Xác nhận').click()])
  await button('Cập nhật').waitFor()
  assert.deepEqual([preview.payment_status, preview.total_amount, preview.paid_amount], [3, 200000, 200000])
  assert.equal(await field('Số tiền đã thanh toán (đ)').innerText(), '200.000')
  ordersInDb(false)
  await shot('e-no13-xac-nhan')
  check(`E ${orderHash} GET + POST validate 200 · đã thu ${preview.paid_amount} trên xác nhận, SQL vẫn 50000`)
  const [receipt] = await Promise.all([response('POST', editUrl, 'update'), button('Cập nhật').click()])
  assert.deepEqual(receipt, { id: orderId, order_code: 'DH000001' })
  await page.getByText('Bạn đã cập nhật thành công đơn hàng. DH000001', { exact: true }).waitFor()
  const empty = await verifyHome(null, true)
  await shot('e-home-thu-du')
  // With no reminder left, open the same customer from the real No6 list.
  await page.locator('main a[href="#customers"]').click()
  const customerRow = page.locator('table[aria-label="Kết quả tìm kiếm khách hàng"] tbody tr')
  assert.equal(await customerRow.locator('[data-label="Số đơn"]').innerText(), '2')
  assert.equal(await customerRow.locator('[data-label="Doanh thu"]').innerText(), '500.000 đ')
  const after = await moneyNo9(customerRow, true)
  await shot('e-no9-thu-du')
  await verifyHome(null, true)
  check(`E POST update 200 ${receipt.order_code} · Home ${empty.debt_count} đơn/${empty.debt} đ, No6/No9/SQL ${after.order_count} đơn, doanh thu ${after.revenue}, đã thu ${after.paid}`)
}
