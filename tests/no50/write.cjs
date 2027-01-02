const assert = require('node:assert/strict')
const { http, post, login } = require('./http.cjs')
const { monthAt } = require('./read.cjs')

module.exports = async function writes({env,f,seed,check,state,pass}) {
  const { apps, worker, sql, today, browser, verify } = env
  const api = apps[0].api
  const full = apps.find(a=>a.full)
  const report = apps.find(a=>a.report)
  const ym = today.slice(0,7)
  const form = async (ctx,url,values) => {
    const { form_id,csrf_token } = await http(ctx,url)
    return (action,status=200,patch={},method='POST') =>
      http(ctx,url,status,method,{ ...values,...patch,form_id,action },csrf_token)
  }
  const visit = (id,n,time=f.day(-2),next=today+' 00:00:00') => ({
    customer_id:id, activity_type:n, activity_at:time+' 00:00:00',next_contact_at:next,content:'Test '+n,
  })
  const activity = 'customer_activity.php'
  const history = (ctx,id) => http(ctx,api+activity+'?customer_id='+id)
  const del = (ctx,id,code) => post(ctx,api,'customers.php',{id},code,'DELETE')
  const base = { name:'Mẫu',customer_type:1 }
  const order = { quantity:2,unit_price:100000,total_amount:1,paid_amount:50000,
    product_name:'Test',payment_status:2,order_date:today }

  await verify()
  for (const [i,u] of seed.entries()) {
    const {ctx} = u
    const other = seed[1-i]
    const id = i===0 ? 25 : 1
    const oid = i===0 ? 49 : 1
    const before = state(other.id), own = state(u.id)
    const spoof = {user_id:other.id}
    for (const path of ['customer-detail.php?id='+id,'customer-edit.php?id='+id,
      'order-edit.php?id='+oid,activity+'?customer_id='+id]) await http(ctx,api+path,404)
    await post(ctx,api,'customer-edit.php?id='+id,{...base,...spoof,id},404,'PUT')
    await post(ctx,api,'order-edit.php?id='+oid,{...order,...spoof,customer_id:id,action:'update'},404)
    await del(ctx,id,404)
    if (full) await post(ctx,full.api,'orders.php',{id:oid,...spoof},404,'DELETE')
    const ownId = i===0 ? 1 : 25
    const token = (await history(ctx,ownId)).csrf_token
    await http(ctx,api+activity,404,'POST',visit(id,1),token)
    await http(ctx,api+activity,404,'DELETE',{customer_id:id,id},token)
    const denied = await http(ctx,api+activity,404,'DELETE',{customer_id:ownId,id},token)
    assert.equal(denied.reason,'activity_missing')
    const create = await form(ctx,api+'order-create.php',{...order,...spoof,customer_id:id})
    assert.ok((await create('validate',422)).customer_id)
    assert.equal((await http(ctx,api+'customers.php',403,'DELETE',{id})).reason,'invalid_csrf')
    assert.ok(state(other.id)===before && state(u.id)===own)
    pass('KT02 U'+u.id+' cross-owner 404, foreign customer 422, invalid CSRF 403, DB unchanged')
  }

  const auth = f.user('Lock')
  const guest = await browser.newContext()
  const admin = await login(env,'admin001')
  const out = await login(env,auth.email)
  await post(out,api,'logout.php',{})
  const targets = apps.flatMap(a=>[
    ...((a===apps[0] || a.full) ? ['customers.php','customer-detail.php?id=1','customer-edit.php?id=1',
      'customer-create.php','orders.php','order-create.php','order-edit.php?id=1',activity+'?customer_id=1'] : []),
    ...(a.report ? ['report.php?from='+ym+'&to='+ym] : []),...(a.home ? ['reminders.php'] : []),
  ].map(path=>a.api+path))
  const locked = await login(env,auth.email)
  const idle = await login(env,auth.email)
  const status = () => sql('SELECT status,session_version FROM users WHERE id='+auth.id)
  assert.equal(status(),'1\t0')
  await verify()
  await post(admin,api,'users.php',{action:'lock',id:auth.id})
  assert.equal(status(),'2\t1')
  for (const [key,ctx] of [['locked',locked],['guest',guest],['logout',out],['admin',admin]]) {
    for (const url of targets) {
      assert.equal((await http(ctx,url,403)).reason,key==='admin'?'wrong_role':'session_required',key+' '+url)
    }
    pass('KT02 '+key,targets.length,'HTTP 403',key==='admin'?'wrong_role':'session_required')
    if (key==='locked') {
      await verify()
      await post(admin,api,'users.php',{action:'unlock',id:auth.id})
      assert.equal(status(),'1\t1')
      // This second session never requested anything during the lock.
      assert.equal((await http(idle,api+'orders.php',403)).reason,'session_required')
      await idle.close()
      const fresh = await login(env,auth.email)
      assert.equal((await http(fresh,api+'orders.php')).total,0)
      await fresh.close()
      pass('KT02 Admin lock/unlock session_version 0->1->1, idle 403, new login 200')
    }
    await ctx.close()
  }
  if (report) {
    const get = path=>http(seed[0].ctx,report.api+'report.php?'+path,422)
    for (const [query,field] of [['to='+ym,'from'],['from='+ym+'&to=2025-13','to'],
      ['from='+ym+'&to='+monthAt(ym,-1),'from'],['from='+ym+'&to='+monthAt(ym,1),'to'],
      ['from='+monthAt(ym,-24)+'&to='+ym,'to']]) assert.ok((await get(query))[field])
    pass('KT07 No14 5 invalid periods HTTP 422')
  }
  await verify()
  const u = f.user('Write')
  const ctx = await login(env,u.email), ctx2 = await login(env,u.email,worker)
  const cf = (values,ctx1=ctx,url=api) => form(ctx1,url+'customer-create.php',{...base,...values})
  const c1 = await cf({email:'   FIRST@EXAMPLE.TEST '})
  const c2 = await cf({phone:' 090.123-4567 '},ctx2,worker)
  await Promise.all([c1('validate'),c2('validate')])
  await verify()
  const [x,y] = await Promise.all([c1('create',201),c2('create',201)])
  assert.deepEqual([x.code,y.code].sort(),['KH00001','KH00002'])
  assert.equal(sql(`SELECT email,phone FROM customers WHERE id=${x.id}`),'first@example.test\tNULL')
  assert.equal(sql(`SELECT email,phone FROM customers WHERE id=${y.id}`),'NULL\t0901234567')
  pass('KT05 concurrent No7',x.code,y.code,'email/phone normalized')
  const fb = {facebook_url:'https://facebook.com/sample50'}
  const z = await (await cf(fb))('create',201)
  await (await cf(fb))('create',201)
  await (await cf({phone:'01234567890'}))('create',201)
  const before = state(u.id)
  for (const [patch,field] of [[{email:' ',phone:' ',facebook_url:' '},'contact'],
    [{email:' First@Example.test '},'email'],[{phone:'090-123 4567'},'phone'],[{phone:'1234567890'},'phone']]) {
    const create = await cf(patch)
    const change = await form(ctx,api+'customer-edit.php?id='+z.id,{...base,code:z.code,...patch})
    assert.ok((await create('create',422))[field])
    assert.ok((await change('validate',422))[field])
    assert.ok((await change('update',422,{},'PUT'))[field])
  }
  assert.ok(state(u.id)===before)
  pass('KT05 No7/8 missing contact, duplicates and bad phone rejected; single channels and same Facebook OK')

  const addOrder = (id,patch={},c=ctx,url=api) => form(c,url+'order-create.php',{...order,customer_id:id,...patch})
  const changeOrder = (o,id,patch={}) => form(ctx,api+'order-edit.php?id='+o.id,{...order,customer_id:id,...patch})
  const type = id => sql('SELECT customer_type,converted_at FROM customers WHERE id='+id)
  const wrong = await addOrder(x.id)
  for (const [patch,key] of [[{paid_amount:0},'form'],[{paid_amount:200000},'form'],[{paid_amount:200001},'form'],
    [{quantity:0},'quantity'],[{quantity:100001},'quantity'],[{unit_price:-1},'unit_price'],[{unit_price:1000000001},'unit_price'],
    [{quantity:1000,unit_price:1000000000},'form']]) {
    assert.ok((await wrong('validate',422,patch))[key])
  }
  assert.equal(state(u.id)===before,true)
  pass('KT05 partial payment and amount bounds 8x422')
  const cancelled = await addOrder(y.id,{payment_status:4})
  await cancelled('validate')
  const o = await cancelled('create',201)
  assert.equal(type(y.id),'1\tNULL')
  await del(ctx,y.id,409)
  const change = await changeOrder(o,y.id)
  const validated = await change('validate')
  assert.equal(validated.total_amount,200000)
  await change('update')
  const stamp = type(y.id)
  assert.match(stamp,/^2\t\d{4}-/)
  for (const amount of [0,200000,200001]) {
    assert.ok((await (await changeOrder(o,y.id,{paid_amount:amount}))('validate',422)).form)
  }
  const cancel = await changeOrder(o,y.id,{payment_status:4})
  await cancel('validate')
  await cancel('update')
  assert.equal(type(y.id),stamp)
  if (full) {
    await post(ctx,full.api,'orders.php',{id:o.id},200,'DELETE')
    assert.equal(type(y.id),stamp)
    assert.equal(sql('SELECT COUNT(*) FROM orders WHERE id='+o.id),'0')
  }
  pass('KT05 cancelled-only 409, edit converts once, No13 partial 3x422, cancel'+(full?'/delete':''),stamp)
  const create1 = await addOrder(x.id)
  const create2 = await addOrder(x.id,{product_name:'Test 2'},ctx2,worker)
  await Promise.all([create1('validate'),create2('validate')])
  await verify()
  const [r1,r2] = await Promise.all([create1('create',201),create2('create',201)])
  assert.notEqual(r1.order_code,r2.order_code)
  assert.equal(sql(`SELECT COUNT(*),SUM(total_amount),SUM(paid_amount) FROM orders WHERE customer_id=${x.id}`),'2\t400000\t100000')
  const converted = type(x.id)
  assert.match(converted,/^2\t\d{4}-/)
  const resave = await changeOrder(r1,x.id,{payment_status:3})
  const stale = await form(ctx2,worker+'order-edit.php?id='+r1.id,{...order,customer_id:x.id})
  const orderState = () => sql('SELECT edit_version,paid_amount FROM orders WHERE id='+r1.id+' AND user_id='+u.id)
  assert.equal(orderState(),'0\t50000')
  await stale('validate')
  await resave('validate')
  await verify()
  await resave('update')
  assert.equal(orderState(),'1\t200000')
  const settled = state(u.id)
  assert.equal((await stale('update',409)).reason,'order_changed')
  await resave('update')
  assert.ok(state(u.id)===settled)
  assert.equal(type(x.id),converted)
  pass('KT05 No13 edit_version 0->1, stale form 409, retry 200, paid stays 200000')
  pass('KT05 concurrent No12',r1.order_code,r2.order_code,'400000/100000, converted once',converted)
  const tok = (await history(ctx,z.id)).csrf_token
  await http(ctx,api+activity,200,'POST',visit(z.id,1),tok)
  assert.equal(sql('SELECT COUNT(*) FROM customer_activities WHERE customer_id='+z.id),'1')
  await del(ctx,z.id,200)
  assert.equal(sql(`SELECT COUNT(*) FROM customer_activities WHERE customer_id=${z.id};
    SELECT COUNT(*) FROM customers WHERE id=${z.id}`),'0\n0')
  pass('KT05 history-only delete HTTP 200, 0/0')
  await verify()
  const care = f.user('Care')
  const id = f.client(care)
  f.order(care,id,1,100000,2,50000,2)
  f.order(care,id,2,300000,3,300000)
  f.order(care,id,3,90000,4)
  care.ctx = await login(env,care.email)
  const csrf = (await history(care.ctx,id)).csrf_token
  const write = (body,method='POST',status=200) => http(care.ctx,api+activity,status,method,body,csrf)
  const t1 = f.day(-4), t2 = f.day(-3)
  const first = visit(id,1,t1,f.day(-1)+' 12:00:00')
  const second = visit(id,2,t2)
  const back = visit(id,3,f.day(-5),f.day(1)+' 12:00:00')
  const tie = visit(id,4,t2,today+' 23:59:59')
  const none = visit(id,5,f.day(-2),null)
  assert.ok((await write({...first,next_contact_at:first.activity_at},'POST',422)).next_contact_at)
  for (const [i,[v,latest]] of [[first,first],[second,second],[back,second],[tie,tie],[none,none],
    [null,tie],[null,second],[null,first],[null,back],[null,null]].entries()) {
    await verify()
    if (v) await write(v)
    else {
      const row = (await history(care.ctx,id)).items[0]
      await write({customer_id:id,id:row.id},'DELETE')
    }
    const due = latest?.next_contact_at && latest.next_contact_at.slice(0,10)<=today ? 1 : 0
    const s = await check(care,'KT06-'+(i+1),{due_count:due,revenue:500000,paid:350000,debt:150000})
    assert.deepEqual([s.customers[0].activity_type,s.customers[0].next_contact_at,s.customers[0].last_activity_at],
      [latest?.activity_type??null,latest?.next_contact_at??null,latest?.activity_at??null])
    console.log('LATEST',i+1,s.visits.length,s.customers[0].activity_type,s.customers[0].next_contact_at)
  }
  pass('KT06 10 transitions, invalid appointment 422, unchanged amounts')
}
