const assert = require('node:assert/strict')
const { expect } = require('@playwright/test')
const { same, totals, login } = require('./http.cjs')
const { dateAt, monthAt, series } = require('./read.cjs')
const count = n => n.toLocaleString('vi-VN')
const money = n => n===null ? '—' : BigInt(n).toLocaleString('vi-VN')+' đ'
const percent = n => n===null ? '—' : n.toLocaleString('vi-VN')+'%'
const orderDate = iso => iso.split('-').reverse().join('-')
const month = m => m.slice(5)+'/'+m.slice(0,4)
const text = loc => loc.evaluateAll(els => els.map(e=>e.textContent.trim()))
const cells = loc => loc.evaluateAll(rows => rows.map(r=>[...r.cells].map(c=>c.textContent.trim())))
const links = loc => loc.evaluateAll(els => els.map(e=>e.hash))
const types = ['—','Gọi điện','Gặp mặt','Nhắn tin','Email','Khác']
const customer = id => '#customer?id='+id
const edit = id => '#orders/edit?id='+id
const care = '#customers?needs_care=1'
const debt = '#orders?payment_status[]=1&payment_status[]=2'
const click = (page,name) => page.getByRole('button',{name,exact:true}).click()
const open = async (page, url) => {
  if (page.url()===url) await page.reload()
  else await page.goto(url)
}
async function shot(page, selector, name) {
  if (!process.argv.includes('--shots')) return
  // Keep sticky navigation above the evidence, even for two ten-row lists.
  const size = page.viewportSize()
  try {
    await page.setViewportSize({width:size.width,height:2400})
    await page.evaluate(() => { window.scrollTo(0,0); return document.fonts.ready })
    await page.locator(selector).screenshot({path:'docs/testing/issue-50-sql/'+name+'.png',animations:'disabled'})
  } finally { await page.setViewportSize(size) }
}

async function report(page, app, s, label) {
  const { params:p, report:r, kpi:k } = s
  await open(page,app.web+'#reports')
  const submit = async (from,to) => {
    await page.locator('#from').fill(month(from))
    await page.locator('#to').fill(month(to))
    await click(page,'Xem báo cáo')
  }
  await page.locator('#monthly').waitFor()
  const current = p.today.slice(0,7)
  assert.equal(await page.locator('#from').inputValue(),month(monthAt(current,-11)))
  assert.equal(await page.locator('#to').inputValue(),month(current))
  if (p.from_ym!==monthAt(current,-11) || p.to_ym!==current) {
    const [resp] = await Promise.all([
      page.waitForResponse(app.api+'report.php?from='+p.from_ym+'&to='+p.to_ym),submit(p.from_ym,p.to_ym)])
    assert.equal(resp.status(),200)
    await page.locator('#monthly').waitFor()
  }
  const cards = page.locator('[data-kpi]')
  assert.equal(await cards.count(),7)
  for (const key of ['total_customers','new_customers','orders','conversion','average','revenue','debt']) {
    const card = page.locator('[data-kpi="'+key+'"]')
    const value = ['average','revenue','debt'].includes(key) ? money(k[key]) : key==='conversion' ? percent(k[key]) : count(k[key])
    await expect(card.locator('dd').first()).toHaveText(value)
    if (key in r.kpi.change) {
      const v = r.kpi.change[key]
      const direction = r.kpi.change_direction[key]
      const sign = direction>0 ? '▲' : direction<0 ? '▼' : ''
      assert.equal((await card.locator('strong').innerText()).replace(/\s/g,''),sign+percent(v))
    }
  }
  await expect(page.locator('[data-kpi="conversion"] dd').last()).toHaveText(k.converted+' khách đã chuyển đổi')
  await expect(page.locator('[data-kpi="debt"] dd').last()).toContainText(count(k.debt_count)+' đơn còn nợ')
  same(await cells(page.locator('[aria-labelledby="monthly"] tbody tr')),
    s.months.map(c => [month(c.ym).replace('/','-'), ...series.map(key =>
      ['revenue','paid'].includes(key) ? money(c[key]) : count(c[key]))]),'Vue.months')
  const top = page.locator('table[aria-labelledby="ranking"] tbody')
  same(await cells(top.locator('tr')),s.top.map(c=>[c.code,c.name,count(c.orders),money(c.revenue),percent(c.share)]),'Vue.top')
  same(await links(top.locator('a')),s.top.map(c=>customer(c.id)),'Vue.top.links')
  await expect(page.getByText('Chưa có dữ liệu trong khoảng thời gian này.',{exact:true})).toHaveCount(k.new_customers || k.converted || k.orders ? 0 : 1)
  if (app.key!=='local47' && ['Calendar','A2','B3'].includes(label)) await shot(page,'main','report-'+label)
  if (label==='LargeDebt') await shot(page,'[aria-label="Tổng quan"]','large-'+app.key)
  if (label==='U1') {
    await submit(monthAt(current,-24),current)
    await expect(page.locator('#to-error')).toContainText('24 tháng')
    await expect(cards).toHaveCount(0)
  }
  if (label==='Calendar') {
    await top.locator('a').first().click()
    await expect(page.locator('.customer-detail h1')).toHaveText(s.top[0].name)
  }
}

async function lists(page, app, s, kind, preset=false) {
  const orders = kind==='orders'
  const rows = orders ? s.orders.filter(o=>!preset || o.payment_status<3) : s.customers.filter(c=>!preset || c.needs_care)
  const paged = !orders || app.full
  if (preset) {
    await page.locator('.reminder-section a[href="'+(orders?debt:care)+'"]').click()
    if (orders && !app.full) {
      await expect(page.getByText(/Bản này chưa hỗ trợ lọc đơn/)).toBeVisible()
      return
    }
  } else await open(page,app.web+'#'+kind)
  async function check(index,size) {
    const current = rows.slice(index*size,(index+1)*size)
    await expect(page.locator(orders?'.result-count strong':'.result-count')).toHaveText(rows.length+(orders?'':' kết quả'))
    const tr = page.locator('main tbody tr')
    await expect(tr).toHaveCount(current.length)
    if (orders) {
      if (app.full) {
        const t = totals(rows)
        same(await text(page.locator('.order-totals dd')),[t.revenue,t.paid,t.outstanding].map(money),'Vue.No11.totals')
        if (preset) assert.equal(await page.locator('.choices input:checked').count(),2)
      }
      same(await links(tr.locator('.row-title a')),current.map(o => edit(o.id)),'Vue.No11.links')
      same(await links(tr.locator('[data-label="Khách hàng"] a')),current.map(o=>customer(o.customer_id)),'Vue.No11.customers')
      same(await tr.locator('[data-status]').evaluateAll(els=>els.map(e=>e.dataset.status)),
        current.map(o=>String(o.payment_status)),'Vue.No11.status')
      same(await cells(tr).then(data=>data.map(c=>c.slice(1,8))),current.map(o=>[o.order_code,orderDate(o.order_date),o.customer_name,
        o.product_name,String(o.quantity),money(o.total_amount),money(o.paid_amount)]),'Vue.No11.items')
    } else {
      if (preset) await expect(page.locator('.care input')).toBeChecked()
      same(await text(tr.locator('td.row-note')),current.map(c=>c.code),'Vue.No6.codes')
      for (const [key,values] of [
        ['Số đơn',current.map(c=>String(c.order_count))],['Doanh thu',current.map(c=>c.revenue ? money(c.revenue) : '—')],
        ['Hẹn chăm sóc',current.map(c=>c.next_contact_at?.slice(0,10) || '—')]]) {
        same(await text(tr.locator('[data-label="'+key+'"]')),values,'Vue.No6.'+key)
      }
    }
  }
  await check(0,paged ? 10 : rows.length)
  if (paged && rows.length>10) {
    if (rows.length>1000) return // Large fixture checks first Vue page and both HTTP endpoints of the range.
    for (let i=1;i<Math.ceil(rows.length/10);i++) {
      await click(page,'Sau')
      await expect(page.locator('.pagination')).toContainText('Trang '+(i+1)+' /')
      await check(i,10)
    }
    await page.locator('.pagination select').selectOption('20')
    await expect(page.locator('.pagination')).toContainText('Trang 1 /')
    await check(0,20)
  }
}

async function filters(page, app, s, label) {
  const fields = page.locator('form.search-form')
  const search = async rows => {
    const [response] = await Promise.all([
      page.waitForResponse(r=>r.request().method()==='GET' && r.url().startsWith(app.api+'orders.php')),
      click(page,'Tìm kiếm'),
    ])
    assert.equal(response.status(),200)
    await expect(page.locator('.result-count strong')).toHaveText(String(rows.length))
    await expect(page.locator('.order-totals dd')).toHaveText(Object.values(totals(rows)).map(money))
    same(await links(page.locator('main tbody .row-title a')),rows.map(o=>edit(o.id)),'Vue.No11.filter')
  }
  if (label==='U1') {
    await fields.locator('input[value="4"]').check()
    await search(s.orders.filter(o=>o.payment_status===4))
    await fields.locator('input[value="4"]').uncheck()
    await fields.getByPlaceholder('Mã hoặc tên khách hàng').fill('KH00001')
    await fields.getByPlaceholder('Tên sản phẩm').fill('Cà phê')
    await search([s.orders.at(-1)])
    await fields.getByPlaceholder('Tên sản phẩm').fill('none-50')
    await search([])
  } else {
    const p = s.params
    await fields.locator('#order_date_from').fill(orderDate(p.period_start))
    await fields.locator('#order_date_to').fill(orderDate(dateAt(p.to_ym,1,0)))
    await search(s.orders.filter(o=>o.order_date>=p.period_start && o.order_date<p.exclusive_end))
    if (label==='A2x') await shot(page,'main','no11-period')
  }
}

async function detail(page, app, s) {
  const c = s.customers.at(-1)
  if (!c) return
  await open(page,app.web+customer(c.id))
  await expect(page.locator('.customer-detail h1')).toHaveText(c.name)
  await expect(page.locator('.detail-totals dd')).toHaveText([String(c.order_count),money(c.revenue),money(c.paid),
    money(c.outstanding),c.last_activity_at ?? 'Chưa chăm sóc',c.next_contact_at ?? '—'])
  const orders = page.locator('[aria-label="Đơn hàng của khách hàng"] tbody tr')
  const items = s.orders.filter(o=>o.customer_id===c.id)
  same(await links(orders.locator('.row-title a')),items.map(o=>edit(o.id)),'Vue.No9.orders')
  same(await orders.locator('[data-status]').evaluateAll(els=>els.map(e=>e.dataset.status)),items.map(o=>String(o.payment_status)),'Vue.No9.status')
  const latest = s.visits.find(a=>a.customer_id===c.id)
  if (latest) await expect(page.locator('table[aria-label="Lịch sử chăm sóc"] tbody tr').first()).toContainText(types[latest.activity_type])
}

async function home(page,app,s,label,all) {
  const h = s.home
  const block = page.locator('.reminder-section')
  const displayDate = app.key==='pr79' ? iso => iso : orderDate
  async function load() {
    await open(page,app.web+'#home')
    await expect(block.locator('time')).toHaveAttribute('datetime',h.today)
    await expect(block.locator('time')).toHaveText(displayDate(h.today))
  }
  await load()
  same(await text(block.locator('.reminder-summary dd')),[String(h.due_count),String(h.overdue_count),count(h.debt_count),money(h.debt)],'Vue.Home.summary')
  same(await cells(block.locator('.reminder-customers tbody tr')),h.customers.map(c=>[c.code,c.name,displayDate(c.next_contact_at.slice(0,10))+c.next_contact_at.slice(10),
    types[c.activity_type ?? 0],c.days ? 'Quá hạn '+c.days+' ngày' : 'Hôm nay']),'Vue.Home.due')
  same(await cells(block.locator('.reminder-orders tbody tr')),h.orders.map(o=>[o.order_code,o.customer_name,displayDate(o.order_date),
    money(o.total_amount),money(o.remaining)]),'Vue.Home.debt')
  same(await links(block.locator('a')),[care,...h.customers.map(c=>customer(c.id)),debt,
    ...h.orders.flatMap(o=>[edit(o.id),customer(o.customer_id)])],'Vue.Home.links')
  if (!h.due_count) await expect(block.getByText('Không có khách hàng cần chăm sóc hôm nay.')).toBeVisible()
  if (!h.debt_count) await expect(block.getByText('Không có đơn hàng còn nợ.')).toBeVisible()
  if (['Bulk','Clock','A3'].includes(label)) await shot(page,'.reminder-section','home-'+label)
  if (all) {
    if (h.customers.length) {
      await block.locator('.reminder-customers tbody a').first().click()
      await expect(page.locator('.customer-detail h1')).toHaveText(h.customers[0].name)
      await load()
    }
    await lists(page,app,s,'customers',true)
    await load()
    await lists(page,app,s,'orders',true)
    if (label==='Bulk' && app.full) await shot(page,'main','debt-all')
  }
}

async function compare(app,ctx,s,label,extensive) {
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror',e => errors.push(e.message))
  try {
    if (app.report) await report(page,app,s,label)
    if (app.home) await home(page,app,s,label,['U1','U2','Bulk','A2','B2'].includes(label))
    if (app.key==='main') {
      await lists(page,app,s,'customers')
      await detail(page,app,s)
      if (label==='A2' || label==='KT06-4') await shot(page,'.detail-totals','no9-'+label)
    }
    if ((extensive || label.startsWith('Large')) && app.key==='main') {
      await lists(page,app,s,'orders')
      if (app.full && ['U1','Calendar','A2x'].includes(label)) await filters(page,app,s,label)
      if (app.full && label==='A2') await shot(page,'main','no11-A2')
    }
    assert.deepEqual(errors,[])
  } finally {
    await page.close()
  }
}

async function settle(env,u,before) {
  const app = env.apps.find(a=>a.home) || env.apps[0]
  const page = await u.ctx.newPage()
  // Navigate through the actual menu in a single SPA without reloading between snapshots.
  const homeDebt = page.locator('.reminder-summary dd').last()
  async function roundTrip(amount, stage) {
    await expect(homeDebt).toHaveText(money(amount))
    await page.locator('a.menu-card[href="#reports"]').click()
    await expect(page.locator('[data-kpi="debt"] dd').first()).toHaveText(money(amount))
    await expect(page.locator('[data-kpi="revenue"] dd').first()).toHaveText(money(before.kpi.revenue))
    if (u.key==='A') await shot(page,'[aria-label="Tổng quan"]','joined-'+stage)
    await page.locator('.brand').click()
    await expect(homeDebt).toHaveText(money(amount))
  }
  let original
  try {
    if (app.home) {
      await open(page,app.web+'#home')
      if (app.report) {
        original = await page.evaluateHandle(() => document)
        await roundTrip(before.home.debt, 'before')
      }
      await page.locator('.reminder-orders a[href="'+edit(u.first)+'"]').click()
    } else await open(page,app.web+edit(u.first))
    await page.getByLabel('Trạng thái thanh toán',{exact:true}).selectOption({label:'Đã thanh toán'})
    for (const [action,button] of [['validate','Xác nhận'],['update','Cập nhật']]) {
      await env.verify()
      const [r] = await Promise.all([page.waitForResponse(res=>res.url().includes('/order-edit.php?') && res.request().method()==='POST'),
        click(page,button)])
      assert.equal(r.status(),200)
      assert.ok(await r.request().headerValue('x-csrf-token'))
      assert.equal(r.request().postDataJSON().action,action)
      if (action==='update') assert.equal((await r.json()).data.id,u.first)
    }
    if (app.home) {
      await page.locator('.brand').click()
      await expect(homeDebt).toHaveText('0 đ')
      if (app.report) {
        await roundTrip(0, 'after')
        assert.ok(await original.evaluate(doc => doc === document), 'unexpected document reload')
        await original.dispose()
      }
    }
  } finally { await page.close() }
}
async function switchUser(env,app,copy,b) {
  const ctx = await login(env,copy.email,app.api)
  const page = await ctx.newPage()
  const path = app.report ? '#reports' : '#home'
  const debt = page.locator(app.report ? '[data-kpi="debt"] dd:first-of-type' : '.reminder-summary dd:last-child').last()
  try {
    await open(page,app.web+path)
    await expect(debt).toHaveText(money(230000))
    await page.getByRole('button',{name:'Test A2x'}).click()
    await click(page,'Logout')
    await page.locator('#identifier').fill(b.email)
    const password = require('node:fs').readFileSync('database/01_admins_users.sql','utf8').match(/local: (\S+)/)[1]
    await page.locator('#password').fill(password)
    await env.verify()
    await click(page,'Đăng nhập')
    await page.getByRole('button',{name:'Test B'}).waitFor()
    if (app.report) await page.locator('a.menu-card[href="#reports"]').click()
    await expect(debt).toHaveText(money(0))
    await expect(page.locator('main')).not.toContainText('Mẫu A2x')
    if (app.report) await expect(page.locator('[data-kpi="revenue"] dd').first()).toHaveText(money(400000))
  } finally { await ctx.close() }
}

module.exports = { compare, settle, switchUser }
