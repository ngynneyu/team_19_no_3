const assert = require('node:assert/strict')
const fs = require('node:fs')

module.exports = async function journey(s) {
  const { page, u, x, z, at, visit, sql, tag, api, web, today, activity, types, writes,
    snapshots, check, shot, evidence, expect, draft } = s
  const compare = fs.readFileSync(evidence + 'reconcile.sql', 'utf8')
  const reconcile = id => sql(`SET @owner=${u.id},@customer_id=${id},@tag='${tag}';\n${compare}`).split('\n')
  const hash = '#customer?id=' + x
  const link = `a[href="${hash}"]`
  const add = page.getByRole('button', { name: 'Thêm chăm sóc', exact: true })
  const dialog = page.getByRole('dialog')
  const button = name => page.getByRole('button', { name, exact: true })
  const rows = page.locator('.activities tbody tr')
  const cards = page.locator('.detail-totals dd')
  const history = api + activity + '?customer_id=' + x
  const observe = (url, method = 'GET') => page.waitForResponse(r => r.url() === url && r.request().method() === method)
  const values = async loc => (await loc.allTextContents()).map(t => t.trim())
  const line = fields => fields.map(v => v ?? 'NULL').join('\t')
  const samples = {
    A: visit('A', 1, at(-4, '08:15:11'), at(-2, '09:10:21')),
    B: visit('B', 2, at(-3, '10:30:17'), at(0, '18:30:22')),
    C: visit('C', 3, at(-5, '07:20:13'), at(0, '23:59:59')),
    D: visit('D', 4, at(-3, '10:30:17'), at(-1, '14:45:23')),
    N: visit('N', 5, at(-1, '16:12:15')),
  }
  const ids = {}
  const original = reconcile(x).at(-1)
  assert.deepEqual(reconcile(z), ['0\t0', '0\t0\t0\t0\t0'])
  async function open(action = () => page.goto(web + hash)) {
    const [detail, res] = await Promise.all([observe(api + 'customer-detail.php?id=' + x), observe(history), action()])
    const d = (await detail.json()).data
    assert.equal(d.customer.id, x)
    assert.equal(d.today, today)
    assert.deepEqual(d.totals, { order_count: 1, revenue: '200000', paid: '50000', outstanding: '150000' })
    assert.equal(d.orders.length, 2)
    await add.waitFor()
    return (await res.json()).data
  }
  // Popup NC trên No9. Giữ nguyên URL #customer?id=X và lấy giờ mới qua clock_only.
  async function form() {
    const [clockRes] = await Promise.all([observe(api + activity + '?clock_only=1'), add.click()])
    await dialog.waitFor()
    await page.locator('#activity-type').waitFor()
    assert.equal(new URL(page.url()).hash, hash)
    assert.equal(clockRes.status(), 200)
    const { data: clockData } = await clockRes.json()
    assert.ok(clockData.server_time)
    await expect(dialog.locator('.modal-header p')).toHaveText('KH00001 · Khách X')
    for (const field of ['type', 'content', 'next']) await expect(page.locator('#activity-' + field)).toHaveValue('')
    return { ...data, server_time: clockData.server_time }
  }
  async function fill(v) {
    await page.locator('#activity-type').selectOption({ label: types[v.activity_type] })
    await page.locator('#activity-at').fill(v.activity_at.replace(' ', 'T'))
    await page.locator('#activity-content').fill(v.content)
    await page.locator('#activity-next').fill((v.next_contact_at || '').replace(' ', 'T'))
  }
  async function remove(v, accept = true) {
    const row = rows.filter({ hasText: v.content })
    await Promise.all([
      page.waitForEvent('dialog').then(async dialog => {
        const expected = `Bạn có chắc chắn muốn xóa lần chăm sóc ${v.activity_at} (${types[v.activity_type]})?`
        if (dialog.message() !== expected || dialog.type() !== 'confirm') {
          await dialog.dismiss()
          assert.fail('Sai xác nhận xóa')
        }
        await (accept ? dialog.accept() : dialog.dismiss())
      }),
      row.getByRole('button', { name: 'Xóa' }).click(),
    ])
  }
  Object.assign(s, { open, form, fill, remove, button, cards, rows, add, dialog, history, observe, no6 })
  async function compareState(data, order) {
    assert.equal(new URL(page.url()).hash, hash)
    assert.deepEqual(Object.keys(data).sort(), ['code', 'csrf_token', 'customer_id', 'items', 'last_activity_at',
      'name', 'next_contact_at', 'server_time'])
    assert.ok(data.csrf_token)
    assert.deepEqual([data.customer_id, data.code, data.name, data.server_time.slice(0, 10)], [x, 'KH00001', 'Khách X', today])
    const list = [...order].map(k => ({ ...samples[k], id: ids[k] }))
    const top = list[0]
    const time = top?.activity_at ?? null
    const next = top?.next_contact_at ?? null
    assert.deepEqual([data.last_activity_at, data.next_contact_at], [time, next])
    assert.deepEqual(data.items, list.map(({ customer_id, ...row }) => row))
    assert.deepEqual(reconcile(x), [
      line([x, 'KH00001', next, top?.id, time, top?.activity_type, next, 1]),
      ...list.map(v => line([v.id, v.activity_at, v.activity_type, v.content, v.next_contact_at])),
      line([order.length, order.length]), line([2, 1, 200000, 50000, 150000]), original,
    ])
    await expect(cards).toHaveText(['1', '200.000 đ', '50.000 đ', '150.000 đ', time ?? 'Chưa chăm sóc', next ?? '—'])
    assert.equal(await cards.last().evaluate(el => el.classList.contains('due')), !!next && next.slice(0, 10) <= today)
    if (next) assert.ok(await cards.last().evaluate(el => {
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number)
      return r > g && r > b
    }))
    assert.deepEqual(await values(rows.locator('td')), list.flatMap(v =>
      [v.activity_at, types[v.activity_type], v.content, v.next_contact_at ?? '—', 'Xóa']))
    if (!order) await expect(page.getByText('Chưa có lịch sử chăm sóc.')).toBeVisible()
    const orders = page.locator('[aria-labelledby="customer-orders-title"] tbody tr')
    const dmy = iso => iso.split('-').reverse().join('-')
    assert.deepEqual(await values(orders.locator('td')), [
      'DH000001', dmy(today), 'Bút', '2', '200.000 đ', '50.000 đ', 'Thanh toán một phần',
      'DH000002', dmy(at(-1, '00:00:00').slice(0, 10)), 'Sổ', '1', '90.000 đ', '0 đ', 'Đã hủy',
    ])
  }
  async function no6(latest) {
    await page.locator('.customer-detail .back-link').click()
    await page.locator('#customer-keyword').fill('KH00001')
    const care = page.getByRole('checkbox', { name: 'Cần chăm sóc' })
    await care.check()
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().startsWith(api + 'customers.php?') && r.url().includes('needs_care=1')),
      button('Tìm kiếm').click(),
    ])
    const due = !!latest?.next_contact_at && latest.next_contact_at.slice(0, 10) <= today
    const d = (await res.json()).data
    assert.deepEqual(d.items.map(c => c.id), due ? [x] : [])
    await expect(page.locator(link)).toHaveCount(due ? 1 : 0)
    if (due) {
      assert.equal(d.items[0].next_contact_at, latest.next_contact_at)
      await expect(page.locator('[data-label="Hẹn chăm sóc"] .overdue')).toHaveText(latest.next_contact_at.slice(0, 10))
    } else {
      await care.uncheck()
      await button('Tìm kiếm').click()
    }
    await expect(page.locator('[data-label="Số đơn"]')).toHaveText('1')
    await expect(page.locator('[data-label="Doanh thu"]')).toHaveText('200.000 đ')
    return open(() => page.locator(link).click())
  }
  async function home(latest, op) {
    const [response] = await Promise.all([observe(api + 'reminders.php'), page.locator('.brand').click()])
    const { data } = await response.json()
    const due = latest?.next_contact_at ? 1 : 0
    const overdue = due && latest.next_contact_at.slice(0, 10) < today ? 1 : 0
    assert.deepEqual([data.today, data.due_count, data.overdue_count, data.debt_count, data.debt], [today, due, overdue, 1, '150000'])
    await expect(page.locator('.reminder-summary dd')).toHaveText([String(due), String(overdue), '1', '150.000 đ'])
    assert.equal(data.customers.length, due)
    if (due) {
      const c = data.customers[0]
      assert.deepEqual([c.id, c.next_contact_at, c.activity_type], [x, latest.next_contact_at, latest.activity_type])
      await expect(page.locator('.reminder-customers tbody tr')).toContainText(types[latest.activity_type])
      await expect(page.locator('.reminder-customers tbody tr')).toContainText(
        latest.next_contact_at.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3-$2-$1')
      )
    }
    if (op === '+D') await shot(page, 'home')
    return open(() => page.locator((due ? '.reminder-customers ' : '.reminder-orders ') + link).click())
  }
  let reportBefore
  async function report(op) {
    const [res] = await Promise.all([page.waitForResponse(r => r.url().startsWith(api + 'report.php?')),
      page.locator('#navigation [href="#reports"]').click()])
    const data = (await res.json()).data
    assert.equal(data.top_customers[0].id, x)
    await expect(page.locator('.metrics .panel')).toHaveCount(7)
    const snapshot = { data, cards: await values(page.locator('.metrics dd')) }
    reportBefore ??= snapshot
    assert.deepEqual(snapshot, reportBefore)
    if (op === '+D') await shot(page, 'top')
    return open(() => page.locator('.report ' + link).click())
  }
  let data = await open(() => page.locator(link).click())
  await compareState(data, '')
  if (!draft) {
    for (const [label, selector, value] of [['Sửa khách hàng', '#customer-name', 'Khách X'], ['Tạo đơn hàng', '#customer_id', String(x)]]) {
      await page.locator('.detail-actions').getByText(label).click()
      await expect(page.locator(selector)).toHaveValue(value)
      await compareState(await open(() => page.goBack()), '')
    }
    await page.locator('#navigation [href="#orders"]').click()
    await compareState(await open(() => page.locator(link).first().click()), '')
    check('L1', 'No6/No11 → No9 → No8/No12 → Back đúng X, 2 đơn')
    const before = snapshots()
    // Kiểm 3 cách đóng popup (Hủy, ×, bấm nền), Escape, kéo từ trong ra nền không đóng, focus và giữ cuộn
    await page.evaluate(() => window.scrollTo({ top: 180, behavior: 'instant' }))
    const scrollBefore = await page.evaluate(() => window.scrollY)
    await form()
    await shot(page, 'empty')
    await expect(page.locator('#activity-type')).toBeFocused()
    // Focus trap: Shift+Tab từ nút đầu vòng về nút cuối, Tab từ nút cuối vòng về nút đầu
    await page.locator('#activity-type').focus()
    await page.keyboard.press('Shift+Tab')
    await expect(dialog.getByRole('button', { name: 'Đóng', exact: true })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(dialog.getByRole('button', { name: 'Lưu', exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(dialog.getByRole('button', { name: 'Đóng', exact: true })).toBeFocused()
    // Kéo chuột từ bên trong dialog ra ngoài nền không được đóng popup
    await fill(samples.A)
    const box = await dialog.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(5, 5)
    await page.mouse.up()
    await expect(dialog).toBeVisible()
    // Cách 1: Hủy
    await button('Hủy').click()
    await expect(dialog).toHaveCount(0)
    await expect(add).toBeFocused()
    assert.equal(new URL(page.url()).hash, hash)
    assert.equal(await page.evaluate(() => window.scrollY), scrollBefore)
    // Cách 2: nút ×
    await form()
    await fill(samples.A)
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(add).toBeFocused()
    // Cách 3: bấm nền ngoài dialog
    await form()
    await fill(samples.A)
    await page.mouse.click(5, 5)
    await expect(dialog).toHaveCount(0)
    await expect(add).toBeFocused()
    // Cách 4: phím Escape
    await form()
    await fill(samples.A)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(add).toBeFocused()
    // Route BB trực tiếp vẫn hoạt động bình thường
    await page.goto(web + '#activity-new?customer_id=' + x)
    await expect(page.locator('#activity-content')).toHaveValue('')
    data = await open(() => page.goBack())
    assert.ok(snapshots() === before && writes.length === 0)
    check('L2', 'Popup đóng 3 cách + Escape + kéo trong + focus/Tab + route BB trực tiếp, 0 ghi')
  }
  let i = 0
  for (const [op, order] of [
    ['0', ''], ['+A', 'A'], ['+B', 'BA'], ['+C', 'BAC'], ['-C', 'BA'], ['+D', 'DBA'],
    ['+N', 'NDBA'], ['-N', 'DBA'], ['-D', 'BA'], ['-B', 'A'], ['-A', ''],
  ]) {
    const key = op[1]
    const v = samples[key]
    const adding = op.startsWith('+')
    const method = adding ? 'POST' : 'DELETE'
    const start = writes.length
    if (v) {
      if (op === '-C') {
        const before = snapshots()
        await remove(v, false)
        assert.ok(snapshots() === before && writes.length === start)
      }
      if (adding) {
        await form()
        await fill(v)
      }
      const [res, write] = await Promise.all([observe(history), observe(api + activity, method),
        adding ? button('Lưu').click() : remove(v)])
      assert.equal(write.status(), 200)
      assert.deepEqual(await write.json(), { success: true, code: 200, message: 'OK', data: null, errors: {} })
      assert.ok(await write.request().headerValue('x-csrf-token') === data.csrf_token)
      assert.deepEqual(write.request().postDataJSON(), adding ? v : { customer_id: x, id: ids[key] })
      assert.equal(res.status(), 200)
      data = (await res.json()).data
      if (adding) {
        const id = data.items.find(item => item.content === v.content)?.id
        assert.ok(id > Math.max(0, ...Object.values(ids)))
        ids[key] = id
      }
      await add.waitFor()
    }
    await compareState(data, order)
    if (!draft && ['+C', '+D', '+N', '-A'].includes(op)) await shot(page, 'step-' + i)
    await compareState(await open(() => page.reload()), order)
    const latest = samples[order[0]]
    data = draft === '48' ? await home(latest, op) : draft === '47' ? await report(op) : await no6(latest)
    await compareState(data, order)
    assert.deepEqual(writes.slice(start), v ? [method] : [])
    check('K' + i++, [op, v ? method + ' 200 #' + ids[key] : 'GET 200', order || '∅',
      data.last_activity_at ?? 'NULL', data.next_contact_at ?? 'NULL', 'SQL=GET=Vue+F5', draft || 'No6'].join(' · '))
  }
  if (draft === '47') {
    await s.logout(s.a)
    await s.login(s.a, s.v.email)
    await page.locator('#navigation [href="#reports"]').click()
    await expect(page.locator('.metrics .panel')).toHaveCount(7)
    await expect(page.locator('body')).not.toContainText('Khách X')
    await expect(page.locator('.report ' + link)).toHaveCount(0)
    check('R1', 'U đổi sang V, về No14 không còn X')
  }
}
