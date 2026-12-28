// Called only after no35.cjs has verified a private instance and two PHP workers.
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const tables = ['admins', 'users', 'customers', 'orders', 'customer_activities']
const counts = 'SELECT @@foreign_key_checks,' + tables.map(t => `(SELECT COUNT(*) FROM ${t})`).join(',')
const baseline = '1\t1\t4\t48\t96\t48'
const column = `SELECT DATA_TYPE,COLUMN_TYPE LIKE '%unsigned%',IS_NULLABLE,COLUMN_DEFAULT
  FROM information_schema.columns WHERE table_schema=DATABASE()
  AND table_name='users' AND column_name='session_version'`

function prepare(sql, version) {
  console.log('DB0', version.split(' for ')[0], sql(`SELECT NOW(),CURRENT_DATE,VERSION(),DATABASE(),
    @@port,@@foreign_key_checks,@@character_set_database,@@collation_database,@@time_zone`))
  assert.equal(sql('SHOW TABLES'), '')
  assert.equal(sql('SELECT @@character_set_database,@@collation_database,@@time_zone'),
    'utf8mb4\tutf8mb4_unicode_ci\t+07:00')
  console.log('DB0 SHOW TABLES = 0')
}

function orderVersions(db) {
  assert.equal(db("SELECT DATA_TYPE,COLUMN_TYPE LIKE '%unsigned%',IS_NULLABLE,COLUMN_DEFAULT " +
    "FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='orders' " +
    "AND column_name='edit_version'"), 'bigint\t1\tNO\t0')
  assert.equal(db('SELECT COUNT(*) FROM orders WHERE edit_version=0'), '96')
}

function check(sql) {
  orderVersions(sql)
  assert.equal(sql(counts), baseline)
  const schema = db => {
    assert.equal(db(column), 'int\t1\tNO\t0')
    assert.equal(db('SELECT GROUP_CONCAT(session_version ORDER BY id) FROM users'), '0,0,0,0')
    assert.equal(db(`SELECT COLUMN_TYPE FROM information_schema.columns WHERE table_schema=DATABASE()
      AND column_name='password' AND table_name IN ('admins','users') ORDER BY table_name`), 'varchar(64)\nvarchar(255)')
  }
  schema(sql)
  assert.equal(sql('SELECT GROUP_CONCAT(status ORDER BY id) FROM users'), '1,1,0,2')
  assert.equal(sql('SHOW TABLES').split('\n').length, 5)
  console.log('DB1 FK/table counts', baseline, 'status 1/1/0/2, password 64/255, session_version unsigned 0 ×4')
  const errors = sql(`SELECT
    (SELECT COUNT(*) FROM customers c LEFT JOIN users u ON u.id=c.user_id WHERE u.id IS NULL),
    (SELECT COUNT(*) FROM orders o LEFT JOIN customers c ON c.id=o.customer_id AND c.user_id=o.user_id WHERE c.id IS NULL),
    (SELECT COUNT(*) FROM customer_activities a LEFT JOIN customers c ON c.id=a.customer_id AND c.user_id=a.user_id WHERE c.id IS NULL),
    (SELECT COUNT(*) FROM customers WHERE COALESCE(email,phone,facebook_url) IS NULL OR phone NOT LIKE '0%'),
    (SELECT COUNT(*) FROM orders WHERE total_amount<>quantity*unit_price OR paid_amount<>FLOOR(paid_amount)),
    (SELECT COUNT(*) FROM (SELECT user_id FROM customers GROUP BY user_id HAVING COUNT(DISTINCT code)<>COUNT(*)
       OR COUNT(DISTINCT phone)<>COUNT(phone) OR COUNT(DISTINCT email)<>COUNT(email)) dup)`)
  assert.equal(errors, '0\t0\t0\t0\t0\t0')
  console.log('DB2 orphan/owner/contact/amount/duplicates', errors)
  for (const owner of [1, 2]) {
    const stats = sql(`SELECT (SELECT COUNT(*) FROM customers WHERE user_id=${owner}),
      (SELECT COUNT(*) FROM customer_activities WHERE user_id=${owner}),COUNT(*),
      SUM(payment_status=1),SUM(payment_status=2),SUM(payment_status=3),SUM(payment_status=4),
      SUM(payment_status<>4),SUM(IF(payment_status=4,0,total_amount)),SUM(paid_amount),
      SUM(IF(payment_status=4,0,total_amount-paid_amount)) FROM orders WHERE user_id=${owner}`)
    assert.equal(stats, '24\t24\t48\t12\t12\t12\t12\t36\t9360000\t3960000\t5400000')
    const id = owner === 1 ? 1 : 25
    const seed = reconcile(sql, owner, id, { customer: 'KH00001' })
    assert.deepEqual(seed.amounts, [4, 3, 780000, 330000, 450000])
    assert.equal(seed.care.length, 2)
    assert.deepEqual(seed.kh.slice(-4).map(Number), seed.amounts.slice(1))
    console.log('DB3 U' + owner, stats, 'KH00001', id, 'CS 2', seed.amounts.join('/'), 'IDs', seed.ids.join(','))
  }

  // Compare every original field in memory. Never print account data or the SQL dump.
  const old = q => sql('USE old40;\n' + q)
  sql('CREATE DATABASE old40 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
  assert.equal(old('SHOW TABLES'), '')
  for (const file of ['01_admins_users', '02_customers', '03_orders_activities']) {
    old(execFileSync('git', ['show', 'dd2751b8e6e882dd7fe6a831cd4bbeed9159726b:database/' + file + '.sql'],
      { encoding: 'utf8', windowsHide: true }))
  }
  assert.equal(old(column), '')
  assert.equal(old(counts), baseline)
  const select = tables.map(t => `SELECT ${old('SHOW COLUMNS FROM ' + t).split('\n')
    .map(line => line.split('\t')[0]).join(',')} FROM ${t} ORDER BY id;`).join('\n')
  const before = old(select)
  old('SOURCE database/migrations/031_session_version.sql\n')
  schema(old)
  assert.equal(old("SHOW COLUMNS FROM orders LIKE 'edit_version'"), '')
  old('SOURCE database/migrations/040_order_edit_version.sql\n')
  orderVersions(old)
  schema(old)
  assert.equal(old('SHOW COLUMNS FROM orders'), sql('SHOW COLUMNS FROM orders'))
  assert.equal(old(counts), baseline)
  assert.ok(old(select) === before, 'Changed original columns')
  console.log('DB4 old40 dd2751b → 031 + 040 ×1, edit_version 0 ×96, absent → unsigned NOT NULL DEFAULT 0 ×4, original fields and orders schema equal', baseline)
}

function reconcile(sql, owner, id, { customer = '', product = '', states = '', day = '', p = 1, size = 10 } = {}) {
  // Inputs are constants of this test, never API or user-supplied values.
  const result = sql(`SET @owner=${owner},@cid=${id},@customer='${customer}',@product='${product}',
    @states='${states}',@since='${day}',@until='${day}',@p=${p},@size=${size};
SOURCE docs/testing/issue-40-uyen/reconcile.sql
`).split('\n').map(row => row.split('\t'))
  const rows = kind => result.filter(r => r[0] === kind)
  const ids = kind => rows(kind).map(r => Number(r.at(-1)))
  return { kh: rows('KH')[0], care: rows('CS'), amounts: rows('No11')[0].slice(1, 6).map(Number),
    ids: ids('ID'), page: ids('Page') }
}
module.exports = { prepare, check, counts, baseline, reconcile }
