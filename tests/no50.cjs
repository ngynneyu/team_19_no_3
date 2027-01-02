// Windows CLI from repo root. The SQL-only mode does not require npm or a web server.
const assert = require('node:assert/strict')
const isolated = require('./no50/env.cjs')
const schema = require('./no50/schema.cjs')
const fixtures = require('./no50/fixtures.cjs')
const { snapshot, drafts, checkParams } = require('./no50/read.cjs')
const api = require('./no50/http.cjs')
const args = process.argv.slice(2)
const options = Object.fromEntries(args.map(flag => {
  assert.ok(['--sql','--drafts','--checks','--t2','--shots','--upgrade','--mysql84','--ci-db','--integrated'].includes(flag),flag)
  return [flag.slice(2),true]
}))
assert.ok(!options.sql || args.every(a=>['--sql','--upgrade','--mysql84','--ci-db'].includes(a)))
assert.ok(!options['ci-db'] || options.sql && options.mysql84,'--ci-db requires --sql --mysql84')
if (options.integrated) {
  assert.ok(!options.drafts, '--integrated requires a single checkout')
  const missing = ['report','reminders'].filter(name =>
    !require('node:fs').existsSync('final-api/app/controller/' + name + '.php'))
  assert.equal(missing.length, 0, 'Incomplete integration on main: ' + missing.join(', '))
}
const vue = options.sql ? null : require('./no50/vue.cjs')

async function run(env) {
  const { sql, today, apps, verify } = env
  const f = fixtures(env)
  const { month, at } = f
  const samples = []
  const now = month(0), first = month(-11), period = month(-1)
  let passed = 0
  function pass(name, ...data) { console.log('PASS',++passed,name,...data) }
  schema(sql)
  pass('T2 + schema + constraints')
  if (options.upgrade) {
    await schema.upgrade(env)
    pass('T2 dd2751b to T4 migrations, every old field preserved, two owners vs fresh 05')
  } else console.log('SKIP migration from dd2751b (add --upgrade)')
  checkParams(sql,today)
  assert.throws(()=>api.same({revenue:'500000'},{revenue:500001},'control'),/revenue.*delta -1/)
  pass('parameters + comparator negative control')
  if (apps.length) assert.ok(apps.every(a=>a.full),'T4 No11 missing')
  if (options.integrated) assert.ok(apps.length===1 && apps[0].report && apps[0].home, 'No14 and Home required together')
  if (options.drafts) {
    assert.ok(apps.find(a=>a.key==='pr78')?.report && apps.find(a=>a.key==='pr79')?.home)
  }
  console.log('COVERAGE',apps.map(a=>a.key+'='+(a.full?'No11':'T2')+(a.report?'+No14':'')+(a.home?'+Home':'')).join(' ') || 'SQL only')
  if (!apps.some(a=>a.report)) console.log('SKIP No14 HTTP/Vue')
  if (!apps.some(a=>a.home)) console.log('SKIP Home HTTP/Vue')
  if (!apps.some(a=>a.full)) console.log('SKIP No11 T4 HTTP/Vue')
  const state = id => sql(['customers','orders','customer_activities'].map(t=>
    'SELECT * FROM '+t+' WHERE user_id='+id+' ORDER BY id;').join('\n'))
  async function check(u,label,expected,from=period,to=from,extensive=false) {
    const prefix = label+' (uid='+u.id+') '+from+'..'+to
    if (apps.length && !u.ctx) u.ctx = await api.login(env,u.email)
    await verify()
    const before = state(u.id)
    const s = snapshot(sql,u.id,from,to,today)
    const { kpi:k,home:h } = s
    try {
      const values = { ...s.no11,...s.due,...k,top:s.top.length }
      for (const [key,value] of Object.entries(expected)) api.same(values[key],value,'SQL.'+key)
      if (options.drafts) drafts(sql,s,apps)
      for (const app of apps) {
        try {
          await api.compare(app,u.ctx,s,extensive)
          if (app.key==='main' || app.report || app.home || extensive) await vue.compare(app,u.ctx,s,label,extensive)
        } catch (e) { throw Error(app.key+' '+e.message,{cause:e}) }
      }
      assert.equal(state(u.id)===before,true,'CRM data changed during read')
      if (options.shots && !label.startsWith('KT06-')) {
        samples.push(JSON.stringify({label,owner:u.id,today,from,to,no11:s.no11,period:s.period_orders,
          report:s.report,home:h}))
      }
      pass(prefix, 'rows/valid/rev/paid/avg/debt/count/due/late',s.no11.total,k.orders,k.revenue,k.paid,k.average,k.debt,k.debt_count,h.due_count,h.overdue_count,
        'top',s.top.map(c=>c.id+'@'+c.share).join(',')||'-')
      return s
    } catch (e) { throw Error(prefix+' '+e.message,{cause:e}) }
  }
  const seed = [1,2].map(id=>({id,email:'user0'+id+'@example.test'}))
  for (const u of seed) {
    const s = await check(u,'U'+u.id,{total:48,gross:10560000,orders:36,revenue:9360000,paid:3960000,
      debt:5400000,debt_count:24,average:260000,total_customers:24,converted:12,new_customers:24,conversion:50,
      due_count:today.slice(8)>='15'?18:16,overdue_count:today.slice(8)>'15'?18:16},first,now,true)
    const c = s.customers.at(-1)
    assert.deepEqual([c.id,c.code,c.order_count,c.revenue,c.paid,c.outstanding,s.visits.filter(a=>a.customer_id===c.id).length,
      s.orders.at(-1).id,s.orders.at(-1).order_code],[u.id===1?1:25,'KH00001',3,780000,330000,450000,2,u.id===1?1:49,'DH000001'])
    assert.deepEqual([s.customers.filter(x=>x.customer_type===1).length,s.customers.filter(x=>x.next_contact_at).length,
      s.visits.length,new Set(s.visits.map(v=>v.customer_id)).size],[12,18,24,22])
    assert.deepEqual([1,2,3,4].map(n=>s.orders.filter(o=>o.payment_status===n).length),[12,12,12,12])
    s.months.forEach((v,i)=>assert.deepEqual(Object.values(v),[month(i-11),2,1,2*i+2,780000,330000,3]))
    pass('U'+u.id+' monthly and KH00001',c.id,s.orders.at(-1).id)
  }
  await check(seed[0],'24m',{orders:36,total_customers:24},month(-23),now)
  await check(seed[1],'equal',{orders:3,change_revenue:0,change_orders:0,change_new:0},now)
  await verify()
  const a = f.small('A'), b = f.small('B')
  const small = [
    [a,200000,50000,300000],[b,240000,40000,160000],
  ]
  for (const [u,total,paid,more] of small) {
    const other = u===a ? b : a
    const saved = state(other.id)
    const amount = total+more
    const s1 = await check(u,u.key+'1',{total:2,orders:1,revenue:total,paid,debt:total-paid,debt_count:1,average:total,top:1},period,period,true)
    assert.equal(s1.debts[0].id,u.first)
    u.second()
    const s2 = await check(u,u.key+'2',{total:3,orders:2,revenue:amount,paid:paid+more,debt:total-paid,debt_count:1,average:amount/2},period,period,true)
    assert.equal(s2.debts[0].id,u.first)
    assert.deepEqual([s2.customers[0].order_count,s2.customers[0].revenue,s2.customers[0].paid],
      [2,amount,paid+more])
    assert.deepEqual(s2.orders.map(o=>o.order_code).sort(),['DH000001','DH000002','DH000003'])
    if (u===a) {
      const copy = f.outside()
      a.copy = copy
      const s = await check(copy,'A2x',{total:4,orders:2,revenue:500000,paid:350000,debt:230000,debt_count:2,outstanding:230000},period,period,true)
      assert.equal(s.kpi.revenue-s.kpi.paid,150000)
      await verify()
      sql(`UPDATE orders SET payment_status=3,paid_amount=total_amount WHERE user_id=${copy.id} AND order_code='DH000001'`)
      await check(copy,'A2x-paid',{total:4,orders:2,revenue:500000,paid:500000,debt:80000,debt_count:1,outstanding:80000},period,period,true)
      // Restore the separate fixture for the later account-switch regression.
      await verify()
      sql(`UPDATE orders SET payment_status=2,paid_amount=50000 WHERE user_id=${copy.id} AND order_code='DH000001'`)
      await check(copy,'A2x-restored',{revenue:500000,paid:350000,debt:230000,debt_count:2},period,period)
    }
    if (apps.length) {
      await vue.settle(env,u,s2)
      if (apps.some(app=>app.home && app.report)) {
        pass(u.key+' Home -> No14 -> Home -> No13 -> Home -> No14 -> Home, same document, debt',s2.home.debt,'-> 0, revenue',amount)
      }
    }
    else sql(`UPDATE orders SET payment_status=3,paid_amount=total_amount WHERE id=${u.first} AND user_id=${u.id}`)
    await check(u,u.key+'3',{total:3,orders:2,revenue:amount,paid:amount,debt:0,debt_count:0,average:amount/2},period,period,true)
    assert.equal(state(other.id)===saved,true,'other owner changed')
    pass(u.key+'1..3 other owner unchanged',other.id)
  }
  if (apps.length) {
    for (const app of apps) {
      if (app.report || app.home) await vue.switchUser(env, app, a.copy, b)
      if (app.report && app.home) await vue.switchUser(env, { ...app, report:false }, a.copy, b)
    }
    if (apps.some(a => a.report || a.home)) pass('KT02 Vue switch A2x -> B3, report/Home refreshed')
  }
  const cal = f.calendar()
  const s = await check(cal,'Calendar',{orders:6,top:5,new_customers:2,converted:1,conversion:50,opening:6,total_customers:8,
    change_total:33.3,change_new:-66.7,change_orders:null,change_revenue:null,revenue:660000,paid:660000},month(-3),period,true)
  assert.deepEqual(s.top.map(c=>[c.code,c.revenue,c.share]),[
    ['KH00001',180000,27.3],['KH00002',150000,22.7],['KH00003',120000,18.2],['KH00004',90000,13.6],['KH00005',60000,9.1]])
  assert.deepEqual(Object.values(s.months[1]),[month(-2),0,0,7,0,0,0])
  await check(cal,'empty',{new_customers:0,orders:0,top:0,total_customers:7,average:null,change_revenue:-100},month(-2))
  await check(cal,'zero',{orders:1,top:1,revenue:0,average:0,change_orders:-80},now).then(res=>assert.equal(res.top[0].share,null))
  const old = f.user('Old')
  f.client(old,1,at(-2),at(-1))
  await check(old,'old',{converted:1,new_customers:0,conversion:null,orders:0,top:0})
  const clock = await check(f.home(false),'Clock',{due_count:3,overdue_count:1,debt_count:0})
  assert.deepEqual(clock.appointments.map(c=>c.days),[1,0,0])
  const bulk = await check(f.home(true),'Bulk',{due_count:12,overdue_count:0,debt_count:12,debt:750000},first,now,true)
  assert.deepEqual(bulk.appointments.map(c=>c.id),bulk.customers.map(c=>c.id).reverse().slice(0,10))
  assert.deepEqual(bulk.debts.map(o=>o.id),bulk.orders.map(o=>o.id).reverse().slice(0,10))
  pass('Calendar, Clock and Bulk line checks')
  if (apps.length) {
    await require('./no50/write.cjs')({env,f,seed,check,state,pass})
  } else console.log('SKIP HTTP/Vue and multi-session writes; A3/B3 by SQL')
  // Separate committed data so No11, No14 and Home can observe identical large totals.
  await verify()
  const large = f.user('Large')
  const one = f.client(large,1), rest = f.client(large,2)
  sql(`INSERT INTO orders (user_id,customer_id,order_code,order_date,product_name,quantity,
      unit_price,total_amount,payment_status,paid_amount)
    SELECT ${large.id},IF(seq=1,${one},${rest}),CONCAT('DH',LPAD(seq,6,'0')),'${at(-1)}',
      'Test 50',999,999999999,998999999001,1,0 FROM (
        WITH RECURSIVE digits(n) AS (SELECT 0 UNION ALL SELECT n+1 FROM digits WHERE n<9)
        SELECT 1+a.n+10*b.n+100*c.n+1000*d.n AS seq FROM digits a CROSS JOIN digits b
          CROSS JOIN digits c CROSS JOIN digits d UNION ALL SELECT 10001
      ) seqs ORDER BY seq`)
  const sum = String(10001n*999n*999999999n)
  const fixed = {total:10001,orders:10001,average:998999999001,revenue:sum,top:2}
  await check(large,'LargeDebt',{...fixed,paid:0,debt:sum,debt_count:10001})
  await verify()
  sql(`UPDATE orders SET payment_status=3,paid_amount=total_amount WHERE user_id=${large.id}`)
  await check(large,'LargePaid',{...fixed,paid:sum,debt:0,debt_count:0})
  if (!options.drafts) {
    // An old lead converts this month. A one-dong difference rounds to 0% in both directions.
    const tiny = f.user('Direction')
    const c = f.client(tiny,1,at(-2),at(-1))
    f.client(tiny,2,at(-1),at(-1))
    f.order(tiny,c,1,100000,3,100000,1,at(-2))
    const id = f.order(tiny,c,2,100001,3,100001)
    for (const dir of [1,-1]) {
      if (dir<0) {
        await verify()
        sql('UPDATE orders SET unit_price=99999,total_amount=99999,paid_amount=99999 WHERE user_id='+tiny.id+' AND id='+id)
      }
      await check(tiny,dir>0?'TinyUp':'TinyDown',{conversion:200,converted:2,new_customers:1,
        revenue:100000+dir,paid:100000+dir,change_revenue:0,dir_revenue:dir})
    }
  }
  if (options.shots) require('node:fs').writeFileSync('docs/testing/issue-50-sql/samples.jsonl',samples.join('\n')+'\n')
  console.log('TOTAL',passed+'/'+passed,'groups')
}
isolated(options,run).catch(e => {
  console.error('FAIL',e.stack)
  if (e.cause) console.error(e.cause.cause?.stack ?? e.cause.stack)
  process.exitCode = 1
})
