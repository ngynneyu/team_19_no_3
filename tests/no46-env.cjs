// Windows CLI, from repo root. Like no35, only a private MariaDB datadir may be written.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const net = require('node:net')
const { once } = require('node:events')
const { spawn, execFileSync } = require('node:child_process')
const { setTimeout: wait } = require('node:timers/promises')
const { randomBytes, createHash } = require('node:crypto')
const { chromium } = require('playwright')

const host = '127.0.0.1'
const web = `http://${host}:5173/`
const api = `http://${host}:8000/app/controller`
const bin = process.env.MARIADB_BIN || 'D:/xampp/mysql/bin'
const cli = ['--no-defaults', '-h' + host, '-P33346', '-uroot', '-BN', '--raw', '--default-character-set=utf8mb4']
const run = (exe, args, input) => execFileSync(exe, args, { input, windowsHide: true, encoding: 'utf8' })
  .trimEnd().replaceAll('\r\n', '\n')
const mysql = (name, query) => run(path.join(bin, 'mysql.exe'), [...cli, name], query)
const sql = query => mysql('test46', query)

async function ready(probe) {
  for (let i = 0; ; i++) {
    try { return await probe() } catch (e) {
      if (e instanceof assert.AssertionError || i >= 40) throw e
      await wait(125)
    }
  }
}

// Local sink for the application's ordinary registration and No2 mail flows.
// Nothing leaves loopback, and messages are never logged or written to disk.
function createInbox(messages) {
  return net.createServer(socket => {
    socket.setEncoding('utf8')
    socket.write('220 localhost\r\n')
    let buffer = ''
    let message = null
    socket.on('error', () => socket.destroy())
    socket.on('data', chunk => {
      buffer += chunk
      while (buffer.includes('\r\n')) {
        const line = buffer.slice(0, buffer.indexOf('\r\n'))
        buffer = buffer.slice(line.length + 2)
        if (message !== null) {
          if (line !== '.') {
            message.push(line)
            continue
          }
          const plain = message.join('\n').split('base64\n\n')[1]?.split('\n\n')[0]
          if (!plain || !/^[A-Za-z0-9+/\n]+={0,2}$/.test(plain.trim())) {
            return socket.end('554 Expected a base64 message\r\n')
          }
          messages.push(Buffer.from(plain, 'base64').toString('utf8'))
          message = null
        } else if (line === 'QUIT') {
          return socket.end('221 Bye\r\n')
        } else if (line === 'DATA') {
          message = []
          socket.write('354 Ready\r\n')
          continue
        }
        socket.write('250 OK\r\n')
      }
    })
  })
}

module.exports = async function isolated(test) {
  for (const port of [5173, 8000, 8001, 33346]) {
    const probe = net.createServer().listen(port, host)
    await once(probe, 'listening')
    await new Promise(resolve => probe.close(resolve))
  }
  const root = fs.realpathSync(os.tmpdir())
  const tmp = fs.mkdtempSync(path.join(root, 'no46-'))
  const dbDir = path.join(tmp, 'db')
  const tag = path.basename(tmp)
  const owner = path.join(tmp, 'test-owner')
  fs.writeFileSync(owner, tag, { flag: 'wx' })
  const workers = []
  const messages = []
  const sink = createInbox(messages)
  const dbMarker = randomBytes(16).toString('hex')
  let browser
  function start(exe, args, env = process.env) {
    const child = spawn(exe, args, { stdio: 'ignore', windowsHide: true, env })
    child.on('error', e => console.error(e.message))
    workers.push(child)
  }
  const marker = 'SELECT @@datadir, DATABASE(), @@foreign_key_checks, @@time_zone'
  const marked = marker + ', (SELECT marker FROM crm_test_marker WHERE id=1)'
  function match(row, name) {
    assert.equal(fs.realpathSync(row[0]), dbDir, 'Sai dấu datadir')
    assert.deepEqual(row.slice(1, 4).map(String), [name, '1', '+07:00'])
    if (name === 'test46') assert.ok(row[4] === dbMarker, 'Wrong DB marker')
  }
  async function verify(name = 'test46', port = 8000) {
    match(mysql(name, name === 'test46' ? marked : marker).split('\t'), name)
    const response = await fetch(`http://${host}:${port}/${tag}.php`, { signal: AbortSignal.timeout(2000) })
    assert.equal(response.status, 200)
    match(await response.json(), name)
    for (const child of workers) assert.ok(child.pid && child.exitCode === null && !child.signalCode)
  }
  try {
    run(path.join(bin, 'mysql_install_db.exe'), ['--datadir=' + dbDir])
    start(path.join(bin, 'mysqld.exe'), ['--no-defaults', '--datadir=' + dbDir, '--port=33346',
      '--bind-address=' + host, '--default-time-zone=+07:00'])
    await ready(() => match(mysql('information_schema', marker).split('\t'), 'information_schema'))
    const copy = path.join(tmp, 'api')
    assert.equal(copy, path.join(tmp, 'api'), 'API test copy path changed unexpectedly')
    const sessions = path.join(tmp, 'sessions')
    fs.mkdirSync(sessions)
    function sessionExists(id) {
      return typeof id === 'string' && /^[a-zA-Z0-9,-]+$/.test(id) && fs.existsSync(path.join(sessions, 'sess_' + id))
    }
    const avatars = path.join(copy, 'web/avatar')
    fs.mkdirSync(avatars, { recursive: true })
    for (const dir of ['app', 'user']) fs.cpSync('final-api/' + dir, path.join(copy, dir), { recursive: true })
    const copiedModel = fs.readFileSync(path.join(copy, 'app/model/profile.php'), 'utf8')
    const copiedProfileController = fs.readFileSync(path.join(copy, 'app/controller/profile.php'), 'utf8')
    assert.match(copiedModel, /public function commit\(\): void/)
    assert.match(copiedProfileController, /function require_locked_profile[\s\S]*?reason'\s*=>\s*'session_required'/)
    const config = path.join(copy, 'app/common/db.php')
    const source = fs.readFileSync(config, 'utf8')
    assert.ok(source.includes("'name' => 'final_course'") && source.includes("'port' => 3306"))
    function configure(name) {
      fs.writeFileSync(config, source.replace('3306', '33346').replace('final_course', name))
      const query = name === 'test46' ? marked : marker
      fs.writeFileSync(path.join(copy, tag + '.php'), `<?php require __DIR__.'/app/common/db.php';
        echo json_encode(db()->query('${query}')->fetch(PDO::FETCH_NUM));`)
    }
    configure('information_schema')
    await once(sink.listen(0, host), 'listening')
    // A malformed local message must not throw from a socket callback and bypass teardown.
    const probe = net.createConnection(sink.address().port, host)
    try {
      probe.setTimeout(3000, () => probe.destroy(new Error('Mailbox timeout')))
      probe.write('DATA\r\ninvalid\r\n.\r\n')
      let reply = ''
      for await (const chunk of probe) reply += chunk
      assert.match(reply, /554 Expected/)
      assert.equal(messages.length, 0)
    } finally {
      probe.destroy()
    }
    start('php', ['-d', 'session.save_handler=files', '-d', `sys_temp_dir="${tmp.replaceAll('\\', '/')}"`,
      '-d', `session.save_path="${sessions.replaceAll('\\', '/')}"`, '-d', 'opcache.enable=0',
      '-d', 'upload_max_filesize=4M', '-d', 'post_max_size=8M', '-S', host + ':8000', '-t', copy], {
      ...process.env, APP_ENV_FILE: path.join(tmp, 'no-config'), MAIL_TRANSPORT: 'smtp',
      SMTP_HOST: host, SMTP_PORT: String(sink.address().port), SMTP_ENCRYPTION: 'none',
      SMTP_USER: '', SMTP_PASS: '', MAIL_FROM_ADDRESS: 'no46@example.test',
      APP_API_BASE_URL: 'http://' + host + ':8000', APP_FRONTEND_URL: web,
    })
    start('php', ['-d', 'session.save_handler=files', '-d', `sys_temp_dir="${tmp.replaceAll('\\', '/')}"`,
      '-d', `session.save_path="${sessions.replaceAll('\\', '/')}"`, '-d', 'opcache.enable=0',
      '-d', 'upload_max_filesize=4M', '-d', 'post_max_size=8M', '-S', host + ':8001', '-t', copy], {
      ...process.env, APP_ENV_FILE: path.join(tmp, 'no-config'), MAIL_TRANSPORT: 'smtp',
      SMTP_HOST: host, SMTP_PORT: String(sink.address().port), SMTP_ENCRYPTION: 'none',
      SMTP_USER: '', SMTP_PASS: '', MAIL_FROM_ADDRESS: 'no46@example.test',
      APP_API_BASE_URL: 'http://' + host + ':8001', APP_FRONTEND_URL: web,
    })
    const api2 = `http://${host}:8001/app/controller`
    await ready(async () => {
      await verify('information_schema', 8000)
      await verify('information_schema', 8001)
    })
    mysql('information_schema', 'CREATE DATABASE test46 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
    sql(`CREATE TABLE crm_test_marker (id INT PRIMARY KEY, marker VARCHAR(64));
         INSERT INTO crm_test_marker VALUES (1, '${dbMarker}')`)
    await assert.rejects(verify(), assert.AssertionError)
    configure('test46')
    await verify('test46', 8000)
    await verify('test46', 8001)
    for (const file of ['01_admins_users', '02_customers', '03_orders_activities']) {
      sql(fs.readFileSync('database/' + file + '.sql', 'utf8'))
    }
    console.log('CLI and PHP verified, rejected mismatched DB, FK enabled', sql('SELECT VERSION()'))
    // Simulate folders inherited from a previous run. The CLI test must not
    // process even a pending file in these folders.
    const inherited = path.join(tmp, 'other-avatars')
    const incoming = path.join(tmp, 'other-temp')
    const queue = path.join(incoming, 'cleanup-' + createHash('sha256').update(inherited).digest('hex'))
    fs.mkdirSync(inherited)
    fs.mkdirSync(queue, { recursive: true })
    const external = path.join(inherited, 'unrelated.png')
    const pending = path.join(queue, 'unrelated.png.pending')
    fs.writeFileSync(external, 'other run')
    fs.writeFileSync(pending, '')
    const cliRoot = path.join(tmp, 'cli-only')
    fs.mkdirSync(cliRoot)
    execFileSync('php', ['-d', `sys_temp_dir="${cliRoot.replaceAll('\\', '/')}"`, 'final-api/tests/profile_test.php'], {
      windowsHide: true, stdio: 'inherit',
      env: { ...process.env, CRM_RUN_DB_TESTS: '1', CRM_TEST_DB_NAME: 'test46', CRM_TEST_DB_HOST: host,
        CRM_TEST_DB_PORT: '33346', CRM_TEST_DB_USER: 'root', CRM_TEST_DB_PASS: '',
        CRM_AVATAR_STORAGE_DIR: inherited, CRM_AVATAR_TEMP_DIR: incoming,
        CRM_TEST_DB_DATADIR: dbDir, CRM_TEST_DB_MARKER: dbMarker },
    })
    assert.ok(fs.existsSync(pending) && fs.readFileSync(external, 'utf8') === 'other run')
    assert.deepEqual(fs.readdirSync(cliRoot), [])
    console.log('OK CLI keeps inherited avatars and markers, removes own fixtures')
    const env = { ...process.env, VITE_API_BASE_URL: api + '/' }
    const vue = path.join(tmp, 'vue')
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', vue],
      { cwd: 'final-frontend', env, windowsHide: true, stdio: 'inherit' })
    fs.writeFileSync(path.join(vue, 'test-id.txt'), tag)
    start('php', ['-S', host + ':5173', '-t', vue])
    await ready(async () => assert.equal(await (await fetch(web + 'test-id.txt')).text(), tag))
    await verify()
    console.log(web, api)
    browser = await chromium.launch({ headless: false, executablePath: process.env.PW_EXECUTABLE_PATH })
    console.log('Chromium', browser.version())
    // The private web server's temp root is scoped to this run. After a real
    // queued retry, simulate its empty queue directory becoming unavailable.
    async function withUnavailableQueue(action) {
      const parent = path.join(tmp, 'team19_crm_avatar_tmp')
      const dirs = fs.readdirSync(parent).filter(name => /^cleanup-[a-f0-9]{64}$/.test(name))
      assert.equal(dirs.length, 1)
      const queue = path.join(parent, dirs[0])
      assert.equal(fs.realpathSync(queue), queue)
      assert.equal(path.dirname(path.dirname(queue)), tmp)
      fs.rmdirSync(queue) // empty only
      fs.writeFileSync(queue, '', { flag: 'wx' })
      try {
        await action()
      } finally {
        fs.unlinkSync(queue)
      }
    }
    // Only the copied PHP endpoint uses this double. A real COMMIT can finish
    // before the client sees an exception, or the request can fail before it.
    async function withCommitFault(committed, action) {
      const controller = path.join(copy, 'app/controller/profile.php')
      const original = fs.readFileSync(controller, 'utf8')
      const model = 'new ProfileModel($db)'
      assert.equal(original.split(model).length, 2)
      const fault = `new class($db) extends ProfileModel {
        public function commit(): void {
          ${committed ? 'parent::commit();' : ''}
          throw new PDOException('no46-commit-unknown');
        }
      }`
      try {
        fs.writeFileSync(controller, original.replace(model, () => fault))
        return await action()
      } finally {
        fs.writeFileSync(controller, original)
      }
    }
    async function withPasswordCommitFault(committed, action) {
      const controller = path.join(copy, 'app/controller/profile-password.php')
      const original = fs.readFileSync(controller, 'utf8')
      const model = 'new ProfileModel($db)'
      assert.equal(original.split(model).length, 2)
      const fault = `new class($db) extends ProfileModel {
        public function commit(): void {
          ${committed ? 'parent::commit();' : ''}
          throw new PDOException('no46-password-commit-unknown');
        }
      }`
      try {
        fs.writeFileSync(controller, original.replace(model, () => fault))
        return await action()
      } finally {
        fs.writeFileSync(controller, original)
      }
    }
    function pendingAvatars() {
      const parent = path.join(tmp, 'team19_crm_avatar_tmp')
      if (!fs.existsSync(parent)) return []
      return fs.readdirSync(parent).filter(dir => /^cleanup-[a-f0-9]{64}$/.test(dir))
        .flatMap(dir => fs.readdirSync(path.join(parent, dir))).sort()
    }
    await test({ browser, web, api, sql, messages, avatars, sessionExists, withUnavailableQueue,
      withCommitFault, withPasswordCommitFault, api2, tmp, verify, pendingAvatars })
    await verify()
  } finally {
    sink.close()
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
    assert.match(tag, /^no46-[a-zA-Z0-9]+$/)
    assert.equal(fs.readFileSync(owner, 'utf8'), tag)
    fs.rmSync(tmp, { recursive: true, maxRetries: 5, retryDelay: 200 })
    assert.ok(!fs.existsSync(tmp))
    console.log('Removed private DB, temporary build, API and sessions')
  }
}
