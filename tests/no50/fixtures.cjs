const { dateAt, monthAt } = require('./read.cjs')
const assert = require('node:assert/strict')

module.exports = function fixtures({ sql, today, tag }) {
  const ym = today.slice(0,7)
  const day = offset => dateAt(ym,0,Number(today.slice(-2))+offset)
  const month = n => monthAt(ym,n)
  const at = (n,d=1) => dateAt(ym,n,d)
  const index = (prefix,n) => prefix + String(n).padStart(prefix==='KH' ? 5 : 6,'0')
  const accounts = {}
  function user(key) {
    const email = tag + '-' + key + '@example.test'
    const id = Number(sql(`INSERT INTO users(email,name,password,avatar,status)
      SELECT '${email}','Test ${key}',password,'',1 FROM users WHERE id=1;
      SELECT LAST_INSERT_ID();`))
    assert.ok(id>4)
    console.log('USER',key,id)
    accounts[key]={id,email,key}
    return accounts[key]
  }
  function client(u, n=1, created=at(-1), converted=created, appointment=null) {
    const id = Number(sql(`INSERT INTO customers(user_id,code,name,customer_type,email,created,converted_at,next_contact_at)
      VALUES (${u.id},'${index('KH',n)}','Mẫu ${u.key} ${n}',${converted ? 2 : 1},'c${n}@example.test','${created}',
        ${converted ? "'"+converted+"'" : 'NULL'},${appointment ? "'"+appointment+"'" : 'NULL'});
      SELECT LAST_INSERT_ID()`))
    assert.ok(id>48)
    if (appointment) sql(`INSERT INTO customer_activities(user_id,customer_id,activity_at,activity_type,content,next_contact_at)
      VALUES (${u.id},${id},'${day(-4)}',${1+(n%5)},'Test ${n}','${appointment}')`)
    return id
  }
  function order(u,c,n,price,status,paid=0,qty=1,date=at(-1)) {
    const id = Number(sql(`INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
      VALUES (${u.id},${c},'${index('DH',n)}','${date}','Hàng ${u.key} ${n}',${qty},${price},${price*qty},${status},${paid});
      SELECT LAST_INSERT_ID()`))
    assert.ok(id>96)
    return id
  }
  function small(key) {
    const a = key==='A'
    const u = user(key)
    const c = u.c = client(u)
    u.first = order(u,c,1,a?100000:80000,2,a?50000:40000,a?2:3)
    order(u,c,3,a?90000:70000,4)
    u.second = () => order(u,c,2,a?300000:160000,3,a?300000:160000)
    return u
  }
  function outside() {
    const u = user('A2x')
    const c = u.c = client(u,1,at(-2))
    const a = accounts.A
    sql(`INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
      SELECT ${u.id},${c},order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount
      FROM orders WHERE user_id=${a.id} AND customer_id=${a.c} ORDER BY id`)
    order(u,c,4,80000,1,0,1,at(-1,0))
    return u
  }
  function calendar() {
    const u = user('Calendar')
    // Six equal-owner customers before S. Two new leads in range including one cancelled-only customer.
    const end = at(0,0)
    for (const [i,value] of [180,150,120,90,60,60].entries()) {
      const c = client(u,i+1,at(-5),i===0 ? at(-3) : at(-5))
      order(u,c,i+1,value*1000,3,value*1000,1,i===0 ? at(-3) : end)
    }
    client(u,7,end+' 23:59:59',null)
    const cancelled = client(u,8,at(-3),null)
    order(u,cancelled,7,999999,4,0,1,end)
    order(u,client(u,9,at(0)),8,0,3,0,1,at(0))
    return u
  }
  function home(bulk) {
    const u = user(bulk?'Bulk':'Clock')
    const times = bulk ? Array(12).fill(today+' 00:00:00') :
      [day(-1)+' 23:59:00',today+' 00:00:00',today+' 23:59:59',day(1)+' 00:00:00',null]
    times.forEach((time,i) => {
      const c = client(u,i+1,at(-1),bulk ? at(-1) : null,time)
      if (bulk) order(u,c,i+1,(i+1)*10000,i%2?2:1,i%2?5000:0,1,day(-Math.floor(i/2)))
    })
    return u
  }
  return { month,day,at,user,client,order,small,outside,calendar,home }
}
