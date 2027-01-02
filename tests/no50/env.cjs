// Windows CLI, run from repo root. No connection strings or external DB targets.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const net = require('node:net')
const { createHash } = require('node:crypto')
const { spawn, spawnSync } = require('node:child_process')
const { once } = require('node:events')
const { setTimeout: wait } = require('node:timers/promises')

const host = '127.0.0.1'
const mysql84 = process.argv.includes('--mysql84')
const port = process.argv.includes('--ci-db') ? 13306 : mysql84 ? 33552 : process.argv.includes('--sql') ? 33551 : 33550
const apiBase = mysql84 ? 18570 : 18550
const webPort = apiBase + 10
const workerPort = apiBase + 5
const web = 'http://127.0.0.1:' + webPort
const bin = mysql84 ? process.env.MYSQL84_BIN : process.env.MARIADB_BIN || 'D:/xampp/mysql/bin'
assert.ok(bin && path.isAbsolute(bin),'Set MYSQL84_BIN or MARIADB_BIN to an absolute bin path')
const read = file => fs.readFileSync(file, 'utf8')
function run(exe, args, options = {}) {
  const r = spawnSync(exe, args, { windowsHide: true, encoding: 'utf8', ...options })
  if (r.error) throw r.error
  if (r.status !== 0) throw Error(exe + ' exit ' + r.status + ' ' + (r.stderr || r.stdout).slice(-600))
  return r.stdout.trimEnd().replaceAll('\r\n', '\n')
}
const npm = (cwd, cmd, env = process.env) => run('pwsh', ['-NoProfile', '-Command',
  'npm.cmd ' + cmd + '; exit $LASTEXITCODE'], { cwd, env })
const tables = ['admins', 'users', 'customers', 'orders', 'customer_activities']
const countSql = 'SELECT ' + tables.map(t => '(SELECT COUNT(*) FROM ' + t + ')').join(',')
const seedCounts = '1\t4\t48\t96\t48'
const sources = [
  ['01_admins_users'], ['02_customers'], ['tests/02_customers.test', '3 2 1 3 0'],
  ['03_orders_activities'], ['tests/03_orders_activities.test', 'PASS 6 1 5 1 15'],
  ['tests/04_integration.test', 'PASS 12 5 14 8'],
]
const marker = 'SELECT @@datadir,DATABASE(),@@foreign_key_checks,@@time_zone,CURRENT_DATE,@@port,VERSION()'

async function ready(probe) {
  for (let i = 0; ; i++) {
    try { return await probe() } catch (e) {
      if (i >= (mysql84 ? 120 : 60) || e instanceof assert.AssertionError) throw e
      await wait(125)
    }
  }
}

// Build the two published PRs from immutable Git objects, separately from local edits.
const reviews = {
  pr78: ['030955de7f634a4561abaac3c097cf9ea85eb0a0','docs/testing/issue-47-no14/reconcile.sql'],
  pr79: ['b8ed16285aba4d955a2ed1cbc038cb64b6f491f6','docs/testing/issue-48-home/reconcile.sql'],
}

function copyApp(tmp, key, source, apiPort) {
  const cwd = path.resolve(source)
  const git = (...args) => run('git', args, { cwd })
  const review = reviews[key]
  const head = review ? review[0] : git('rev-parse','HEAD')
  const api = 'http://' + host + ':' + apiPort + '/app/controller/'
  const dir = path.join(tmp, key)
  const cmd = review ? ['ls-tree','-r','--name-only',head] : ['ls-files','-co','--exclude-standard']
  const files = git(...cmd,'--','final-api/app','final-frontend')
    .split('\n').filter(f => /^(final-api\/app\/(common|model|controller)\/[\w-]+\.php|final-frontend\/(src\/.+|tests\/.+\.js|public\/.+|[\w.-]+\.(json|js|html)|\.npmrc))$/.test(f))
  const hash = createHash('sha256')
  fs.mkdirSync(dir)
  if (review) {
    const tar = path.join(tmp,key+'.tar')
    git('archive','--format=tar','--output='+tar,head,'--',...files,review[1])
    run('tar.exe',['-xf',tar,'-C',dir])
  }
  for (const file of files.sort()) {
    const dest = path.join(dir, file)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    const base = file.startsWith('final-api/app/common/') || file.endsWith('.npmrc')
    if (!review) {
      if (base) fs.writeFileSync(dest,git('show',head+':'+file)+'\n')
      else fs.copyFileSync(path.join(cwd,file),dest)
    }
    hash.update(file + '\0').update(fs.readFileSync(dest))
  }
  console.log('APP', key, head, files.length, 'sha256', hash.digest('hex'), api, web + '/' + key + '/')
  const root = path.join(dir, 'final-api')
  const frontend = path.join(dir, 'final-frontend')
  const config = path.join(root, 'app/common/db.php')
  const src = read(config)
  assert.ok(src.includes("'port' => 3306") && src.includes("'name' => 'final_course'"))
  fs.writeFileSync(config, src.replace("'port' => 3306", "'port' => " + port)
    .replace("'name' => 'final_course'", "'name' => file_get_contents(__DIR__.'/schema.txt')"))
  const configure = name => fs.writeFileSync(path.join(root, 'app/common/schema.txt'), name)
  const cors = path.join(root, 'app/common/api.php')
  fs.writeFileSync(cors, read(cors).replace('http://127.0.0.1:5173', web))
  const exists = f => fs.existsSync(path.join(root, 'app/controller/' + f + '.php'))
  return { key, dir, root, frontend, apiPort, api, reconciliation:review && path.join(dir,review[1]), web: web + '/' + key + '/', configure,
    report: exists('report'), home: exists('reminders'), full: read(path.join(root, 'app/controller/orders.php')).includes('order_date_from') }
}

function build(app, www, t2, checks) {
  const { frontend, key, api, dir } = app
  const env = { ...process.env, VITE_API_BASE_URL: api }
  const shared = path.dirname(dir)
  for (const file of ['.npmrc','package.json','package-lock.json']) {
    const dest = path.join(shared,file)
    if (key==='main') fs.copyFileSync(path.join(frontend,file),dest)
    assert.equal(read(path.join(frontend,file)),read(dest),file)
  }
  if (key==='main') npm(shared,'ci --prefer-offline --no-audit --no-fund')
  const tests = !checks ? '' : run(process.execPath, ['--test', '--test-forbid-only', 'tests/**/*.test.js'], { cwd: frontend })
  const n = label => Number(tests.match(new RegExp(label + ' (\\d+)\\b'))?.[1])
  if (checks) assert.ok(n('tests') > 0 && n('tests') === n('pass'))
  npm(frontend, 'run build', env)
  fs.renameSync(path.join(frontend, 'dist'), path.join(www, key))
  console.log('BUILD', key, 'Vue', JSON.parse(read(path.join(shared, 'node_modules/vue/package.json'))).version,
    'node', checks ? n('pass') + '/' + n('tests') : 'skipped', 'build OK')
  if (t2) {
    // Only change loopback ports in the two test files of this disposable copy.
    fs.mkdirSync(path.join(dir, 'tests/t2'), { recursive: true })
    for (const f of ['package.json', 'package-lock.json', 'playwright.config.js', 't2/t2.spec.js']) {
      const data = read('tests/' + f)
      fs.writeFileSync(path.join(dir, 'tests', f), f.endsWith('.js')
        ? data.replaceAll('5173', String(webPort)).replaceAll('127.0.0.1:8000', host + ':' + app.apiPort) : data)
    }
    npm(dir, 'ci --prefix tests --prefer-offline --no-audit --no-fund')
    const result = npm(dir, '--prefix tests run test:t2', env)
    console.log('T2', result.split('\n').at(-1))
    assert.match(result, /5 passed/)
  }
}

module.exports = async function isolated(options, test) {
  const roots = options.sql ? [] : [['main', '.']]
  if (options.drafts) {
    roots.push(['pr78','.'],['pr79','.'])
    for (const [n,pr] of [[47,'pr78'],[48,'pr79']]) {
      const cwd = path.resolve('../crm'+n)
      if (!fs.existsSync(path.join(cwd,'.git'))) continue
      const scope = ['--','final-api/app','final-frontend']
      if (run('git',['diff','--name-only',reviews[pr][0],...scope],{cwd}) ||
          run('git',['ls-files','--others','--exclude-standard',...scope],{cwd})) {
        roots.push(['local'+n,cwd])
      }
    }
  }
  for (const p of [port, ...(roots.length ? [webPort, workerPort, ...roots.map((_, i) => apiBase + i)] : [])]) {
    const server = net.createServer().listen(p, host)
    await once(server, 'listening')
    await new Promise(resolve => server.close(resolve))
  }
  console.log('DB loopback',host,port)
  const temp = fs.realpathSync(os.tmpdir())
  const tmp = fs.mkdtempSync(path.join(temp, 'crm50-'))
  const tag = path.basename(tmp)
  const stamp = path.join(tmp, 'owner')
  fs.writeFileSync(stamp, tag, { flag: 'wx' })
  const datadir = path.join(tmp, 'data')
  const sqlInput = path.join(tmp, 'mysql-stdin.sql')
  const sqlOutput = path.join(tmp, 'mysql-stdout.tsv')
  const children = []
  const apps = []
  const endpoints = []
  let browser, seeded = false, today, mysqlReady = false
  function start(exe, ...args) {
    const proc = spawn(exe, args, { windowsHide: true, stdio: 'ignore', cwd: tmp })
    proc.on('error', e => console.error(e.message))
    children.push(proc)
  }
  function sql(input, headers = false, name = 'crm50_app') {
    const args = ['--no-defaults', ...(mysql84 ? ['--no-login-paths'] : ['--abort-source-on-error']), '--protocol=tcp', '-h' + host, '-P' + port, '-uroot',
      '--default-character-set=utf8mb4', '-B', ...(headers ? [] : ['-N']), name]
    const maxBuffer = 8 * 1024 * 1024
    // Keep multi-statement input and evidence on files within the private runner directory.
    // Windows pipe calls can complete without returning all expected results.
    fs.writeFileSync(sqlInput, input + '\n')
    const source = fs.openSync(sqlInput, 'r')
    let r
    try {
      const output = fs.openSync(sqlOutput, 'w')
      try {
        r = spawnSync(path.join(bin, 'mysql.exe'), args, {
          encoding: 'utf8', maxBuffer, windowsHide: true,
          stdio: [source, output, 'pipe'],
        })
      } finally {
        fs.closeSync(output)
      }
    } finally {
      fs.closeSync(source)
    }
    if (r.error) throw r.error
    assert.ok(fs.statSync(sqlOutput).size <= maxBuffer, 'mysql stdout exceeds the evidence limit')
    const stdout = read(sqlOutput)
    const diagnostic = r.stderr + stdout
    if (r.status !== 0 || /\bERROR\b/.test(diagnostic)) {
      throw Error(diagnostic.match(/ERROR [^\r\n]+/)?.[0] || 'mysql failed ' + (r.signal || r.status))
    }
    return stdout.replaceAll('\r\n', '\n').replace(/\n$/, '')
  }
  function check(row, name) {
    assert.equal(row.length, 7, 'Incomplete private DB identity from SQL or PHP')
    assert.equal(fs.realpathSync(row[0]), datadir, 'datadir')
    assert.deepEqual(row.slice(1, 6).map(String), [name, '1', '+07:00', today, String(port)])
  }
  async function verify(name = 'crm50_app') {
    const cli = sql(marker, false, name).split('\t')
    check(cli, name)
    for (const url of endpoints) {
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(3000) })
      assert.equal(res.status, 200)
      const [version, row] = await res.json()
      assert.match(version, /^8\.6\./)
      check(row, name)
      assert.equal(row[6], cli[6])
    }
    for (const child of children) assert.ok(child.pid && child.exitCode === null && !child.signalCode)
  }
  const configure = name => apps.forEach(app => app.configure(name))
  try {
    console.log('CLI',run(path.join(bin,'mysql.exe'),['--no-defaults','--version']).replace(/^.*mysql\.exe /i,'mysql.exe '),process.version)
    const daemon = path.join(bin,'mysqld.exe')
    const base = ['--no-defaults','--datadir='+datadir]
    if (mysql84) {
      assert.match(run(daemon,['--no-defaults','--version']),/Ver 8\.4\./)
      base.push('--basedir='+path.dirname(bin),'--mysqlx=OFF','--skip-log-bin')
      run(daemon,[...base,'--initialize-insecure','--console'],{cwd:tmp})
    } else run(path.join(bin,'mysql_install_db.exe'),['--datadir='+datadir])
    if (mysql84) base.push('--no-monitor')
    start(daemon,...base, '--port=' + port,
      '--bind-address=' + host, '--default-time-zone=+07:00', '--character-set-server=utf8mb4',
      '--collation-server=utf8mb4_unicode_ci')
    today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
    await ready(() => verify('information_schema'))
    mysqlReady = mysql84
    if (options['ci-db']) {
      // Only the existing database job, on the same verified, empty private service.
      const ci = read('tests/ci/run.sh')
      const pass = ci.match(/MYSQL_PWD=([a-zA-Z0-9_]+) mysql /)?.[1]
      assert.ok(pass && ci.includes('-P 13306') && ci.includes('-u crm_ci'))
      sql(`CREATE DATABASE crm_ci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
        CREATE USER 'crm_ci'@'127.0.0.1' IDENTIFIED BY '${pass}';
        GRANT ALL ON crm_ci.* TO 'crm_ci'@'127.0.0.1';`,false,'information_schema')
      await verify('crm_ci')
      assert.equal(sql('SHOW TABLES',false,'crm_ci'),'')
      const env = {...process.env,Path:bin+';'+process.env.Path,MYSQL_TEST_LOGIN_FILE:path.join(tmp,'no-login')}
      const bash = path.join(process.env.ProgramFiles,'Git','bin','bash.exe')
      const result = run(bash,['--noprofile','--norc','tests/ci/run.sh','database'],{env})
      assert.doesNotMatch(result,/\bERROR\b/)
      assert.equal(sql(countSql,false,'crm_ci'),seedCounts)
      console.log('CI database crm_ci empty ->',result.split('\n').filter(x=>x.startsWith('Running ')).join(', '),'->',seedCounts)
    }
    function serve(root, p) {
      fs.writeFileSync(path.join(root, tag + '.php'), `<?php require __DIR__.'/app/common/db.php';
echo json_encode([PHP_VERSION,db()->query('${marker}')->fetch(PDO::FETCH_NUM)]);`)
      start('php', '-d', 'session.save_path="' + tmp.replaceAll('\\', '/') + '"', '-d', 'opcache.enable=0', '-d', 'opcache.enable_cli=0',
        '-d', 'date.timezone=Asia/Ho_Chi_Minh', '-S', host + ':' + p, '-t', root)
      endpoints.push('http://' + host + ':' + p + '/' + tag + '.php')
    }
    for (const [i, [key, source]] of roots.entries()) {
      const app = copyApp(tmp, key, source, apiBase + i)
      apps.push(app)
      app.configure('information_schema')
      serve(app.root, app.apiPort)
    }
    if (apps.length) {
      serve(apps[0].root, workerPort)
      await ready(() => verify('information_schema'))
      console.log('PHP servers', endpoints.length, (await (await fetch(endpoints[0])).json())[0])
    }
    for (const name of ['crm50_repeat', 'crm50_app']) {
      configure('information_schema')
      await verify('information_schema')
      sql('CREATE DATABASE ' + name + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', false, 'information_schema')
      const query = input => sql(input, false, name)
      assert.throws(() => check(query(marker).split('\t'), 'wrong50'), assert.AssertionError)
      if (apps.length) await assert.rejects(verify(name), assert.AssertionError)
      configure(name)
      await verify(name)
      assert.equal(query('SHOW TABLES'), '')
      console.log('EMPTY, wrong marker rejected', query(`SELECT DATABASE(),VERSION(),@@character_set_database,
        @@collation_database,@@time_zone,NOW(),CURRENT_DATE,@@foreign_key_checks,@@sql_mode`))
      for (const [file, expected] of sources) {
        await verify(name)
        const result = query('SOURCE database/' + file + '.sql')
        const found = expected && result.split('\n').find(row => row.replaceAll('\t', ' ') === expected)
        if (expected) assert.ok(found, file + ' expected ' + expected)
        console.log('SOURCE', file, found || 'OK')
      }
      await verify(name)
      assert.equal(query(countSql), seedCounts)
      console.log('SEED', name, query(countSql))
    }
    seeded = true
    const www = path.join(tmp, 'www')
    if (apps.length) {
      fs.mkdirSync(www)
      for (const app of apps) {
        await verify()
        build(app, www, options.t2 && app.key === 'main', options.checks)
      }
      fs.writeFileSync(path.join(www, 'marker.txt'), tag)
      start('php', '-S', host + ':' + webPort, '-t', www)
      await ready(async () => assert.equal(await (await fetch(web + '/marker.txt')).text(), tag))
      browser = await require('playwright').chromium.launch({ headless: true })
      console.log('Chromium', browser.version(), 'Playwright', require('playwright/package.json').version)
    }
    await verify()
    await test({ apps, browser, sql, today, verify, configure, tag, worker: 'http://127.0.0.1:' + workerPort + '/app/controller/' })
    await verify()
  } finally {
    try {
      await browser?.close()
      if (seeded) {
        await verify()
        assert.match(tag, /^crm50-[a-zA-Z0-9]+$/)
        const scope = `SELECT id FROM users WHERE id>4 AND email LIKE '${tag}-%@example.test'`
        sql(`START TRANSACTION;
          DELETE FROM customer_activities WHERE user_id IN (${scope});
          DELETE FROM orders WHERE user_id IN (${scope});
          DELETE FROM customers WHERE user_id IN (${scope});
          DELETE FROM users WHERE id>4 AND email LIKE '${tag}-%@example.test';
          COMMIT;`)
        assert.equal(sql(countSql), seedCounts)
        console.log('RESTORED counts', sql(countSql))
      }
    } finally {
      let mysqlStopError
      try {
        if (mysqlReady) {
          // Stop MySQL itself, not just its Windows supervisor.
          check(sql(marker,false,'information_schema').split('\t'),'information_schema')
          sql('SHUTDOWN',false,'information_schema')
          for (let i=0; i<100 && children[0].exitCode===null; i++) await wait(100)
        }
      } catch (error) {
        mysqlStopError = error
      }
      for (const child of children.reverse()) {
        if (child.pid && child.exitCode === null && !child.signalCode) {
          const done = once(child, 'exit')
          child.kill()
          await done
        }
      }
      assert.equal(fs.realpathSync(tmp), tmp)
      assert.equal(path.dirname(tmp), temp)
      assert.match(tag, /^crm50-[a-zA-Z0-9]+$/)
      assert.equal(read(stamp), tag)
      fs.rmSync(tmp, { recursive: true, maxRetries: 6, retryDelay: 200 })
      assert.ok(!fs.existsSync(tmp))
      console.log('CLEAN', children.length, 'processes stopped, private directory removed')
      if (mysqlStopError) throw mysqlStopError
    }
  }
}
