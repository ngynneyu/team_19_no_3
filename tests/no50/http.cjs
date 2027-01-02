const assert = require('node:assert/strict')
const fs = require('node:fs')
const { exact, numeric, select, dateAt } = require('./read.cjs')
const password = fs.readFileSync('database/01_admins_users.sql','utf8').match(/local: (\S+)/)[1]

// Match all fields, distinguishing absent, zero, null and text. Money can come as DECIMAL strings.
function same(actual, expected, field) {
  if (expected !== null && typeof expected === 'object') {
    assert.ok(actual !== null && typeof actual === 'object' && Array.isArray(actual) === Array.isArray(expected), field)
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), field + ' keys')
    for (const key of Object.keys(expected)) same(actual[key],expected[key],field + '.' + key)
    return
  }
  if (typeof expected === 'number') actual = numeric(actual)
  if (actual !== expected) throw Error(`${field}: expected ${expected}, actual ${actual}, delta ${typeof expected==='number' && typeof actual==='number' ? actual-expected : 'n/a'}`)
}

async function http(ctx, url, status = 200, method = 'GET', data, token) {
  const response = await ctx.request.fetch(url, { method, data, timeout: 8000,
    headers: token ? { 'X-CSRF-Token': token } : {} })
  const r = await response.json()
  assert.equal(response.status(),status,method + ' ' + url + ' HTTP ' + response.status() + ' expected ' + status + ' ' + Object.keys(r.errors ?? {}))
  assert.deepEqual(Object.keys(r).sort(),['code','data','errors','message','success'])
  assert.equal(r.code,status)
  assert.equal(r.success,status<400)
  if (status>=400) {
    assert.equal(r.data,null)
    return r.errors
  }
  return r.data
}
async function post(ctx, api, path, body, status = 200, method = 'POST') {
  const csrf = await http(ctx,api+'csrf.php')
  return http(ctx,api+path,status,method,body,csrf.csrf_token)
}
async function login(env, identifier, api = env.apps[0].api) {
  const ctx = await env.browser.newContext({ timezoneId:'Asia/Ho_Chi_Minh', viewport:{ width:1440,height:960 } })
  ctx.setDefaultTimeout(6000)
  await env.verify()
  await post(ctx,api,'login.php',{identifier,password})
  return ctx
}
function totals(items) {
  const sum = key => items.reduce((a,o) => a + (o.payment_status===4 ? 0n : BigInt(o[key])),0n)
  const revenue = sum('total_amount'), paid = sum('paid_amount')
  return { revenue:exact(revenue), paid:exact(paid), outstanding:exact(revenue-paid) }
}
const customerFields = 'id code name customer_type email phone facebook_url'
async function compare(app, ctx, s, extensive) {
  const get = path => http(ctx,app.api+path)
  const { params:p, customers, orders, visits, home, report } = s
  const session = await get('session.php')
  assert.ok(session.role==='user' && session.session_marker)
  const other = p.owner_id===1 ? 2 : 1
  const fake = 'user_id=' + other
  const eq = (a,b,key) => same(a,b,app.key + '.' + key)
  if (app.report) {
    const url = `report.php?from=${p.from_ym}&to=${p.to_ym}`
    // The archived #78 head predates change_direction. Require it on the merged API.
    const expected = structuredClone(report)
    if (app.key==='pr78') delete expected.kpi.change_direction
    for (const path of [url,url+'&'+fake]) {
      const actual = await get(path)
      eq(actual,expected,path)
      for (const key of ['revenue','paid','debt']) {
        assert.equal(typeof actual.kpi[key], typeof expected.kpi[key], 'No14 money type '+key)
      }
      for (const key of ['revenue','paid']) assert.deepEqual(actual[key],expected[key])
      assert.deepEqual(actual.top_customers.map(c=>c.revenue),expected.top_customers.map(c=>c.revenue))
    }
  }
  if (app.home) {
    for (const url of ['reminders.php','reminders.php?'+fake]) {
      const {server_time,session_marker,...actual} = await get(url)
      assert.ok(session_marker===session.session_marker,'Home: wrong session')
      assert.equal(server_time.slice(0,10),p.today)
      assert.equal(actual.debt,String(home.debt),'Home debt as decimal string')
      eq(actual,home,'home')
    }
  }
  if (app.key!=='main' && !app.full && !extensive) return
  if (app.key==='main' || extensive) {
    for (const care of [0,1]) {
      const set = customers.filter(c => !care || c.needs_care).map(c =>
        select(c,customerFields+' next_contact_at order_count revenue'))
      for (let page=1;page<=Math.max(1,Math.ceil(set.length/10));page++) {
        eq(await get(`customers.php?needs_care=${care}&page=${page}&${fake}`), {
          today:p.today,total:set.length,items:set.slice(page*10-10,page*10),page,per_page:10,
        },'No6.'+care+'.'+page)
      }
    }
    for (const c of customers) {
      const id = c.id
      const items = orders.filter(o => o.customer_id===id)
      eq(await get('customer-detail.php?id='+id),{
        customer:select(c,customerFields+' note created converted_at'),today:p.today,
        totals:select(c,'order_count revenue paid outstanding'),
        orders:items.map(o => select(o,'id order_code order_date product_name quantity total_amount paid_amount payment_status')),
      },'No9.'+id)
      const {csrf_token,server_time,...history} = await get('customer_activity.php?customer_id='+id)
      assert.ok(csrf_token && server_time.startsWith(p.today))
      eq(history,{ customer_id:id,...select(c,'code name last_activity_at next_contact_at'),
        items:visits.filter(v => v.customer_id===id).map(v => select(v,'id activity_type activity_at content next_contact_at')) },'care.'+id)
    }
  }
  async function list(query, items, size=10) {
    const url = 'orders.php?' + fake + '&' + query
    if (!app.full) {
      eq(await get(url),{items,total:items.length},'No11.T2')
      return
    }
    // Check every page on normal fixtures and both ends on the 10,001-order precision case.
    const last = Math.max(1,Math.ceil(items.length/size))
    const pages = items.length>1000 ? [1,last] : Array.from({length:last},(_,i)=>i+1)
    const amounts = totals(items)
    for (const page of pages) {
      const {session_marker,...result} = await get(url+'&page='+page+'&per_page='+size)
      assert.ok(session_marker===session.session_marker,'No11: wrong session')
      eq(result,{
        items:items.slice((page-1)*size,page*size),total:items.length,totals:amounts,page,per_page:size,
      },'No11.'+query+'.'+page)
    }
  }
  await list('', orders)
  if (extensive) {
    await list('customer=KH00001',orders.filter(o => o.customer_code==='KH00001'))
    await list('product='+encodeURIComponent('Cà phê'),orders.filter(o => o.product_name.includes('Cà phê')))
    await list('product=none-50',[])
  }
  if (!app.full) return
  const debts = orders.filter(o => o.payment_status<3)
  await list('payment_status[]=1&payment_status[]=2',debts)
  eq([debts.length,totals(debts).outstanding],[home.debt_count,home.debt],'No11.Home')
  const inPeriod = orders.filter(o => o.order_date>=p.period_start && o.order_date<p.exclusive_end)
  await list('order_date_from='+p.period_start+'&order_date_to='+dateAt(p.to_ym,1,0),inPeriod,20)
  eq([inPeriod.filter(o=>o.payment_status!==4).length,totals(inPeriod).revenue,totals(inPeriod).paid],
    [s.kpi.orders,s.kpi.revenue,s.kpi.paid],'No11.No14')
  if (extensive) {
    await list('',orders,20)
    await list('payment_status[]=4',orders.filter(o => o.payment_status===4))
    if (orders.length) {
      const day = orders.at(-1).order_date
      await list('order_date_from='+day+'&order_date_to='+day,orders.filter(o => o.order_date===day))
      await list('customer=KH00001&product='+encodeURIComponent('Cà phê')+'&payment_status[]=3',
        orders.filter(o => o.customer_code==='KH00001' && o.product_name.includes('Cà phê') && o.payment_status===3))
    }
  }
}
module.exports = { http, post, login, same, compare, totals }
