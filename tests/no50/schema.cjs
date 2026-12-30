const assert = require('node:assert/strict')
const fs = require('node:fs')

module.exports = function schema(sql) {
  const oracle = /^8\.4\./.test(sql('SELECT VERSION()'))
  // MySQL 8 removed integer display widths. Signedness and DECIMAL widths still matter.
  const columnType = t => oracle ? t.replace(/^(bigint|int)\(\d+\)/,'$1') : t
  const rows = q => sql(q).split('\n')
  const meta = (cols, table, tail) => rows(`SELECT ${cols} FROM information_schema.${table}
    WHERE table_schema=DATABASE() ${tail}`)
  const tables = ['admins','customer_activities','customers','orders','users']
  assert.deepEqual(meta('table_name,engine,table_collation','tables','ORDER BY BINARY table_name'),
    tables.map(t => t + '\tInnoDB\tutf8mb4_unicode_ci'))
  const spec = fs.readFileSync('docs/requirements/No3_quan_ly_khach_hang_crm.md','utf8')
  const nullable = new Set('reset_password_token activation_token token_expired last_login reset_requested_at email phone facebook_url note next_contact_at converted_at'.split(' '))
  const defaults = { actived_flag: 1, customer_type: 1, payment_status: 1, status: 0, reset_requested: 0,
    paid_amount: 0, created: oracle ? 'CURRENT_TIMESTAMP' : 'current_timestamp()',
    updated: oracle ? 'CURRENT_TIMESTAMP' : 'current_timestamp()', activation_token: oracle ? '' : "''" }
  let count = 0
  for (const table of tables) {
    const ddl = sql('SHOW CREATE TABLE ' + table)
    assert.ok(ddl.includes('ENGINE=InnoDB') && ddl.includes('COLLATE=utf8mb4_unicode_ci'))
    const block = spec.replaceAll('\r\n','\n').split('#### ' + table + '\n')[1].split('\n###')[0]
    const expected = [...block.matchAll(/^\| \d+ \| (\w+) \| ([\w(),]+) \|/gm)].map(([,col,type]) => {
      const nullOK = nullable.has(col) && !(table === 'users' && col === 'email')
      const extra = col === 'id' ? 'auto_increment'
        : col === 'updated' ? (oracle ? 'DEFAULT_GENERATED on update CURRENT_TIMESTAMP' : 'on update current_timestamp()')
        : oracle && col === 'created' ? 'DEFAULT_GENERATED' : '-'
      type = columnType(type)
      assert.ok(ddl.includes('`' + col + '` ' + type), table + '.' + col)
      return [col,type,nullOK ? 'YES':'NO',defaults[col] ?? 'NULL',extra].join('\t')
    })
    // T4 adds concurrency metadata beyond the 55 business fields in No3.
    if (table === 'users' || table === 'orders') {
      const [after, field, declared] = table === 'users'
        ? ['status','session_version','int(10) unsigned']
        : ['note','edit_version','bigint(20) unsigned']
      const type = columnType(declared)
      const pos = expected.findIndex(line => line.startsWith(after + '\t'))
      assert.ok(pos >= 0 && ddl.includes('`' + field + '` ' + type))
      expected.splice(pos+1,0,[field,type,'NO',0,'-'].join('\t'))
    }
    assert.ok(expected.length)
    count += expected.length
    assert.deepEqual(meta("column_name,column_type,is_nullable,column_default,IF(extra='', '-',extra)",
      'columns',`AND table_name='${table}' ORDER BY ordinal_position`), expected)
  }
  assert.equal(count,57)
  assert.equal(sql('SELECT COUNT(*) FROM users WHERE session_version=0; SELECT COUNT(*) FROM orders WHERE edit_version=0;'),'4\n96')
  console.log('T4 version defaults: users 4/4, orders 96/96')
  const keys = meta("CONCAT(table_name,':',GROUP_CONCAT(column_name ORDER BY seq_in_index))",
    'statistics', 'AND non_unique=0 GROUP BY table_name,index_name')
  assert.deepEqual(keys.sort(), tables.map(t => t + ':id').concat(['admins:login_id','users:email',
    'customers:user_id,code','customers:user_id,email','customers:user_id,phone','customers:user_id,id',
    'orders:user_id,order_code']).sort())
  assert.equal(meta('COUNT(*)','statistics',"AND index_name='PRIMARY' AND column_name='id'")[0], '5')
  const fk = rows(`SELECT CONCAT(k.table_name,':',GROUP_CONCAT(k.column_name ORDER BY ordinal_position),
      '>',k.referenced_table_name,':',GROUP_CONCAT(k.referenced_column_name ORDER BY ordinal_position),
      ':',r.delete_rule,':',r.update_rule)
    FROM information_schema.key_column_usage k JOIN information_schema.referential_constraints r
      USING (constraint_schema,table_name,constraint_name)
    WHERE k.table_schema=DATABASE() GROUP BY k.table_name,k.constraint_name,k.referenced_table_name,r.delete_rule,r.update_rule`)
  assert.deepEqual(fk.sort(), ['customers','orders','customer_activities'].map(t =>
    t + ':user_id>users:id:RESTRICT:RESTRICT').concat([
      'orders:user_id,customer_id>customers:user_id,id:RESTRICT:RESTRICT',
      'customer_activities:user_id,customer_id>customers:user_id,id:CASCADE:RESTRICT']).sort())
  assert.equal(sql('SELECT GROUP_CONCAT(status ORDER BY id) FROM users'), '1,1,0,2')
  console.log('SCHEMA', count, 'columns; 5 PK, 7 UNIQUE, 5 FK, users 1/1/0/2')

  const orphan = table => `SELECT COUNT(IF(u.id IS NULL OR c.id IS NULL,1,NULL)),COUNT(IF(c.user_id<>x.user_id,1,NULL))
    FROM ${table} x LEFT JOIN customers c ON x.customer_id=c.id LEFT JOIN users u ON x.user_id=u.id`
  const anomalies = sql(`SELECT COUNT(IF(u.id IS NULL,1,NULL)),
      COUNT(IF(COALESCE(NULLIF(TRIM(c.email),''),NULLIF(TRIM(c.phone),''),NULLIF(TRIM(c.facebook_url),'')) IS NULL,1,NULL)),
      COUNT(IF(c.phone IS NOT NULL AND c.phone NOT REGEXP '^0[0-9]{9,10}$',1,NULL))
    FROM customers c LEFT JOIN users u ON c.user_id=u.id;
    ${orphan('orders')}; ${orphan('customer_activities')};
    SELECT COUNT(*) FROM orders WHERE quantity NOT BETWEEN 1 AND 100000 OR unit_price NOT BETWEEN 0 AND 1000000000
      OR total_amount<>quantity*unit_price OR total_amount>999999999999 OR NOT (
      payment_status IN (1,4) AND paid_amount=0 OR payment_status=2 AND paid_amount>0 AND paid_amount<total_amount
      OR payment_status=3 AND paid_amount=total_amount);
    SELECT COUNT(*) FROM customer_activities WHERE activity_type NOT BETWEEN 1 AND 5 OR next_contact_at<=activity_at;
    SELECT COUNT(*) FROM customers c WHERE NOT (c.next_contact_at <=> (SELECT a.next_contact_at FROM customer_activities a
      WHERE a.user_id=c.user_id AND a.customer_id=c.id ORDER BY activity_at DESC,id DESC LIMIT 1));`)
  assert.equal(anomalies, '0\t0\t0\n0\t0\n0\t0\n0\n0\n0')
  console.log('ANOMALIES', anomalies.replaceAll('\n',' / '))

  // A failed statement closes the client and rolls its transaction back.
  const negative = [
    [1451,'DELETE FROM users WHERE id=1'],
    [1451,'DELETE FROM orders WHERE customer_id=1 AND payment_status<>4; DELETE FROM customers WHERE id=1'],
    ...['orders','customer_activities'].map(t => [1452,'UPDATE ' + t + ' SET customer_id=25 WHERE id=1']),
    ...['code','email','phone'].map(c => [1062,`UPDATE customers a JOIN customers b ON b.id=1 SET a.${c}=b.${c} WHERE a.id=2`]),
    [1062,"UPDATE orders SET order_code='DH000001' WHERE id=2"],
    [1062,"UPDATE users SET email=(SELECT email FROM (SELECT email FROM users WHERE id=1) s) WHERE id=2"],
    [1062,'INSERT INTO admins(login_id,password) SELECT login_id,password FROM admins WHERE id=1'],
    ...['quantity=0,total_amount=0','quantity=100001,unit_price=1,total_amount=100001',
      'unit_price=1000000001,total_amount=1000000001','unit_price=-1,total_amount=-1',
      'paid_amount=1','payment_status=2,paid_amount=0','payment_status=2,paid_amount=total_amount+1',
      'payment_status=3,paid_amount=0','payment_status=4,paid_amount=1'].map(set => [oracle ? 3819 : 4025, 'UPDATE orders SET ' + set + ' WHERE id=3']),
  ]
  for (const [code, query] of negative) {
    assert.throws(() => sql('START TRANSACTION; ' + query + '; ROLLBACK;'), new RegExp('ERROR ' + code + ' '), query)
  }
  assert.equal(sql(`START TRANSACTION;
    UPDATE customers SET email=NULL,phone=NULL,facebook_url=NULL WHERE id=2;
    SELECT COUNT(*) FROM customers WHERE id=2 AND email IS NULL AND phone IS NULL AND facebook_url IS NULL;
    DELETE FROM customers WHERE id=2;
    SELECT COUNT(*) FROM customer_activities WHERE customer_id=2;
    UPDATE orders SET quantity=100000,unit_price=0,total_amount=0 WHERE id=3;
    UPDATE orders SET quantity=1,unit_price=1000000000,total_amount=1000000000 WHERE id=3;
    ROLLBACK;
    SELECT COUNT(*) FROM customer_activities WHERE customer_id=2;`), '1\n0\n1')
  console.log('CONSTRAINTS', negative.length, 'expected errors; NULL x3 allowed by DB, cascade 1/0/1, boundaries OK')
}

// Fresh T4 imports must never receive 031/040. Use a third, disposable T2 schema.
module.exports.upgrade = async function upgrade({sql,verify,configure,today}) {
  const oldName = 'crm50_upgrade'
  const old = query => sql(query,false,oldName)
  const tables = ['admins','users','customers','orders','customer_activities']
  const sha = 'dd2751b8e6e882dd7fe6a831cd4bbeed9159726b'
  const files = ['01_admins_users','02_customers','03_orders_activities'].map(f =>
    require('node:child_process').execFileSync('git',['show',sha+':database/'+f+'.sql'],{encoding:'utf8',windowsHide:true}))
  await verify()
  sql('CREATE DATABASE '+oldName+' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
  configure(oldName)
  try {
    await verify(oldName)
    assert.equal(old('SHOW TABLES'),'')
    for (const source of files) {
      await verify(oldName)
      old(source)
    }
    const columns = tables.map(t => old('SHOW COLUMNS FROM '+t).split('\n').map(row => row.split('\t')[0]))
    const select = tables.map((t,i) => 'SELECT '+columns[i].join(',')+' FROM '+t+' ORDER BY id;').join('\n')
    const before = old(select)
    for (const [table,field,file,count] of [
      ['users','session_version','031_session_version',4],
      ['orders','edit_version','040_order_edit_version',96],
    ]) {
      await verify(oldName)
      assert.equal(old("SHOW COLUMNS FROM "+table+" LIKE '"+field+"'"),'')
      old('SOURCE database/migrations/'+file+'.sql')
      assert.equal(old('SELECT COUNT(*) FROM '+table+' WHERE '+field+'=0'),String(count))
      assert.ok(old(select)===before,'changed legacy values: '+file)
      console.log('UPGRADE',file, count, 'zero versions; legacy values unchanged')
    }
    for (const t of tables) assert.equal(old('SHOW COLUMNS FROM '+t),sql('SHOW COLUMNS FROM '+t))
    const to = today.slice(0,7), from = require('./read.cjs').monthAt(to,-11)
    for (const id of [1,2]) {
      const q = "SET @owner="+id+",@from_ym='"+from+"',@to_ym='"+to+"',@today_vn='"+today+"';\nSOURCE database/tests/05_reconcile.sql"
      assert.ok(old(q)===sql(q),'05 differs for U'+id+' on upgraded T2')
      console.log('UPGRADE U'+id+' all 05 rows match fresh T4')
    }
  } finally {
    configure('crm50_app')
    await verify()
  }
}
