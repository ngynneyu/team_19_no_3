// Windows CLI. Mẫu cô lập từ nháp #48, hai PHP server dùng chung instance riêng.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const net = require('node:net')
const { once } = require('node:events')
const { spawn, execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { setTimeout: wait } = require('node:timers/promises')
const { chromium } = require('playwright')

const host = '127.0.0.1'
const web = 'http://127.0.0.1:5173/'
const api = 'http://127.0.0.1:8000/app/controller/'
const bin = process.env.MARIADB_BIN || 'D:/xampp/mysql/bin'
const run = (exe, args, input) => execFileSync(exe, args, {
  encoding: 'utf8', windowsHide: true, input, stdio: 'pipe',
}).trimEnd().replaceAll('\r\n', '\n')
const mysql = (db, query) => run(path.join(bin, 'mysql.exe'), [
  '--no-defaults', '--protocol=TCP', '-h' + host, '-P33344', '-uroot', '-BN', '--raw',
  '--default-character-set=utf8mb4', db,
], query)
const sql = query => mysql('test44', query)
const marker = 'SELECT @@datadir,DATABASE(),@@foreign_key_checks,@@time_zone,@@port'

async function ready(probe) {
  for (let n = 0; ; n++) {
    try { return await probe() } catch (e) {
      if (e instanceof assert.AssertionError || n >= 60) throw e
      await wait(125)
    }
  }
}

// Only copy the reviewed application files. Never run npm, git checkout or tests in a sibling.
function sources(tmp) {
  const front = 'final-frontend'
  const back = 'final-api/app'
  for (const file of [back, ...['src', 'index.html', 'orders.html', 'package.json', 'vite.config.js',
    'node_modules'].map(f => front + '/' + f)]) {
    fs.cpSync(file, path.join(tmp, file), { recursive: true })
  }
}

module.exports = async function isolated(draft, test) {
  assert.ok(['', '47', '48'].includes(draft))
  assert.equal(fs.realpathSync('.'), path.dirname(__dirname))
  for (const port of [5173, 8000, 8044, 33344]) {
    const probe = net.createServer().listen(port, host)
    await once(probe, 'listening')
    await new Promise(resolve => probe.close(resolve))
  }
  const root = fs.realpathSync(os.tmpdir())
  assert.ok(!root.toLowerCase().includes('\\htdocs'))
  const tmp = fs.mkdtempSync(path.join(root, 'no44-'))
  const tag = path.basename(tmp)
  const dbDir = path.join(tmp, 'db')
  const owner = path.join(tmp, 'test-owner')
  fs.writeFileSync(owner, tag, { flag: 'wx' })
  const workers = []
  let browser
  function start(exe, ...args) {
    const child = spawn(exe, args, { stdio: 'ignore', windowsHide: true })
    child.on('error', e => console.error(e.message))
    workers.push(child)
  }
  function match(row, name) {
    assert.equal(fs.realpathSync(row[0]), dbDir)
    assert.deepEqual(row.slice(1).map(String), [name, '1', '+07:00', '33344'], 'Sai dấu DB')
  }
  async function verify(name = 'test44') {
    match(mysql(name, marker).split('\t'), name)
    for (const port of [8000, 8044]) {
      const res = await fetch(`http://${host}:${port}/${tag}.php`, { signal: AbortSignal.timeout(2000) })
      assert.equal(res.status, 200)
      const { row, version, timezone } = await res.json()
      match(row, name)
      assert.match(version, /^8\.6\./)
      assert.equal(timezone, 'Asia/Ho_Chi_Minh')
      if (name === 'information_schema') console.log('PHP', port, version, timezone)
    }
    for (const child of workers) assert.ok(child.pid && child.exitCode === null && !child.signalCode)
  }
  try {
    assert.match(tag, /^no44-[a-zA-Z0-9]+$/)
    sources(tmp, draft)
    run(path.join(bin, 'mysql_install_db.exe'), ['--datadir=' + dbDir])
    start(path.join(bin, 'mysqld.exe'), '--no-defaults', '--datadir=' + dbDir, '--port=33344',
      '--bind-address=' + host, '--default-time-zone=+07:00')
    await ready(() => match(mysql('information_schema', marker).split('\t'), 'information_schema'))
    const copy = path.join(tmp, 'final-api')
    const config = path.join(copy, 'app/common/db.php')
    const source = fs.readFileSync(config, 'utf8')
    assert.ok(source.includes("'name' => 'final_course'") && source.includes("'port' => 3306"))
    const configure = name => fs.writeFileSync(config, source.replace('3306', '33344').replace('final_course', name))
    configure('information_schema')
    // The read-only probe exists only in the temporary tree, never under final-api in the repo.
    fs.writeFileSync(path.join(copy, tag + '.php'), `<?php
      require __DIR__.'/app/common/db.php'; require __DIR__.'/app/common/api.php'; api_init();
      echo json_encode(['row'=>db()->query('${marker}')->fetch(PDO::FETCH_NUM),
        'version'=>PHP_VERSION,'timezone'=>date_default_timezone_get()]);`)
    for (const port of [8000, 8044]) {
      start('php', '-d', `session.save_path="${tmp.replaceAll('\\', '/')}"`, '-d', 'opcache.enable=0',
        '-S', host + ':' + port, '-t', copy)
    }
    await ready(() => verify('information_schema'))
    mysql('information_schema', 'CREATE DATABASE test44 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
    await assert.rejects(verify(), /Sai dấu DB/) // PHP still reads information_schema
    configure('test44')
    await verify()
    assert.equal(sql('SHOW TABLES'), '')
    assert.equal(sql('SELECT @@character_set_database'), 'utf8mb4')
    const today = sql('SELECT CURRENT_DATE')
    console.log(tag, 'Sai dấu bị chặn, CLI và 2 PDO khớp', sql('SELECT VERSION(),NOW(),@@time_zone,@@foreign_key_checks'))
    for (const [file, expected] of [
      ['01_admins_users'], ['02_customers'], ['tests/02_customers.test', '3\t2\t1\t3\t0'],
      ['03_orders_activities'], ['tests/03_orders_activities.test', 'PASS\t6\t1\t5\t1\t15'],
      ['tests/04_integration.test', 'PASS\t12\t5\t14\t8'],
    ]) {
      assert.equal(sql('SELECT CURRENT_DATE'), today)
      const rows = sql(fs.readFileSync('database/' + file + '.sql', 'utf8'))
      if (expected) assert.ok(rows.split('\n').includes(expected), file)
      console.log('SQL OK', file, expected || '')
    }
    const tables = ['admins', 'users', 'customers', 'orders', 'customer_activities']
    const counts = () => tables.map(t => Number(sql('SELECT COUNT(*) FROM ' + t)))
    const snapshot = () => sql(tables.map(t => 'SELECT * FROM ' + t + ' ORDER BY id;').join('\n'))
    assert.deepEqual(counts(), [1, 4, 48, 96, 48])
    const initial = snapshot()
    const restore = sql(`SELECT CONCAT('UPDATE users SET last_login=',QUOTE(last_login),', updated=',QUOTE(updated),
      ' WHERE id=',id,';') FROM users WHERE id IN (1,2)`)
    const env = { ...process.env, VITE_API_BASE_URL: api }
    try {
      if (process.argv.includes('--t2')) {
        assert.ok(!draft)
        await verify()
        execFileSync('powershell', ['-NoProfile', '-Command',
          'npm --prefix tests run test:t2 -- --output=$env:NO44_RESULTS; exit $LASTEXITCODE'],
        { stdio: 'inherit', env: { ...env, NO44_RESULTS: path.join(tmp, 't2') }, windowsHide: true })
        console.log('test:t2 exit 0')
      }
      const vue = path.join(tmp, 'final-frontend')
      execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'],
        { cwd: vue, env, windowsHide: true, stdio: 'pipe' })
      fs.writeFileSync(path.join(vue, 'dist/test-id.txt'), tag)
      start('php', '-S', host + ':5173', '-t', path.join(vue, 'dist'))
      await ready(async () => assert.equal(await (await fetch(web + 'test-id.txt')).text(), tag))
      await verify()
      browser = await chromium.launch({ headless: !process.argv.includes('--headed') })
      console.log('Chromium', browser.version(), web, api, 'seed', counts())
      await test({ browser, web, api, sql, today, tag, verify, draft })
      assert.equal(sql('SELECT CURRENT_DATE'), today, 'Ngày đã đổi, chạy lại với cùng mốc')
    } finally {
      await browser?.close()
      await verify()
      sql(restore)
      assert.deepEqual(counts(), [1, 4, 48, 96, 48])
      assert.ok(snapshot() === initial, 'Seed thay đổi sau dọn')
      console.log('Đã đối chiếu 5 bảng sau dọn', counts(), sql('SELECT NOW()'))
    }
  } finally {
    for (const child of workers.reverse()) {
      if (child.pid && child.exitCode === null && !child.signalCode) {
        const ended = once(child, 'exit')
        child.kill()
        await ended
      }
    }
    assert.equal(fs.realpathSync(tmp), tmp)
    assert.equal(path.dirname(tmp), root)
    assert.match(tag, /^no44-[a-zA-Z0-9]+$/)
    assert.equal(fs.readFileSync(owner, 'utf8'), tag)
    fs.rmSync(tmp, { recursive: true, maxRetries: 5, retryDelay: 200 })
    assert.ok(!fs.existsSync(tmp))
    console.log('Đã dọn instance, server, API, build, phiên và thư mục tạm')
  }
}
