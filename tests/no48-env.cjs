// Windows CLI, from repo root. Like no35, only a private MariaDB datadir may be written.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const net = require('node:net')
const { once } = require('node:events')
const { spawn, execFileSync } = require('node:child_process')
const { setTimeout: wait } = require('node:timers/promises')
const { chromium } = require('playwright')

const host = '127.0.0.1'
const web = `http://${host}:5173/`
const api = `http://${host}:8000/app/controller`
const bin = process.env.MARIADB_BIN || 'D:/xampp/mysql/bin'
const cli = ['--no-defaults', '-h' + host, '-P33348', '-uroot', '-BN', '--raw', '--default-character-set=utf8mb4']
const run = (exe, args, input) => execFileSync(exe, args, { input, windowsHide: true, encoding: 'utf8' })
  .trimEnd().replaceAll('\r\n', '\n')
const mysql = (name, query) => run(path.join(bin, 'mysql.exe'), [...cli, name], query)
const sql = query => mysql('test48', query)

async function ready(probe) {
  for (let i = 0; ; i++) {
    try { return await probe() } catch (e) {
      if (e instanceof assert.AssertionError || i >= 40) throw e
      await wait(125)
    }
  }
}

module.exports = async function isolated(test) {
  for (const port of [5173, 8000, 33348]) {
    const probe = net.createServer().listen(port, host)
    await once(probe, 'listening')
    await new Promise(resolve => probe.close(resolve))
  }
  const root = fs.realpathSync(os.tmpdir())
  const tmp = fs.mkdtempSync(path.join(root, 'no48-'))
  const dbDir = path.join(tmp, 'db')
  const tag = path.basename(tmp)
  const owner = path.join(tmp, 'test-owner')
  fs.writeFileSync(owner, tag, { flag: 'wx' })
  const workers = []
  let browser
  function start(exe, ...args) {
    const child = spawn(exe, args, { stdio: 'ignore', windowsHide: true })
    child.on('error', e => console.error(e.message))
    workers.push(child)
  }
  const marker = 'SELECT @@datadir, DATABASE(), @@foreign_key_checks, @@time_zone'
  function match(row, name) {
    assert.equal(fs.realpathSync(row[0]), dbDir, 'Sai dấu datadir')
    assert.deepEqual(row.slice(1).map(String), [name, '1', '+07:00'])
  }
  async function verify(name = 'test48') {
    match(mysql(name, marker).split('\t'), name)
    const response = await fetch(`http://${host}:8000/${tag}.php`, { signal: AbortSignal.timeout(2000) })
    assert.equal(response.status, 200)
    match(await response.json(), name)
    for (const child of workers) assert.ok(child.pid && child.exitCode === null && !child.signalCode)
  }
  try {
    run(path.join(bin, 'mysql_install_db.exe'), ['--datadir=' + dbDir])
    start(path.join(bin, 'mysqld.exe'), '--no-defaults', '--datadir=' + dbDir, '--port=33348',
      '--bind-address=' + host, '--default-time-zone=+07:00')
    await ready(() => match(mysql('information_schema', marker).split('\t'), 'information_schema'))
    const copy = path.join(tmp, 'api')
    fs.cpSync('final-api/app', path.join(copy, 'app'), { recursive: true })
    const config = path.join(copy, 'app/common/db.php')
    const source = fs.readFileSync(config, 'utf8')
    assert.ok(source.includes("'name' => 'final_course'") && source.includes("'port' => 3306"))
    const configure = name => fs.writeFileSync(config, source.replace('3306', '33348').replace('final_course', name))
    configure('information_schema')
    fs.writeFileSync(path.join(copy, tag + '.php'), `<?php require __DIR__.'/app/common/db.php';
      echo json_encode(db()->query('${marker}')->fetch(PDO::FETCH_NUM));`)
    // The cli-server SAPI must not reuse the previous schema after a config change.
    start('php', '-d', `session.save_path="${tmp.replaceAll('\\', '/')}"`, '-d', 'opcache.enable=0',
      '-S', host + ':8000', '-t', copy)
    await ready(() => verify('information_schema'))
    mysql('information_schema', 'CREATE DATABASE test48 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
    // Negative control: PHP still targets information_schema. No seed until both match.
    await assert.rejects(verify(), assert.AssertionError)
    configure('test48')
    await verify()
    assert.equal(sql('SHOW TABLES'), '')
    assert.equal(sql('SELECT @@character_set_database'), 'utf8mb4')
    const today = sql('SELECT CURRENT_DATE')
    console.log('Verified CLI/PHP, rejected wrong marker, empty test48:', sql('SELECT VERSION(),NOW(),@@time_zone,@@foreign_key_checks,@@character_set_database'))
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
    const counts = ['admins', 'users', 'customers', 'orders', 'customer_activities']
      .map(table => Number(sql('SELECT COUNT(*) FROM ' + table)))
    assert.deepEqual(counts, [1, 4, 48, 96, 48])
    console.log('Seed', counts)
    const env = { ...process.env, VITE_API_BASE_URL: api + '/' }
    if (process.argv.includes('--t2')) {
      await verify()
      execFileSync('pwsh', ['-NoProfile', '-Command', 'npm --prefix tests run test:t2; exit $LASTEXITCODE'],
        { stdio: 'inherit', env, windowsHide: true })
    }
    const vue = path.join(tmp, 'vue')
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', vue],
      { cwd: 'final-frontend', env, windowsHide: true, stdio: 'inherit' })
    fs.writeFileSync(path.join(vue, 'test-id.txt'), tag)
    start('php', '-S', host + ':5173', '-t', vue)
    await ready(async () => assert.equal(await (await fetch(web + 'test-id.txt')).text(), tag))
    await verify()
    console.log(web, api)
    if (process.argv.includes('--demo')) {
      console.log('Demo riêng #48, nhấn Enter để dọn')
      await new Promise(resolve => {
        function stop() {
          process.stdin.off('data', stop)
          process.off('SIGINT', stop)
          process.stdin.pause()
          resolve()
        }
        process.once('SIGINT', stop)
        process.stdin.once('data', stop)
      })
      return
    }
    browser = await chromium.launch({ headless: false, executablePath: process.env.PW_EXECUTABLE_PATH })
    console.log('Chromium', browser.version())
    async function unavailableDatabase(request) {
      // A guest can fail authentication before the first SQL query. Use a live user session.
      configure('missing_test48')
      try {
        assert.equal(mysql('information_schema', "SELECT COUNT(*) FROM schemata WHERE schema_name='missing_test48'"), '0')
        const response = await request.get(api + '/reminders.php')
        assert.equal(response.status(), 500)
        assert.match(response.headers()['cache-control'], /no-store/)
        return await response.json()
      } finally {
        configure('test48')
        await verify()
      }
    }
    await test({ browser, web, api, sql, today, tag, verify, unavailableDatabase })
    assert.equal(sql('SELECT CURRENT_DATE'), today, 'Ngày đã đổi, cần chạy lại với cùng mốc')
  } finally {
    await browser?.close().catch(() => {})
    for (const child of workers.reverse()) {
      if (child.pid && child.exitCode === null && !child.signalCode) {
        const ended = once(child, 'exit')
        child.kill()
        await ended
      }
    }
    assert.equal(fs.realpathSync(tmp), tmp)
    assert.equal(path.dirname(tmp), root)
    assert.match(tag, /^no48-[a-zA-Z0-9]+$/)
    assert.equal(fs.readFileSync(owner, 'utf8'), tag)
    fs.rmSync(tmp, { recursive: true, maxRetries: 5, retryDelay: 200 })
    assert.ok(!fs.existsSync(tmp))
    console.log('Removed private DB, temporary build, API and sessions')
  }
}
