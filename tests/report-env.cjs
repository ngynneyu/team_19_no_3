// Windows CLI. Run from the root of the worktree. No application DB credentials.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn, execFileSync } = require('node:child_process')
const { setTimeout: wait } = require('node:timers/promises')
const { once } = require('node:events')

const bin = process.env.MARIADB_BIN || 'D:/xampp/mysql/bin'
const host = '127.0.0.1'
const web = 'http://' + host + ':5173/'
const api = 'http://' + host + ':8000/app/controller/'

function run(file, args, input) {
  return execFileSync(file, args, { input, encoding: 'utf8', windowsHide: true })
    .trimEnd().replaceAll('\r\n', '\n')
}

module.exports = async function isolated(test) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'no47-'))
  const data = path.join(tmp, 'data')
  const workers = []
  function start(exe, ...args) {
    const child = spawn(exe, args, { windowsHide: true, stdio: 'ignore' })
    workers.push(child)
    child.on('error', e => console.error(e.message))
    return child
  }
  async function ready(check) {
    for (let i = 0; ; i++) {
      try { return await check() } catch (error) {
        if (i >= 40 || error instanceof assert.AssertionError) throw error
        await wait(125)
      }
    }
  }

  const cli = ['--no-defaults', '-h' + host, '-P33447', '-uroot', '-BN', '--raw', '--default-character-set=utf8mb4']
  const mysql = (db, input) => run(path.join(bin, 'mysql.exe'), [...cli, db], input)
  const sql = query => mysql('test47', query)
  const root = path.join(tmp, 'api')
  const marker = 'SELECT @@datadir, DATABASE(), @@foreign_key_checks, @@time_zone'
  function check(row, name) {
    assert.equal(path.resolve(row[0]), data, 'Wrong instance')
    assert.deepEqual(row.slice(1).map(String), [name, '1', '+07:00'])
  }
  async function snapshot(from, to, write) {
    await verify()
    const script = path.resolve('tests/php/report_snapshot.php')
    const reader = spawn('php', ['-d', 'auto_prepend_file=app/common/db.php', script, data, from, to],
      { cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'], timeout: 10000 })
    const closed = once(reader, 'close')
    try {
      let result = ''
      let resumed = false
      for await (const chunk of reader.stdout.setEncoding('utf8')) {
        result += chunk
        if (!resumed && result.includes('\n')) {
          assert.equal(result.trim(), 'snapshot')
          write()
          resumed = true
          result = ''
          reader.stdin.end('resume\n')
        }
      }
      assert.equal((await closed)[0], 0)
      assert.ok(resumed)
      return JSON.parse(result)
    } finally {
      if (reader.exitCode === null && !reader.signalCode) reader.kill()
      await closed
    }
  }
  async function verify(name = 'test47') {
    check(mysql(name, marker).split('\t'), name)

    const res = await fetch('http://' + host + ':8000/marker.php', { signal: AbortSignal.timeout(2000) })
    assert.equal(res.status, 200)
    check(await res.json(), name)
    for (const child of workers) assert.equal(child.exitCode, null)
  }

  try {
    run(path.join(bin, 'mysql_install_db.exe'), ['--datadir=' + data])
    start(path.join(bin, 'mysqld.exe'), '--no-defaults', '--datadir=' + data, '--port=33447',
      '--bind-address=' + host, '--default-time-zone=+07:00')
    await ready(() => check(mysql('information_schema', marker).split('\t'), 'information_schema'))
    fs.cpSync('final-api/app', path.join(root, 'app'), { recursive: true })

    const file = path.join(root, 'app/common/db.php')
    const src = fs.readFileSync(file, 'utf8')
    assert.ok(src.includes("'name' => 'final_course'") && src.includes("'port' => 3306"))
    const configure = name => fs.writeFileSync(file, src.replace('3306', '33447').replace('final_course', name))
    configure('information_schema')
    fs.writeFileSync(path.join(root, 'marker.php'),
      "<?php require __DIR__.'/app/common/db.php'; echo json_encode(db()->query('" + marker + "')->fetch(PDO::FETCH_NUM));")
    start('php', '-d', 'session.save_path="' + tmp.replaceAll('\\', '/') + '"',
      '-d', 'opcache.enable=0', '-d', 'opcache.enable_cli=0', '-S', host + ':8000', '-t', root)
    await ready(() => verify('information_schema'))
    mysql('information_schema', 'CREATE DATABASE test47 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
    configure('test47')
    await verify()
    assert.equal(sql('SHOW TABLES'), '')
    configure('information_schema')
    try {
      await assert.rejects(verify(), assert.AssertionError)
      console.log('Wrong PHP database marker rejected before seed')
    } finally {
      configure('test47')
    }
    await verify()
    const month = () => sql("SELECT DATE_FORMAT(CURDATE(),'%Y-%m')")
    const initial = month()
    console.log('CLI and PHP match private datadir, empty test47',
      sql('SELECT VERSION(),NOW(),@@time_zone,@@foreign_key_checks,@@character_set_database'))
    for (const [file, expected] of [
      ['01_admins_users'], ['02_customers'], ['tests/02_customers.test', '3\t2\t1\t3\t0'],
      ['03_orders_activities'], ['tests/03_orders_activities.test', 'PASS\t6\t1\t5\t1\t15'],
      ['tests/04_integration.test', 'PASS\t12\t5\t14\t8'],
    ]) {
      assert.equal(month(), initial)
      const rows = sql(fs.readFileSync('database/' + file + '.sql', 'utf8'))
      if (expected) assert.ok(rows.split('\n').includes(expected), file)
      console.log('SQL OK', file, expected || '')
    }
    assert.equal(month(), initial)
    const counts = ['admins', 'users', 'customers', 'orders', 'customer_activities']
      .map(table => Number(sql('SELECT COUNT(*) FROM ' + table)))
    assert.deepEqual(counts, [1, 4, 48, 96, 48])
    console.log('Seed', counts)
    const env = { ...process.env, VITE_API_BASE_URL: api }
    if (process.argv.includes('--t2')) {
      execFileSync('pwsh', ['-NoProfile', '-Command', 'npm --prefix tests run test:t2; exit $LASTEXITCODE'],
        { stdio: 'inherit', windowsHide: true, env })
    }
    const vue = path.join(tmp, 'vue')
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', vue],
      { cwd: 'final-frontend', env, windowsHide: true })
    fs.writeFileSync(path.join(vue, 'test-id.txt'), path.basename(tmp))
    start('php', '-S', host + ':5173', '-t', vue)
    await ready(async () => assert.equal(await (await fetch(web + 'test-id.txt')).text(), path.basename(tmp)))
    await verify()
    if (process.argv.includes('--demo')) {
      console.log('Demo', web, api, 'Enter or Ctrl+C to remove the private instance')
      await new Promise(resolve => {
        function stop() {
          process.stdin.removeListener('data', stop)
          process.removeListener('SIGINT', stop)
          process.stdin.pause()
          resolve()
        }
        process.once('SIGINT', stop)
        process.stdin.once('data', stop)
      })
    } else {
      async function unavailable(request) {
        configure('test47_missing')
        try { await request() } finally { configure('test47') }
        await verify()
      }
      await test({ sql, verify, api, web, snapshot, unavailable })
    }
  } finally {
    for (const proc of workers.reverse()) {
      if (proc.pid && proc.exitCode === null && !proc.signalCode) {
        const ended = new Promise(resolve => proc.once('exit', resolve))
        proc.kill()
        await ended
      }
    }
    assert.equal(path.dirname(path.resolve(tmp)), path.resolve(os.tmpdir()))
    assert.match(path.basename(tmp), /^no47-[a-zA-Z0-9]+$/)
    fs.rmSync(tmp, { recursive: true, maxRetries: 5, retryDelay: 200 })
    console.log('Removed No14 instance, API copy, sessions and Vue build')
  }
}
