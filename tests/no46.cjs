// Run from the repository root with node tests/no46.cjs (isolated Windows harness).
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { randomBytes } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { expect } = require('@playwright/test')
const { request: playwrightRequest } = require('playwright')
const isolated = require('./no46-env.cjs')

async function acceptance({ browser, web, api, sql, messages, avatars, sessionExists, withUnavailableQueue, withCommitFault, withPasswordCommitFault, api2, tmp, verify, pendingAvatars }) {
  let count = 0
  const pass = title => console.log('PASS', ++count, title)
  const shot = async name => {
    if (!process.env.NO46_SCREENSHOTS) return
    const file = path.join('docs/testing/issue-46-no5', name + '.png')
    await page.screenshot({ path: file, fullPage: true })
  }
  const email = 'an@example.test'
  const other = 'binh@example.test'
  const secret = () => 'N5' + randomBytes(6).toString('hex')
  const initial = secret()
  const adminPassword = secret()
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const req = context.request
  const admin = await browser.newContext()
  const peer = await browser.newContext()

  async function json(response, expected = 200) {
    assert.equal(response.status(), expected, new URL(response.url()).pathname + ' HTTP ' + response.status())
    const payload = await response.json()
    assert.equal(payload.code, expected)
    assert.equal(payload.success, expected < 400)
    assert.deepEqual(Object.keys(payload).sort(), ['code', 'data', 'errors', 'message', 'success'])
    return payload
  }
  const get = async (client, endpoint, status) => json(await client.get(api + '/' + endpoint), status)
  async function post(client, endpoint, data, status, multipart = false) {
    const csrf = (await get(client, 'csrf.php')).data.csrf_token
    return json(await client.post(api + '/' + endpoint, {
      headers: { 'X-CSRF-Token': csrf }, ...(multipart ? { multipart: data } : { data }),
    }), status)
  }
  const login = (client, identifier, password, status) => post(client, 'login.php', { identifier, password }, status)
  const sid = async () => (await context.cookies()).find(c => c.name === 'CRM_SID')?.value
  async function denied(client, reason = 'session_required') {
    for (const [method, endpoint] of [['get', 'profile.php'], ['post', 'profile.php'], ['post', 'profile-password.php']]) {
      const body = await json(await client[method](api + '/' + endpoint), 403)
      assert.equal(body.errors.reason, reason)
    }
  }
  await denied(req)
  pass('Guest, all three endpoints')

  async function registerAndActivate(account, name) {
    const input = { email: account, name, password: initial, password_confirm: initial }
    await post(req, 'register.php', { ...input, action: 'validate' })
    await post(req, 'register.php', { ...input, action: 'register' }, 201)
    const link = messages.shift()?.match(/http:\/\/127\.0\.0\.1:8000\/user\/activate\.php\?token=\w+/)?.[0]
    assert.ok(link)
    const activated = page.waitForResponse(r => new URL(r.url()).pathname === '/app/controller/activate.php')
    await page.goto(link)
    await json(await activated)
    assert.equal(sql("SELECT status FROM users WHERE email='" + account + "'"), '1')
    await page.goto('about:blank')
  }
  await registerAndActivate(email, 'Nguyễn An')
  await registerAndActivate(other, 'Bình')
  const id = Number(sql("SELECT id FROM users WHERE email='an@example.test'"))
  const peerId = Number(sql("SELECT id FROM users WHERE email='binh@example.test'"))
  assert.ok(id && peerId && id !== peerId)
  sql("INSERT INTO customers(user_id, code, name) VALUES (" + id + ", 'KH00001', 'An'), (" + peerId + ", 'KH00001', 'Bình')")
  pass('Two No3 → No4 activations, same customer code')

  const fixtureHash = execFileSync('php', ['-r', 'echo password_hash(stream_get_contents(STDIN), PASSWORD_DEFAULT);'],
    { input: adminPassword, encoding: 'utf8', windowsHide: true })
  sql("INSERT INTO admins(login_id, password) VALUES ('admin46', '" + fixtureHash + "')")
  const adminsBefore = sql('SELECT * FROM admins ORDER BY id')
  await login(admin.request, 'admin46', adminPassword)
  await denied(admin.request, 'wrong_role')
  const adminTab = await admin.newPage()
  await adminTab.goto(web)
  await adminTab.locator('.user-trigger').click()
  await expect(adminTab.locator('.identity strong')).toHaveText('admin46')
  await expect(adminTab.locator('.dropdown a')).toHaveCount(0)
  await expect(adminTab.locator('.sign-out')).toHaveText('Logout')
  await adminTab.close()
  pass('Admin menu and wrong_role on all three endpoints')
  const mutate = action => post(admin.request, 'users.php', { id, action })
  await post(req, 'forgot_password.php', { email })
  await mutate('reset_password')
  const current = messages.shift()?.match(/Mật khẩu mới: (\S+)/)?.[1]
  assert.ok(current)
  await login(peer.request, email, current)
  pass('No2 issued a working password via local mailbox')

  async function signIn(tab, account, password) {
    await tab.goto(web)
    await tab.locator('#identifier').fill(account)
    await tab.locator('.login-form input[type=password]').fill(password)
    await tab.locator('.login-form button[type=submit]').click()
    await tab.locator('.user-trigger').waitFor()
  }
  await signIn(page, email, current)
  const trigger = page.locator('.user-trigger')
  const header = trigger.locator('.identity strong')
  const dropdown = page.locator('.dropdown')
  const avatar = trigger.locator('.avatar-circle')
  await expect(avatar.locator('svg')).toHaveCount(1)
  await expect(avatar).toHaveCSS('width', '32px')
  await expect(avatar).toHaveCSS('height', '32px')
  await trigger.click()
  await expect(dropdown.locator('.meta strong')).toHaveText(/^\d{4}-\d\d-\d\d \d\d:\d\d$/)
  await trigger.click()
  await expect(dropdown).toHaveCount(0)
  await trigger.click()
  await page.locator('.breadcrumb').click()
  await expect(dropdown).toHaveCount(0)
  await trigger.click()
  await dropdown.getByText('My Profile').click()
  const profile = page.locator('.profile-page')
  const name = page.locator('#profile-name')
  const file = page.locator('#profile-avatar')
  const save = profile.getByRole('button', { name: 'Lưu hồ sơ' })
  const change = profile.getByRole('button', { name: 'Đổi mật khẩu' })
  const profileURL = web + '#profile'
  await expect(page).toHaveURL(profileURL)
  await expect(profile.locator('dd')).toHaveText(email)
  await expect(name).toHaveValue('Nguyễn An')
  await expect(profile.locator('input[type=email],input[type=checkbox]')).toHaveCount(0)
  pass('User header, menu and read-only email')

  const marker = (await get(req, 'session.php')).data.session_marker
  const owner = ' FROM users WHERE id=' + id
  const value = field => sql('SELECT ' + field + owner)
  const otherBefore = sql('SELECT * FROM users WHERE id=' + peerId)
  const query = new URLSearchParams({ session_marker: marker, id: peerId, user_id: peerId })
  const data = (await get(req, 'profile.php?' + query)).data
  assert.deepEqual(Object.keys(data).sort(), ['avatar_url', 'email', 'name', 'session_marker'])
  assert.equal(data.email, email)
  const protectedInput = { session_marker: marker, id: peerId, user_id: peerId, email: other, role: 'admin', status: 2 }
  await post(req, 'profile.php', { ...protectedInput, name: data.name })
  assert.equal((await post(req, 'profile.php', { ...protectedInput, name: [] }, 422)).errors.name, 'Hãy nhập tên hiển thị.')
  assert.equal(value('email,status'), email + '\t1')
  assert.ok(sql('SELECT * FROM users WHERE id=' + peerId) === otherBefore)
  for (const endpoint of ['profile.php', 'profile-password.php']) {
    assert.equal((await json(await req.post(api + '/' + endpoint, { data: {} }), 403)).errors.reason, 'invalid_csrf')
    assert.equal((await post(req, endpoint, { session_marker: 'obsolete' }, 409)).errors.reason, 'session_changed')
  }
  assert.equal((await get(req, 'profile.php', 409)).errors.reason, 'session_changed')
  pass('Owner, protected fields, unchanged save, CSRF and stale markers')

  async function submit(button, endpoint, status) {
    const pending = page.waitForResponse(r => r.url() === api + '/' + endpoint && r.request().method() === 'POST')
    await button.click()
    return json(await pending, status)
  }
  const saveProfile = status => submit(save, 'profile.php', status)
  const saved = 'Đã cập nhật hồ sơ.'
  for (const input of ['', '   ', 'Đ'.repeat(51)]) {
    await name.fill(input)
    const message = input.length === 51 ? 'Không nhập quá 50 ký tự.' : 'Hãy nhập tên hiển thị.'
    assert.equal((await saveProfile(422)).errors.name, message)
    await expect(profile.locator('.field-error')).toHaveText(message)
    assert.equal(value('name'), data.name)
    pass('Invalid name length ' + input.length)
  }
  const long = 'Đ'.repeat(50)
  await name.fill(' ' + long + ' ')
  assert.equal((await saveProfile(200)).message, saved)
  await expect(name).toHaveValue(long)
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(header).toBeVisible()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(header).toHaveText(long)
  assert.equal(value('name'), long)
  await page.reload()
  await expect(name).toHaveValue(long)
  pass('Vietnamese name 50, trimmed and persisted')

  const literal = '<b>Nguyễn An</b>'
  await name.fill(literal)
  await saveProfile(200)
  await expect(header).toHaveText(literal)
  await expect(header.locator('b')).toHaveCount(0)
  await name.fill('Nguyễn An')
  await saveProfile(200)
  await expect(header).toHaveText('Nguyễn An')
  pass('Display name rendered as text')

  // Generate a sample image locally. Padding after IEND sets the exact byte boundary.
  const png = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 88
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#135b79'
    ctx.fillRect(0, 0, 88, 88)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 32px Arial'
    ctx.fillText('NA', 20, 55)
    return canvas.toDataURL().split(',')[1]
  }), 'base64')
  const image = (size = png.length, name = 'avatar.png') =>
    ({ name, mimeType: 'image/png', buffer: Buffer.concat([png], size) })
  const disk = () => fs.readdirSync(avatars).sort()
  const limit = 2097152
  assert.deepEqual(disk(), [])
  await file.setInputFiles(image(limit))
  await saveProfile(200)
  const first = value('avatar')
  assert.match(first, /^av_\w+\.png$/)
  assert.equal(fs.statSync(path.join(avatars, first)).size, limit)
  await expect(avatar).toHaveCSS('border-radius', '50%')
  await expect(avatar).toHaveAttribute('src', new RegExp('/web/avatar/' + first + '$'))
  await expect(file).toHaveValue('')
  await post(req, 'profile.php', { ...protectedInput, name: 'Nguyễn An', remove_avatar: 'true' }, 200, true)
  await post(req, 'profile.php', { session_marker: marker, remove_avatar: true }, 422)
  assert.equal(value('avatar'), first)
  assert.deepEqual(disk(), [first])
  await page.reload()
  await expect(avatar).toHaveAttribute('src', new RegExp('/web/avatar/' + first + '$'))
  await expect(name).toHaveValue('Nguyễn An')
  pass('Avatar exactly 2 MiB, ignored remove_avatar, header after refresh')

  for (const [input, expected] of [
    [image(limit + 1), 'Avatar không vượt quá 2MB.'],
    [image(png.length, 'mismatch.jpg'), 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.'],
    [image(png.length, 'extension.txt'), 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.'],
  ]) {
    await file.setInputFiles(input)
    assert.equal((await saveProfile(422)).errors.avatar, expected)
    await expect(profile.locator('.field-error')).toHaveText(expected)
    assert.equal(value('avatar'), first)
    assert.deepEqual(disk(), [first])
    pass('Rejected file ' + input.name + ' (' + input.buffer.length + ')')
  }

  // Fault exists only inside this private database. Observe real file creation
  // and inspect both storage and SQL before any teardown can hide a leak.
  const events = new Set()
  const before = value('*')
  let created = false
  const watcher = fs.watch(avatars, (_, filename) => events.add(filename))
  try {
    sql("CREATE TRIGGER fail46 BEFORE UPDATE ON users FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='no46-write-failure'")
    created = true
    await name.fill('Rollback')
    await file.setInputFiles(image())
    const failure = await saveProfile(500)
    assert.doesNotMatch(JSON.stringify(failure), /no46-write-failure|SQLSTATE|PDOException/)
    await expect.poll(() => [...events].some(f => /^av_.*\.png$/.test(f) && f !== first)).toBe(true)
    assert.ok(value('*') === before)
    assert.deepEqual(disk(), [first])
    await expect(header).toHaveText('Nguyễn An')
    await expect(file).not.toHaveValue('')
    pass('Real SQL error after file creation, no orphan, old row and file retained')
  } finally {
    watcher.close()
    if (created) sql('DROP TRIGGER fail46')
  }

  sql("UPDATE users SET avatar='" + first + "' WHERE id=" + peerId)
  await name.fill('Nguyễn An')
  await saveProfile(200)
  const second = value('avatar')
  assert.notEqual(second, first)
  assert.deepEqual(disk(), [first, second].sort())
  assert.equal(sql('SELECT avatar FROM users WHERE id=' + peerId), first)
  await file.setInputFiles(image())
  await saveProfile(200)
  const third = value('avatar')
  assert.notEqual(second, third)
  assert.deepEqual(disk(), [first, third].sort())
  await expect(avatar).toHaveAttribute('src', new RegExp('/web/avatar/' + third + '$'))
  await expect(profile.locator('.banner--success')).toHaveText(saved)
  await shot('profile')
  pass('Two replacements preserve shared avatar and remove only unreferenced file')

  await page.setViewportSize({ width: 375, height: 812 })
  await page.reload()
  await expect(name).toHaveValue('Nguyễn An')
  await expect(avatar).toHaveAttribute('src', new RegExp('/web/avatar/' + third + '$'))
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await expect(header).toBeVisible()
  await expect(header).toHaveText('Nguyễn An')
  await expect(avatar).toHaveCSS('width', '32px')
  await header.click()
  await expect(dropdown).toBeVisible()
  await header.click()
  await shot('mobile')
  await page.setViewportSize({ width: 1440, height: 900 })
  pass('375px viewport, no horizontal overflow, correct persisted avatar')

  const inputs = ['current-password', 'new-password', 'password-confirm'].map(id => page.locator('#' + id))
  const passwordRow = () => value('password,session_version')
  const original = passwordRow()
  const originalId = await sid()
  assert.ok(sessionExists(originalId))
  assert.ok(originalId)
  const next = secret().slice(0, 8)
  const required = {
    current_password: 'Hãy nhập mật khẩu hiện tại.',
    new_password: 'Hãy nhập mật khẩu mới.',
    password_confirm: 'Hãy nhập lại mật khẩu mới.',
  }
  const lengthError = { new_password: 'Mật khẩu từ 8 đến 32 ký tự.' }
  const formatError = { new_password: 'Mật khẩu phải có cả chữ và số.' }
  async function fillPasswords(values) {
    for (const [i, field] of inputs.entries()) await field.fill(values[i])
  }
  for (const [reason, fields, errors] of [
    ['all empty', ['', '', ''], required],
    ['current empty', ['', next, next], { current_password: required.current_password }],
    ['new empty', [current, '', next], { new_password: required.new_password, password_confirm: 'Mật khẩu nhập lại không khớp.' }],
    ['confirmation empty', [current, next, ''], { password_confirm: required.password_confirm }],
    ['wrong current', [initial, next, next], { current_password: 'Mật khẩu hiện tại không đúng.' }],
    ['length 7', [current, next.slice(0, 7), next.slice(0, 7)], lengthError],
    ['length 33', [current, 'A1'.repeat(16) + 'Z', 'A1'.repeat(16) + 'Z'], lengthError],
    ['no letter', [current, '12345678', '12345678'], formatError],
    ['no digit', [current, 'abcdefgh', 'abcdefgh'], formatError],
    ['identical', [current, current, current], { new_password: 'Mật khẩu mới phải khác mật khẩu hiện tại.' }],
    ['mismatch', [current, next, next + 'A'], { password_confirm: 'Mật khẩu nhập lại không khớp.' }],
  ]) {
    await fillPasswords(fields)
    const result = await submit(change, 'profile-password.php', 422)
    assert.deepEqual(result.errors, errors)
    await expect(profile.locator('.field-error')).toHaveText(Object.values(errors))
    for (const [field, error] of Object.entries(errors)) {
      await expect(page.locator('#' + field.replace('_', '-') + '-error')).toHaveText(error)
    }
    if (reason === 'all empty') await shot('validation')
    assert.ok(passwordRow() === original && await sid() === originalId)
    pass('422 password ' + reason + ', unchanged hash and session')
  }

  await fillPasswords([current, next, next])
  const version = Number(value('session_version'))
  const result = await submit(change, 'profile-password.php', 200)
  assert.equal(result.message, 'Đã đổi mật khẩu.')
  assert.deepEqual(Object.keys(result.data).sort(), ['session_marker', 'session_version'])
  const newId = await sid()
  assert.ok(newId && newId !== originalId)
  assert.ok(!sessionExists(originalId) && sessionExists(newId))
  assert.equal(Number(value('session_version')), version + 1)
  assert.ok(passwordRow() !== original)
  await expect(profile.locator('.banner--success')).toHaveText(result.message)
  for (const input of inputs) await expect(input).toHaveValue('')
  await shot('password')
  await denied(peer.request)
  assert.equal((await get(req, 'profile.php?' + query)).data.email, email)
  pass('No2 password to length 8, session rotated, other login revoked, current retained')

  async function uncertainPassword(oldPassword, newPassword, committed) {
    const faultContext = await browser.newContext()
    try {
      const faultPage = await faultContext.newPage()
      faultPage.setDefaultTimeout(8000)
      await signIn(faultPage, email, oldPassword)
      await faultPage.goto(profileURL)
      const faultProfile = faultPage.locator('.profile-page')
      const faultChange = faultProfile.getByRole('button', { name: 'Đổi mật khẩu' })
      const faultInputs = ['current-password', 'new-password', 'password-confirm'].map(id => faultPage.locator('#' + id))
      const before = sql('SELECT password,session_version FROM users WHERE id=' + id)
      for (const [i, input] of faultInputs.entries()) await input.fill([oldPassword, newPassword, newPassword][i])
      let posts = 0
      const observed = response => {
        if (response.url() === api + '/profile-password.php' && response.request().method() === 'POST') posts++
      }
      faultPage.on('response', observed)
      let failure
      try {
        const pending = faultPage.waitForResponse(response => response.url() === api + '/profile-password.php' &&
          response.request().method() === 'POST')
        await withPasswordCommitFault(committed, async () => {
          await faultChange.click()
          failure = await json(await pending, 500)
        })
      } finally {
        faultPage.off('response', observed)
      }
      assert.equal(failure.errors.reason, 'password_commit_unknown')
      assert.doesNotMatch(JSON.stringify(failure), /no46-password-commit-unknown|PDOException|SQLSTATE/)
      await expect(faultProfile.locator('.banner--error')).toContainText('đăng nhập lại để kiểm tra')
      await expect(faultChange).toBeDisabled()
      for (const input of faultInputs) await expect(input).toBeDisabled()
      for (const input of faultInputs) await expect(input).toHaveValue('')
      assert.equal(posts, 1)
      await faultChange.click({ force: true }).catch(() => {})
      assert.equal(posts, 1)
      const after = sql('SELECT password,session_version FROM users WHERE id=' + id)
      assert.equal(after.split('\t')[1], String(Number(before.split('\t')[1]) + Number(committed)))
      assert.equal(after.split('\t')[0] !== before.split('\t')[0], committed)
      const check = await playwrightRequest.newContext()
      try {
        assert.equal((await login(check, email, newPassword, committed ? 200 : 401)).success, committed)
        assert.equal((await login(check, email, oldPassword, committed ? 401 : 200)).success, !committed)
      } finally {
        await check.dispose()
      }
      pass('Password unknown COMMIT ' + (committed ? 'after commit' : 'rollback') + ': one POST, safe UI, SQL and login agree')
    } finally {
      await faultContext.close()
    }
  }
  const passA = 'PassA1234'
  const passB = 'PassB1234'
  await uncertainPassword(next, passA, true)
  await uncertainPassword(passA, passB, false)

  const modelPath = path.join(tmp, 'api/app/model/profile.php')
  const originalModel = fs.readFileSync(modelPath, 'utf8')
  const lockLog = path.join(tmp, 'password-lock-overlap.log')
  let concurrencyWinner
  const executeLine = "        $stmt->execute(['id' => $id, 'version' => $sessionVersion]);"
  const rowBlock = "        $row = $stmt->fetch();\n        return $row === false ? null : $row;"
  assert.equal(originalModel.split(executeLine).length, 2)
  assert.equal(originalModel.split(rowBlock).length, 2)
  try {
    await verify('test46', 8000)
    await verify('test46', 8001)
    fs.writeFileSync(modelPath, originalModel.replace(executeLine,
      `        file_put_contents('${lockLog.replaceAll('\\', '/')}', 'enter ' . getmypid() . ' ' . sprintf('%.9f', microtime(true)) . PHP_EOL, FILE_APPEND | LOCK_EX);\n${executeLine}`)
      .replace(rowBlock,
        `        $row = $stmt->fetch();
        if ($row === false) {
            file_put_contents('${lockLog.replaceAll('\\', '/')}', 'done ' . getmypid() . ' ' . sprintf('%.9f', microtime(true)) . PHP_EOL, FILE_APPEND | LOCK_EX);
            return null;
        }
        usleep(900000);
        file_put_contents('${lockLog.replaceAll('\\', '/')}', 'release ' . getmypid() . ' ' . sprintf('%.9f', microtime(true)) . PHP_EOL, FILE_APPEND | LOCK_EX);
        return $row;`))
    const clients = [await playwrightRequest.newContext(), await playwrightRequest.newContext()]
    try {
      for (const client of clients) await login(client, email, passA, 200)
      const markers = await Promise.all(clients.map(async client => (await get(client, 'session.php')).data.session_marker))
      const csrfTokens = await Promise.all(clients.map(async client => (await get(client, 'csrf.php')).data.csrf_token))
      assert.notEqual((await clients[0].storageState()).cookies.find(cookie => cookie.name === 'CRM_SID').value,
        (await clients[1].storageState()).cookies.find(cookie => cookie.name === 'CRM_SID').value)
      const beforeVersion = Number(value('session_version'))
      const started = Date.now()
      const attempts = await Promise.all(clients.map(async (client, index) => {
        const endpoint = index === 0 ? api : api2
        const response = await client.post(endpoint + '/profile-password.php', {
          headers: { 'X-CSRF-Token': csrfTokens[index] },
          data: { current_password: passA, new_password: index ? 'WorkerB123' : 'WorkerA123',
            password_confirm: index ? 'WorkerB123' : 'WorkerA123', session_marker: markers[index] },
        })
        return json(response, response.status())
      }))
      assert.ok(Date.now() - started >= 850, 'Request chưa chờ khóa dòng của worker kia')
      const events = fs.readFileSync(lockLog, 'utf8').trim().split(/\r?\n/).map(line => {
        const match = /^(enter|release|done) (\d+) ([\d.]+)$/.exec(line)
        assert.ok(match, 'Sai định dạng event lock: ' + line)
        return { event: match[1], pid: Number(match[2]), time: Number(match[3]) }
      })
      const enters = events.filter(event => event.event === 'enter')
      const releases = events.filter(event => event.event === 'release')
      const done = events.filter(event => event.event === 'done')
      assert.equal(enters.length, 2)
      assert.equal(new Set(enters.map(event => event.pid)).size, 2, 'Hai request phải vào từ hai PID PHP khác nhau')
      assert.equal(releases.length, 1)
      assert.equal(done.length, 1)
      const release = releases[0]
      const waitingEnter = enters.find(event => event.pid === done[0].pid)
      assert.ok(waitingEnter, 'Request nhận null phải vào trước khi chờ kết thúc')
      assert.ok(waitingEnter.time < release.time, 'Hai request không overlap khi row lock đang được giữ')
      assert.deepEqual(attempts.map(result => result.code).sort(), [200, 403])
      const rejected = attempts.find(result => result.code === 403)
      assert.equal(rejected.errors.reason, 'session_required')
      assert.equal(Number(value('session_version')), beforeVersion + 1)
      const winner = attempts.findIndex(result => result.code === 200) ? 'WorkerB123' : 'WorkerA123'
      concurrencyWinner = winner
      const loser = winner === 'WorkerA123' ? 'WorkerB123' : 'WorkerA123'
      const verifyClient = await playwrightRequest.newContext()
      try {
        assert.equal((await login(verifyClient, email, winner, 200)).success, true)
        assert.equal((await login(verifyClient, email, loser, 401)).success, false)
        assert.equal((await login(verifyClient, email, passA, 401)).success, false)
      } finally {
        await verifyClient.dispose()
      }
      pass('Two PHP servers overlap on shared row lock: one success, one stale session, version +1')
    } finally {
      await Promise.all(clients.map(client => client.dispose()))
    }
  } finally {
    fs.writeFileSync(modelPath, originalModel)
    if (fs.existsSync(lockLog)) fs.unlinkSync(lockLog)
  }
  await page.goto(web)
  await page.locator('#identifier').waitFor()
  await signIn(page, email, concurrencyWinner)
  if (concurrencyWinner !== passA) {
    await page.goto(profileURL)
    await fillPasswords([concurrencyWinner, passA, passA])
    await submit(change, 'profile-password.php', 200)
  }

  async function logout(tab) {
    await tab.locator('.user-trigger').click()
    await tab.locator('.sign-out').click()
    await tab.locator('#identifier').waitFor()
  }
  await logout(page)
  await denied(req)
  await login(req, email, current, 401)
  await signIn(page, email, passA)
  await page.goto(profileURL)
  await expect(name).toHaveValue('Nguyễn An')
  const finalPassword = secret() + secret() + '1234'
  await fillPasswords([passA, finalPassword, finalPassword])
  await submit(change, 'profile-password.php', 200)
  await expect(profile.locator('.banner--success')).toHaveText('Đã đổi mật khẩu.')
  await logout(page)
  await login(req, email, next, 401)
  await login(req, email, passA, 401)
  await signIn(page, email, finalPassword)
  pass('Logout denies all endpoints, previous login rejected, lengths 8 and 32 work')

  await page.route(/\/profile\.php\?/, route => route.abort(), { times: 1 })
  await page.goto(profileURL)
  await expect(profile.locator('[role=alert]')).toBeVisible()
  await expect(profile.locator('form')).toHaveCount(0)
  await shot('retry')
  await profile.getByRole('button', { name: 'Thử lại' }).click()
  await expect(name).toHaveValue('Nguyễn An')
  pass('Failed GET hides forms, retry succeeds')

  const holdResponse = require('./no46-hold.cjs')
  const profileSessionUrl = api + '/session.php?profile_check=*'
  const hold = (endpoint, options) => holdResponse(page, api + '/' + endpoint, options)
  const csrf = await hold('csrf.php')
  const postGate = await hold('profile.php')
  await name.fill('  An mới  ')
  await save.click()
  await csrf.ready
  await expect(name).toBeDisabled()
  await expect(file).toBeDisabled()
  await expect(change).toBeDisabled()
  await csrf.release()
  await postGate.ready
  await expect(name).toBeDisabled()
  await expect(file).toBeDisabled()
  await expect(profile.locator('.banner--success')).toHaveCount(0)
  await postGate.release()
  await expect(header).toHaveText('An mới')
  await expect(name).toHaveValue('An mới')
  assert.equal(value('name'), 'An mới')
  assert.equal(value('avatar'), third)
  pass('Slow CSRF and POST lock the form, normalized name matches DB, avatar kept')

  await mutate('lock')
  const locked = value('*')
  await name.fill('Không lưu')
  assert.equal((await saveProfile(403)).errors.reason, 'session_required')
  await page.locator('#identifier').waitFor()
  await denied(req)
  assert.ok(value('*') === locked)
  await mutate('unlock')
  await signIn(page, email, finalPassword)
  pass('Lock with open form, session_required, unchanged SQL')

  const otherTab = await context.newPage()
  await otherTab.goto(web)
  await otherTab.locator('.user-trigger').waitFor()
  await page.goto(profileURL)
  await expect(name).toHaveValue('An mới')
  await inputs[0].fill(finalPassword)
  await name.fill('An cũ')
  const slow = await hold('profile.php')
  await save.click()
  await slow.ready
  await logout(otherTab)
  await expect(profile).toHaveCount(0)
  await signIn(otherTab, other, initial)
  await page.goto(profileURL)
  await expect(profile.locator('dd')).toHaveText(other)
  await slow.release()
  await expect(name).toHaveValue('Bình')
  await expect(header).toHaveText('Bình')
  await expect(inputs[0]).toHaveValue('')
  await expect(profile.locator('.banner--success')).toHaveCount(0)
  assert.equal(sql('SELECT name FROM users WHERE id=' + peerId), 'Bình')
  assert.equal(value('name'), 'An cũ')
  assert.ok(sql('SELECT * FROM admins ORDER BY id') === adminsBefore)
  pass('Switch user in second tab during pending response, no stale form or success, admins unchanged')

  const jpeg = Buffer.from(await page.evaluate(() => document.createElement('canvas')
    .toDataURL('image/jpeg').split(',')[1]), 'base64')
  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64')
  for (const ext of ['jpg', 'jpeg', 'gif']) {
    const input = { name: 'photo.' + ext, mimeType: ext === 'gif' ? 'image/gif' : 'image/jpeg',
      buffer: ext === 'gif' ? gif : jpeg }
    await file.setInputFiles(input)
    const response = await saveProfile(200)
    const filename = sql('SELECT avatar FROM users WHERE id=' + peerId)
    assert.ok(filename.endsWith('.' + ext))
    assert.equal(response.data.avatar_url, '/web/avatar/' + filename)
    await expect(avatar).toHaveAttribute('src', new URL(response.data.avatar_url, api).href)
    assert.deepEqual(disk(), [third, filename].sort())
    pass('Accepted ' + ext + ' and preserved other account avatar')
  }
  const peerValue = field => sql('SELECT ' + field + ' FROM users WHERE id=' + peerId)
  const session_marker = (await get(req, 'session.php')).data.session_marker
  await name.fill('\uFEFF')
  assert.equal((await saveProfile(422)).errors.name, 'Hãy nhập tên hiển thị.')
  await expect(page.locator('#profile-name-error')).toHaveText('Hãy nhập tên hiển thị.')
  assert.equal(peerValue('name'), 'Bình')
  sql('UPDATE users SET name=CONVERT(0xEFBBBF USING utf8mb4) WHERE id=' + peerId)
  await page.reload()
  await expect(name).toHaveValue('')
  await expect(profile.locator('form')).toHaveCount(2)
  await name.fill('Bình')
  await saveProfile(200)
  await expect(header).toHaveText('Bình')
  pass('Invisible name rejected, legacy blank profile can be corrected')

  const previousAvatar = peerValue('avatar')
  await otherTab.goto(profileURL)
  await otherTab.locator('#profile-name').fill('Bình mới')
  await otherTab.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(otherTab.locator('.profile-page .banner--success')).toHaveText(saved)
  await page.bringToFront()
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(header).toHaveText('Bình mới')
  await expect(name).toHaveValue('Bình mới')
  await file.setInputFiles(image())
  await saveProfile(200)
  await expect(file).toHaveValue('')
  assert.notEqual(peerValue('avatar'), previousAvatar)
  assert.equal(peerValue('name'), 'Bình mới')
  pass('Focus syncs both header and pristine form, subsequent avatar upload keeps new name')

  // An edit between focus and submit can only be detected on the locked row.
  await file.setInputFiles(image())
  await post(req, 'profile.php', { session_marker, name: 'Bình 2' })
  assert.equal((await saveProfile(200)).data.name, 'Bình 2')
  await expect(name).toHaveValue('Bình 2')
  assert.equal(peerValue('name'), 'Bình 2')
  const unchanged = disk()
  await name.fill('Bản nháp')
  await file.setInputFiles(image())
  await post(req, 'profile.php', { session_marker, name: 'Bình 3' })
  assert.equal((await saveProfile(409)).errors.reason, 'profile_conflict')
  await expect(name).toHaveValue('Bản nháp')
  await expect(file).not.toHaveValue('')
  assert.equal(peerValue('name'), 'Bình 3')
  assert.deepEqual(disk(), unchanged)
  await profile.getByRole('button', { name: 'Tải lại hồ sơ' }).click()
  await expect(name).toHaveValue('Bình 3')
  await expect(header).toHaveText('Bình 3')
  pass('Concurrent rename merged for photo only, conflicting edits return 409 before moving file')

  const oldPhoto = path.join(avatars, peerValue('avatar'))
  const { spawn } = require('node:child_process')
  const { once } = require('node:events')
  async function withFileLock(filename, action) {
    const locker = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '$f = [IO.File]::OpenRead($env:TEST_FILE_PATH); try { [Console]::WriteLine("held"); [Console]::ReadLine() | Out-Null } finally { $f.Dispose() }'],
    { windowsHide: true, env: { ...process.env, TEST_FILE_PATH: filename } })
    const exited = once(locker, 'exit')
    try {
      const held = await Promise.race([once(locker.stdout, 'data'), exited])
      assert.equal(String(held[0]).trim(), 'held')
      await action()
    } finally {
      locker.stdin.end('\n')
      await exited
    }
  }
  await withFileLock(oldPhoto, async () => {
    await file.setInputFiles(image())
    const result = await saveProfile(200)
    assert.equal(result.message, saved)
    assert.equal(result.data.avatar_cleanup_pending, true)
    await expect(profile.getByText(/thử dọn lại ảnh cũ/)).toBeVisible()
    assert.ok(fs.existsSync(oldPhoto))
    assert.notEqual(peerValue('avatar'), path.basename(oldPhoto))
  })
  await page.reload()
  await expect(name).toHaveValue('Bình 3')
  assert.ok(!fs.existsSync(oldPhoto))
  assert.deepEqual(disk(), [third, peerValue('avatar')].sort())
  pass('Windows file lock after commit, queued cleanup succeeds after unlock')

  const unicode = 'Đ'.repeat(7) + '1'
  await fillPasswords([initial, unicode, unicode])
  await submit(change, 'profile-password.php', 200)
  await expect(change).toBeEnabled()
  await logout(page)
  await signIn(page, other, unicode)
  await page.goto(profileURL)
  await expect(name).toHaveValue('Bình 3')
  pass('Vietnamese letters and a digit accepted, fresh login works')

  // Simulate private browsing without cross-tab storage notifications.
  await otherTab.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Unavailable', 'SecurityError') } })
  })
  await otherTab.goto(profileURL)
  await otherTab.reload()
  await otherTab.locator('#profile-name').waitFor()
  await page.evaluate(() => {
    window.sessionChanges = 0
    window.addEventListener('storage', event => {
      if (event.key === 'crm_t2_session_sync_ts') window.sessionChanges++
    })
  })
  await inputs[0].fill(unicode)
  await name.fill('Phản hồi cũ')
  const delayed = await hold('profile.php')
  await save.click()
  await delayed.ready
  await otherTab.bringToFront()
  await logout(otherTab)
  await signIn(otherTab, email, finalPassword)
  await expect(otherTab.locator('.identity strong')).toHaveText('An cũ')
  const check = await hold('session.php')
  await page.bringToFront()
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await check.ready
  await delayed.release()
  await expect(profile).toHaveCount(0)
  await expect(header).toHaveCount(0)
  await check.release()
  await expect(profile.locator('dd')).toHaveText(email)
  await expect(name).toHaveValue('An cũ')
  await expect(header).toHaveText('An cũ')
  await expect(inputs[0]).toHaveValue('')
  await expect(profile.locator('.banner--success')).toHaveCount(0)
  assert.equal(await page.evaluate(() => window.sessionChanges), 0)
  assert.equal(peerValue('name'), 'Phản hồi cũ')
  assert.equal(value('name'), 'An cũ')
  assert.ok(sql('SELECT * FROM admins ORDER BY id') === adminsBefore)
  pass('Delayed save during focus verification without storage events, switched user without navigation')
  await file.setInputFiles(image())
  const markerA = (await get(req, 'session.php')).data.session_marker
  const changed = await post(req, 'profile.php', { session_marker: markerA, name: 'An cũ', avatar: image() }, 200, true)
  const newestAvatar = value('avatar')
  assert.notEqual(newestAvatar, third)
  assert.equal((await saveProfile(409)).errors.reason, 'profile_conflict')
  assert.equal(value('avatar'), newestAvatar)
  assert.deepEqual(disk(), [newestAvatar, peerValue('avatar')].sort())
  await profile.getByRole('button', { name: 'Tải lại hồ sơ' }).click()
  await expect(avatar).toHaveAttribute('src', new URL(changed.data.avatar_url, api).href)
  pass('Two concurrent avatar changes, stale replacement stopped before file creation')

  // PHP commits the update but the browser never receives the response body.
  let writes = 0
  await page.route(api + '/profile.php', async route => {
    writes++
    await json(await route.fetch())
    await route.abort()
  }, { times: 1 })
  await file.setInputFiles(image())
  await name.fill('Tên sau khi mất kết nối')
  await save.click()
  await expect(profile.locator('[role=alert]')).toContainText('Chưa xác nhận')
  await expect(save).toBeDisabled()
  await expect(profile.locator('.banner--success')).toHaveCount(0)
  await profile.getByRole('button', { name: 'Tải lại hồ sơ' }).click()
  await expect(name).toHaveValue('Tên sau khi mất kết nối')
  await expect(header).toHaveText('Tên sau khi mất kết nối')
  assert.equal(value('name'), 'Tên sau khi mất kết nối')
  await expect(file).toHaveValue('')
  await expect(save).toBeEnabled()
  assert.notEqual(value('avatar'), newestAvatar)
  assert.equal(writes, 1)
  pass('Lost response after commit, explicit GET reconciles without another write')
  // F01. Exercise the full No5 -> DB -> No1 round trip, including all 32 characters.
  const unicode32 = 'ệ'.repeat(28) + secret().slice(0, 4)
  assert.equal([...unicode32].length, 32)
  assert.ok(Buffer.byteLength(unicode32) > 72)
  const previousVersion = Number(value('session_version'))
  await expect(profile.locator('.banner--success')).toHaveText(saved)
  await fillPasswords([finalPassword, unicode32, unicode32])
  await submit(change, 'profile-password.php', 200)
  // The two independent forms now both have confirmed saves.
  await expect(profile.locator('.banner--success')).toHaveText([saved, 'Đã đổi mật khẩu.'])
  assert.equal(value("password LIKE '$argon2id$%'"), '1')
  assert.equal(Number(value('session_version')), previousVersion + 1)
  await logout(page)
  await signIn(page, email, unicode32)
  await page.goto(profileURL)
  await expect(profile.locator('dd')).toHaveText(email)
  pass('F01 Unicode length 32 stored with Argon2id, version incremented, new login succeeds')

  // F02. Drop the POST before PHP sees it. A failed reconciliation GET must
  // leave the very same input, selected file and object URL available.
  const originalRow = value('*')
  const originalFiles = disk()
  const draftName = 'Nháp chưa gửi'
  await name.fill(draftName)
  await file.setInputFiles(image())
  const preview = profile.locator('.profile-avatar img')
  const blob = await preview.getAttribute('src')
  assert.match(blob, /^blob:/)
  await page.route(api + '/profile.php', route => route.abort(), { times: 1 })
  await save.click()
  const reloadProfile = profile.getByRole('button', { name: 'Tải lại hồ sơ' })
  await expect(reloadProfile).toBeVisible()
  await page.route(/\/profile\.php\?/, route => route.abort(), { times: 1 })
  for (let attempt = 0; attempt < 2; attempt++) {
    await reloadProfile.click()
    if (attempt === 0) await expect(reloadProfile).toBeEnabled()
    else await expect(save).toBeEnabled()
    await expect(name).toHaveValue(draftName)
    await expect(file).not.toHaveValue('')
    await expect(preview).toHaveAttribute('src', blob)
    await expect(profile.locator('.banner--success')).toHaveCount(0)
    assert.ok(value('*') === originalRow)
    assert.deepEqual(disk(), originalFiles)
  }
  await saveProfile(200)
  await expect(file).toHaveValue('')
  await expect(header).toHaveText(draftName)
  assert.equal(value('name'), draftName)
  pass('F02 lost POST and failed GET preserve name, file and preview until explicit save')

  // F03. Back must not wait for Home's pending request, which has no No5 deadline.
  const home = await hold('session.php', { times: 1 })
  try {
    await page.evaluate(() => { location.hash = 'home' })
    await home.ready
    await page.goBack()
    await expect(page).toHaveURL(profileURL)
    await expect(name).toHaveValue(draftName, { timeout: 5000 })
  } finally {
    await home.release()
  }
  await expect(profile.locator('dd')).toHaveText(email)
  pass('F03 Back to Profile completes before the stalled Home response')

  async function refocus() {
    const check = page.waitForResponse(r => r.url() === api + '/session.php')
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await check
    await name.waitFor()
  }
  const pendingCsrf = await hold('csrf.php')
  const beforeFocus = value('*')
  let sends = 0
  const countWrites = request => {
    if (request.url() === api + '/profile.php' && request.method() === 'POST') sends++
  }
  page.on('request', countWrites)
  try {
    await name.fill('Sau gián đoạn')
    await save.click()
    await pendingCsrf.ready
    await refocus()
  } finally {
    await pendingCsrf.release()
  }
  await expect(profile.locator('[role=alert]')).toContainText('chưa được gửi')
  await expect(name).toHaveValue('Sau gián đoạn')
  await expect(save).toBeEnabled()
  assert.ok(value('*') === beforeFocus && sends === 0)
  await saveProfile(200)
  await expect(header).toHaveText('Sau gián đoạn')
  assert.equal(sends, 1)
  page.off('request', countWrites)
  pass('F04 focus during CSRF gives feedback and preserves draft, only explicit resubmit writes')

  await name.fill('Đ'.repeat(51))
  await saveProfile(422)
  await expect(page.locator('#profile-name-error')).toHaveText('Không nhập quá 50 ký tự.')
  await name.fill('Sau gián đoạn')
  const freshMarker = (await get(req, 'session.php')).data.session_marker
  await post(req, 'profile.php', { session_marker: freshMarker, name: 'Tên đã đồng bộ' })
  await refocus()
  await expect(name).toHaveValue('Tên đã đồng bộ')
  await expect(header).toHaveText('Tên đã đồng bộ')
  await expect(name).toHaveAttribute('aria-invalid', 'false')
  await expect(page.locator('#profile-name-error')).toHaveCount(0)
  await expect(profile.locator('[role=alert]')).toHaveCount(0)
  pass('F05 valid external rename clears stale 422 and field accessibility state')

  // F06 is checked before Vue starts, with a pre-existing pending fixture.
  // F07. The old file remains locked and PHP cannot create its pending marker.
  const blocked = path.join(avatars, value('avatar'))
  await withUnavailableQueue(() => withFileLock(blocked, async () => {
    await file.setInputFiles(image())
    const response = await saveProfile(200)
    assert.equal(response.message, saved)
    assert.equal(response.data.avatar_cleanup_failed, true)
    assert.ok(!response.data.avatar_cleanup_pending)
    await expect(profile.locator('[role=alert]')).toContainText('quản trị viên')
    await expect(profile.getByText(/thử dọn lại ảnh cũ/)).toHaveCount(0)
    await expect(avatar).toHaveAttribute('src', new URL(response.data.avatar_url, api).href)
    assert.ok(fs.existsSync(blocked))
    assert.notEqual(value('avatar'), path.basename(blocked))
  }))
  assert.ok(sql('SELECT * FROM admins ORDER BY id') === adminsBefore)
  pass('F07 failed queue creation reports manual cleanup without masking successful update')

  const rowBeforeAvatar = value('*')
  const filesBeforeAvatar = disk()
  for (const [badAvatar, multipart] of [[{ name: 'bad' }, false], [[], false], ['avatar.png', true]]) {
    const invalid = await post(req, 'profile.php', {
      session_marker: freshMarker, name: 'Không được ghi', avatar: badAvatar,
    }, 422, multipart)
    assert.equal(invalid.errors.avatar, 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.')
    assert.ok(value('*') === rowBeforeAvatar)
    assert.deepEqual(disk(), filesBeforeAvatar)
  }
  for (const [empty, multipart] of [[null, false], ['', true]]) {
    await post(req, 'profile.php', { session_marker: freshMarker, name: value('name'), avatar: empty }, 200, multipart)
    assert.ok(value('*') === rowBeforeAvatar)
    assert.deepEqual(disk(), filesBeforeAvatar)
  }
  pass('F10 reject non-file avatar values before writing, keep existing image for blank inputs')

  // F11. Commit an upload but drop the response, then reconcile exactly that save.
  const receiptQuery = new URLSearchParams({ session_marker: freshMarker })
  async function reconcileAvatar(flag) {
    let posted
    let writes = 0
    await page.route(api + '/profile.php', async route => {
      writes++
      posted = await json(await route.fetch())
      await route.abort()
    }, { times: 1 })
    await file.setInputFiles(image())
    await save.click()
    await expect(reloadProfile).toBeVisible()
    assert.equal(posted.data[flag], true)
    const pendingCheck = page.waitForResponse(r => r.url().includes('/profile.php?'))
    await reloadProfile.click()
    const response = await pendingCheck
    const confirmed = (await json(response)).data
    const saveId = new URL(response.url()).searchParams.get('save_id')
    assert.ok(saveId)
    assert.equal(confirmed.save_confirmed, true)
    assert.equal(confirmed[flag], true)
    assert.equal(confirmed.avatar_url, posted.data.avatar_url)
    assert.equal(confirmed.avatar_url, '/web/avatar/' + value('avatar'))
    await expect(avatar).toHaveAttribute('src', new URL(confirmed.avatar_url, api).href)
    await expect(profile.locator('.banner--success')).toHaveText(saved)
    await expect(file).toHaveValue('')
    assert.equal(writes, 1)
    return saveId
  }
  const queued = path.join(avatars, value('avatar'))
  await withFileLock(queued, async () => {
    const saveId = await reconcileAvatar('avatar_cleanup_pending')
    receiptQuery.set('save_id', saveId)
    await expect(profile.getByText(/thử dọn lại ảnh cũ/)).toBeVisible()
  })
  const cleaned = (await get(req, 'profile.php?' + receiptQuery)).data
  assert.equal(cleaned.save_confirmed, true)
  assert.ok(!cleaned.avatar_cleanup_pending && !cleaned.avatar_cleanup_failed)
  assert.ok(!fs.existsSync(queued))
  pass('F11 pending receipt follows actual cleanup after a lost response and unlock')

  const stuck = path.join(avatars, value('avatar'))
  await withUnavailableQueue(() => withFileLock(stuck, async () => {
    await reconcileAvatar('avatar_cleanup_failed')
    await expect(profile.locator('[role=alert]')).toContainText('quản trị viên')
    await expect(profile.getByText(/thử dọn lại ảnh cũ/)).toHaveCount(0)
    assert.ok(fs.existsSync(stuck))
    const previous = (await get(req, 'profile.php?' + receiptQuery)).data
    assert.equal(previous.save_confirmed, false)
    assert.ok(!previous.avatar_cleanup_failed && !previous.avatar_cleanup_pending)
    receiptQuery.delete('save_id')
    const ordinary = (await get(req, 'profile.php?' + receiptQuery)).data
    assert.deepEqual(Object.keys(ordinary).sort(), ['avatar_url', 'email', 'name', 'session_marker'])
  }))
  pass('F11 manual cleanup warning survives a lost POST only for the matching receipt')

  sql('UPDATE users SET name=CONVERT(0xEFBBBF USING utf8mb4) WHERE id=' + id)
  await page.reload()
  await expect(name).toHaveValue('')
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await post(req, 'profile.php', { session_marker: freshMarker, name: 'Tên đã khôi phục' })
  await refocus()
  await expect(header).toHaveText('Tên đã khôi phục')
  await expect(name).toHaveValue('Tên đã khôi phục')
  await expect(name).toHaveAttribute('aria-invalid', 'false')
  await expect(save).toBeEnabled()
  await expect(profile.locator('[role=alert]')).toHaveCount(0)
  pass('F12 external rename replaces invisible legacy name without a false draft conflict')

  const rowBeforeRetry = value('*')
  const retryDraft = 'Nháp khi gián đoạn'
  await name.fill(retryDraft)
  await file.setInputFiles(image())
  const retryPreview = await preview.getAttribute('src')
  await page.route(api + '/profile.php', route => route.abort(), { times: 1 })
  await save.click()
  await expect(reloadProfile).toBeVisible()
  const verifying = await holdResponse(page, /\/profile\.php\?/, { times: 1 })
  try {
    await reloadProfile.click()
    await verifying.ready
    await refocus()
  } finally {
    await verifying.release()
  }
  await expect(profile.locator('[role=alert]')).toContainText('Chưa xác nhận được kết quả lưu')
  await expect(name).toBeDisabled()
  await expect(save).toBeDisabled()
  await expect(reloadProfile).toBeEnabled()
  await reloadProfile.click()
  await expect(save).toBeEnabled()
  await expect(name).toHaveValue(retryDraft)
  await expect(preview).toHaveAttribute('src', retryPreview)
  assert.ok(value('*') === rowBeforeRetry)
  pass('F13 interrupted reconciliation explains locked fields and retries without losing the draft')

  // Save the draft while the same route is still verifying an older session snapshot.
  const lagging = await holdResponse(page, profileSessionUrl, { times: 1 })
  let lastSave
  let lateSession
  try {
    await page.evaluate(() => { location.hash = 'profile?id=2' })
    await lagging.ready
    lastSave = await saveProfile(200)
    await expect(header).toHaveText(retryDraft)
    lateSession = page.waitForResponse(profileSessionUrl)
  } finally {
    await lagging.release()
  }
  const staleSession = (await json(await lateSession)).data
  assert.equal(staleSession.name, 'Tên đã khôi phục')
  assert.notEqual(staleSession.avatar_url, lastSave.data.avatar_url)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(header).toHaveText(retryDraft)
  await expect(name).toHaveValue(retryDraft)
  await expect(avatar).toHaveAttribute('src', new URL(lastSave.data.avatar_url, api).href)
  assert.equal(value('name'), retryDraft)
  assert.equal('/web/avatar/' + value('avatar'), lastSave.data.avatar_url)
  assert.ok(sql('SELECT * FROM admins ORDER BY id') === adminsBefore)
  pass('F08 late session snapshot cannot revert saved name or avatar on the header')

  // Two independently logged-in clients share the user row, not the last-save receipt.
  const secondLogin = await browser.newContext()
  await login(secondLogin.request, email, unicode32)
  const secondMarker = (await get(secondLogin.request, 'session.php')).data.session_marker
  const elsewhere = (newName, photo = false) => post(secondLogin.request, 'profile.php', {
    session_marker: secondMarker, name: newName, ...(photo ? { avatar: image() } : {}),
  }, 200, photo)
  const receiptFor = saveId => get(req, 'profile.php?' + new URLSearchParams({
    session_marker: freshMarker, save_id: saveId,
  }))
  for (const photo of [false, true]) {
    const saveId = photo ? 'check-photo' : 'check-name'
    const written = await post(req, 'profile.php', {
      session_marker: freshMarker, save_id: saveId, name: '  Tên đã chuẩn hóa  ',
    })
    assert.equal(written.data.name, 'Tên đã chuẩn hóa')
    assert.equal((await receiptFor(saveId)).data.save_confirmed, true)
    const newer = await elsewhere(photo ? written.data.name : 'Tên phiên sau', photo)
    const checked = await receiptFor(saveId)
    assert.equal(checked.data.save_confirmed, false)
    assert.equal(checked.data.save_superseded, true)
    assert.notEqual(checked.message, saved)
    assert.equal(checked.data.name, newer.data.name)
    assert.equal(checked.data.avatar_url, newer.data.avatar_url)
    assert.ok(!(await receiptFor('unknown')).data.save_superseded)
  }
  pass('F15 receipts compare the committed name and avatar independently with the current row')

  async function assertCurrentProfile(expectedName) {
    const src = new URL('/web/avatar/' + value('avatar'), api).href
    assert.equal(value('name'), expectedName)
    await expect(name).toHaveValue(expectedName)
    await expect(header).toHaveText(expectedName)
    await expect(avatar).toHaveAttribute('src', src)
    await expect(preview).toHaveAttribute('src', src)
    await expect(file).toHaveValue('')
    await expect(save).toBeEnabled()
    await expect(profile.locator('[role=alert]')).toHaveCount(0)
  }

  // F14 is the inverse of F08. The profile response was read before the new session data.
  const originalPhoto = path.join(avatars, value('avatar'))
  const oldRead = await holdResponse(page, /\/profile\.php\?/, { times: 1 })
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await oldRead.ready
    await elsewhere('Sau lần đọc', true)
    await page.evaluate(() => { location.hash = 'profile?id=14' })
    await expect(header).toHaveText('Sau lần đọc')
  } finally {
    await oldRead.release()
  }
  await assertCurrentProfile('Sau lần đọc')
  assert.ok(!fs.existsSync(originalPhoto))
  pass('F14 late initial GET cannot restore a deleted image or an obsolete name')

  await elsewhere('Đồng bộ cùng trang', true)
  await trigger.click()
  await dropdown.getByText('My Profile').click()
  await expect(page).toHaveURL(profileURL)
  await assertCurrentProfile('Đồng bộ cùng trang')
  pass('F16 My Profile with only a changed hash refreshes header, name and avatar together')

  const savedDraft = 'Nội dung đã gửi'
  await name.fill(savedDraft)
  await file.setInputFiles(image())
  const draftUrl = await preview.getAttribute('src')
  const oldWrite = await hold('profile.php', { times: 1 })
  try {
    await save.click()
    await oldWrite.ready
    assert.equal(value('name'), savedDraft)
    await elsewhere('Cập nhật tiếp theo', true)
    await page.evaluate(() => { location.hash = 'profile?id=15' })
    await expect(header).toHaveText('Cập nhật tiếp theo')
  } finally {
    await oldWrite.release()
  }
  await expect(profile.locator('[role=alert]')).toContainText('đã lưu nhưng')
  await expect(profile.locator('.banner--success')).toHaveCount(0)
  await expect(header).toHaveText('Cập nhật tiếp theo')
  await expect(name).toHaveValue(savedDraft)
  await expect(preview).toHaveAttribute('src', draftUrl)
  await expect(save).toBeDisabled()
  await reloadProfile.click()
  await assertCurrentProfile('Cập nhật tiếp theo')
  pass('F14 late POST reconciles through GET, keeps draft and never overwrites a newer session')

  // Lose a successful POST, then supersede it in a different login before the verification GET.
  const priorFile = path.join(avatars, value('avatar'))
  await withFileLock(priorFile, async () => {
    await file.setInputFiles(image())
    assert.equal((await saveProfile(200)).data.avatar_cleanup_pending, true)
    await expect(file).toHaveValue('')
  })
  await page.reload()
  await assertCurrentProfile('Cập nhật tiếp theo')
  assert.ok(!fs.existsSync(priorFile))
  const lockedPhoto = path.join(avatars, value('avatar'))
  await withUnavailableQueue(() => withFileLock(lockedPhoto, async () => {
    let first
    await page.route(api + '/profile.php', async route => {
      first = await json(await route.fetch())
      await route.abort()
    }, { times: 1 })
    await name.fill('Lần ghi mất phản hồi')
    await file.setInputFiles(image())
    const selected = await preview.getAttribute('src')
    await save.click()
    await expect(reloadProfile).toBeVisible()
    assert.equal(first.data.avatar_cleanup_failed, true)
    await elsewhere('Bản hiện tại', true)
    const check = page.waitForResponse(r => r.url().includes('/profile.php?'))
    await reloadProfile.click()
    const { data } = await json(await check)
    assert.equal(data.save_confirmed, false)
    assert.equal(data.save_superseded, true)
    assert.equal(data.avatar_cleanup_failed, true)
    await expect(header).toHaveText('Bản hiện tại')
    await expect(profile.getByText(/đã lưu nhưng/)).toBeVisible()
    await expect(profile.getByText(/quản trị viên/)).toBeVisible()
    await expect(profile.locator('.banner--success')).toHaveCount(0)
    await expect(preview).toHaveAttribute('src', selected)
    await expect(name).toHaveValue('Lần ghi mất phản hồi')
    await expect(save).toBeDisabled()
    await shot('conflict')
    await reloadProfile.click()
    await assertCurrentProfile('Bản hiện tại')
  }))
  pass('F15 superseded lost POST retains selected file and F11 cleanup warning until explicit reload')

  // The No3 path accepts non-breaking spaces. Verify a real avatar-only save byte for byte.
  await logout(page)
  const legacyName = '\u00a0An cũ\u00a0'
  await registerAndActivate('legacy@example.test', legacyName)
  await signIn(page, 'legacy@example.test', initial)
  await page.goto(profileURL)
  await expect(name).toHaveValue(legacyName)
  const legacyHex = () => sql("SELECT HEX(name) FROM users WHERE email='legacy@example.test'")
  const originalHex = legacyHex()
  assert.equal(originalHex, Buffer.from(legacyName).toString('hex').toUpperCase())
  await file.setInputFiles(image())
  const photoOnly = await saveProfile(200)
  assert.equal(photoOnly.data.name, legacyName)
  assert.equal(legacyHex(), originalHex)
  await expect(avatar).toHaveAttribute('src', new URL(photoOnly.data.avatar_url, api).href)
  await page.reload()
  await expect(name).toHaveValue(legacyName)
  assert.equal(await header.textContent(), legacyName)
  await name.fill('\u00a0Tên mới\u00a0')
  await saveProfile(200)
  await expect(name).toHaveValue('Tên mới')
  assert.equal(legacyHex(), Buffer.from('Tên mới').toString('hex').toUpperCase())
  assert.ok(sql('SELECT * FROM admins ORDER BY id') === adminsBefore)
  pass('F17 real No3 name unchanged after avatar-only save and reload, explicit rename normalized')
  await logout(page)
  await signIn(page, email, unicode32)
  await page.goto(profileURL)
  await assertCurrentProfile('Bản hiện tại')
  await name.fill('Bản gửi trước')
  await file.setInputFiles(image())
  const firstDraft = await preview.getAttribute('src')
  const heldSubmission = await hold('profile.php', { times: 1 })
  try {
    await save.click()
    await heldSubmission.ready
    assert.equal(value('name'), 'Bản gửi trước')
    const firstPhoto = path.join(avatars, value('avatar'))
    await elsewhere('Bản mới hơn', true)
    assert.ok(!fs.existsSync(firstPhoto))
    const late = await holdResponse(page, profileSessionUrl, { times: 1 })
    try {
      await page.evaluate(() => { location.hash = 'profile?id=18' })
      await late.ready
      const delivered = page.waitForResponse(profileSessionUrl)
      await heldSubmission.release()
      await expect(profile.getByText(/đã lưu nhưng/)).toBeVisible()
      await expect(header).toHaveText('Bản mới hơn')
      await late.release()
      const session = (await json(await delivered)).data
      assert.equal(session.name, 'Bản mới hơn')
      assert.equal(session.avatar_url, '/web/avatar/' + value('avatar'))
    } finally {
      await late.release()
    }
  } finally {
    await heldSubmission.release()
  }
  await expect(avatar).toHaveAttribute('src', new URL('/web/avatar/' + value('avatar'), api).href)
  await expect(name).toHaveValue('Bản gửi trước')
  await expect(preview).toHaveAttribute('src', firstDraft)
  await expect(profile.locator('.banner--success')).toHaveCount(0)
  await expect(save).toBeDisabled()
  await reloadProfile.click()
  await assertCurrentProfile('Bản mới hơn')
  pass('F18 older POST arrives before pending newer session, preserves draft and current header')

  const beforeShared = path.join(avatars, value('avatar'))
  await withFileLock(beforeShared, async () => {
    await file.setInputFiles(image())
    assert.equal((await saveProfile(200)).data.avatar_cleanup_pending, true)
    await expect(file).toHaveValue('')
  })
  await page.reload()
  await assertCurrentProfile('Bản mới hơn')
  assert.ok(!fs.existsSync(beforeShared))
  const sharedPhoto = path.join(avatars, value('avatar'))
  const secondTab = await context.newPage()
  await secondTab.goto(profileURL)
  await expect(secondTab.locator('#profile-name')).toHaveValue('Bản mới hơn')
  await withUnavailableQueue(() => withFileLock(sharedPhoto, async () => {
    let first
    await page.route(api + '/profile.php', async route => {
      first = await json(await route.fetch())
      await route.abort()
    }, { times: 1 })
    await file.setInputFiles(image())
    const selected = await preview.getAttribute('src')
    await save.click()
    await expect(reloadProfile).toBeVisible()
    assert.equal(first.data.avatar_cleanup_failed, true)
    await secondTab.locator('#profile-name').fill('Tên ở tab hai')
    const secondPost = secondTab.waitForResponse(r => r.url() === api + '/profile.php' && r.request().method() === 'POST')
    await secondTab.locator('.profile-page form').first().locator('button[type=submit]').click()
    const second = (await json(await secondPost)).data
    assert.equal(second.avatar_url, first.data.avatar_url)
    assert.ok(!second.avatar_cleanup_failed)
    const checked = page.waitForResponse(r => r.url().includes('/profile.php?'))
    await reloadProfile.click()
    const latest = (await json(await checked)).data
    assert.equal(latest.save_confirmed, false)
    assert.equal(latest.save_superseded, true)
    assert.equal(latest.avatar_cleanup_failed, true)
    await expect(header).toHaveText('Tên ở tab hai')
    await expect(profile.getByText(/đã lưu nhưng/)).toBeVisible()
    await expect(profile.getByText(/quản trị viên/)).toBeVisible()
    await expect(profile.locator('.banner--success')).toHaveCount(0)
    await expect(preview).toHaveAttribute('src', selected)
    await expect(save).toBeDisabled()
    await reloadProfile.click()
    await assertCurrentProfile('Tên ở tab hai')
  }))
  await secondTab.close()
  assert.ok(fs.existsSync(sharedPhoto))
  pass('F19 same-login tab save preserves the lost POST cleanup warning only for its own receipt')

  // F20: hold the read-back after it confirmed A. A second session check sees B first.
  const firstSession = await holdResponse(page, profileSessionUrl)
  try {
    await page.evaluate(() => { location.hash = 'profile?id=76' })
    await firstSession.ready
    await name.fill('Bản A')
    await file.setInputFiles(image())
    const submittedPreview = await preview.getAttribute('src')
    const heldPost = await hold('profile.php')
    try {
      await save.click()
      await heldPost.ready
      const photoA = path.join(avatars, value('avatar'))
      const firstDelivery = page.waitForResponse(profileSessionUrl)
      await firstSession.release()
      await json(await firstDelivery)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const heldCheck = await holdResponse(page, /\/profile\.php\?/)
      try {
        await heldPost.release()
        await heldCheck.ready
        await elsewhere('Bản B', true)
        assert.ok(!fs.existsSync(photoA))
        const lastSession = await holdResponse(page, profileSessionUrl)
        try {
          await page.evaluate(() => { location.hash = 'profile?id=77' })
          await lastSession.ready
          await heldCheck.release()
          await expect(profile.getByText(/Chưa xác nhận/)).toBeVisible()
          await expect(profile.locator('.banner--success')).toHaveCount(0)
        } finally {
          await lastSession.release()
        }
      } finally {
        await heldCheck.release()
      }
    } finally {
      await heldPost.release()
    }
    await expect(header).toHaveText('Bản B')
    await expect(avatar).toHaveAttribute('src', new URL('/web/avatar/' + value('avatar'), api).href)
    await expect(name).toHaveValue('Bản A')
    await expect(preview).toHaveAttribute('src', submittedPreview)
    await expect(save).toBeDisabled()
    await reloadProfile.click()
    await expect(profile.getByText(/đã lưu nhưng/)).toBeVisible()
    await expect(profile.locator('.banner--success')).toHaveCount(0)
    await reloadProfile.click()
    await assertCurrentProfile('Bản B')
  } finally {
    await firstSession.release()
  }
  pass('F20 a newer session during reconciliation wins, no false success or lost preview')

  const currentMarker = (await get(req, 'session.php')).data.session_marker
  for (const separator of ['\n', '\r\n', '\r']) {
    // At exactly 50 characters, adding CR to LF on the wire must not break validation.
    const prefix = 'Đ'.repeat(46 - separator.length)
    const stored = prefix + separator + 'Minh'
    const raw = '\u00a0' + stored + '\u00a0'
    const seeded = await post(req, 'profile.php', { session_marker: currentMarker, name: raw }, 200)
    assert.equal(seeded.data.name, stored)
    await page.reload()
    await expect(name).toHaveValue(prefix + 'Minh')
    await file.setInputFiles(image())
    assert.equal((await saveProfile(200)).data.name, stored)
    await expect(file).toHaveValue('')
    assert.equal(value('HEX(name)'), Buffer.from(stored).toString('hex').toUpperCase())
    await name.fill('Tên hợp lệ mới')
    await saveProfile(200)
    await assertCurrentProfile('Tên hợp lệ mới')
  }
  await page.reload()
  await assertCurrentProfile('Tên hợp lệ mới')
  pass('F21 LF, CRLF and CR survive avatar-only saves and permit a real rename')

  await post(req, 'profile.php', { session_marker: currentMarker, name: 'An\nMinh' }, 200)
  await page.reload()
  await expect(name).toHaveValue('AnMinh')
  await name.fill('Tên nháp')
  await elsewhere('An\r\nMinh')
  const actualConflict = await saveProfile(409)
  assert.equal(actualConflict.errors.reason, 'profile_conflict')
  assert.equal(value('HEX(name)'), Buffer.from('An\r\nMinh').toString('hex').toUpperCase())
  await expect(name).toHaveValue('Tên nháp')
  pass('F21 a concurrent change from LF to CRLF still conflicts and preserves the draft')

  // F22: delay the outbound request separately from its response.
  await page.reload()
  await expect(save).toBeEnabled()
  await name.fill('Tên đã lưu A')
  await file.setInputFiles(image())
  const localPreview = await preview.getAttribute('src')
  const slowPost = await hold('profile.php')
  const slowProof = await holdResponse(page, /\/profile\.php\?/)
  const slowSession = await holdResponse(page, profileSessionUrl)
  const startFetch = Promise.withResolvers()
  const delayRequest = async route => {
    await startFetch.promise
    await route.fallback()
  }
  await page.route(profileSessionUrl, delayRequest)
  try {
    await save.click()
    await slowPost.ready
    const savedPhoto = path.join(avatars, value('avatar'))
    const started = page.waitForRequest(profileSessionUrl)
    await page.evaluate(() => { location.hash = 'profile?id=22' })
    await started
    await slowPost.release()
    await slowProof.ready
    await elsewhere('Tên mới B', true)
    assert.ok(!fs.existsSync(savedPhoto))
    startFetch.resolve()
    await slowSession.ready
    const proofResponse = page.waitForResponse(r => r.url().includes('/profile.php?'))
    await slowProof.release()
    const proof = (await json(await proofResponse)).data
    assert.equal(proof.save_confirmed, true)
    assert.equal(proof.session_checked, false)
    await expect(profile.getByText(/Chưa xác nhận/)).toBeVisible()
    await expect(profile.locator('.banner--success')).toHaveCount(0)
    const actualResponse = page.waitForResponse(profileSessionUrl)
    await slowSession.release()
    const actual = (await json(await actualResponse)).data
    assert.equal(actual.name, 'Tên mới B')
    assert.equal(actual.avatar_url, '/web/avatar/' + value('avatar'))
    await expect(header).toHaveText('Tên mới B')
    await expect(avatar).toHaveAttribute('src', new URL(actual.avatar_url, api).href)
    await expect(name).toHaveValue('Tên đã lưu A')
    await expect(preview).toHaveAttribute('src', localPreview)
    await expect(save).toBeDisabled()
  } finally {
    startFetch.resolve()
    await slowPost.release()
    await slowProof.release()
    await slowSession.release()
    await page.unroute(profileSessionUrl, delayRequest)
  }
  await reloadProfile.click()
  await expect(profile.getByText(/đã lưu nhưng/)).toBeVisible()
  await reloadProfile.click()
  await assertCurrentProfile('Tên mới B')
  pass('F22 PHP reads the session after the confirmation GET, no stale success or deleted avatar')

  for (const withPhoto of [false, true]) {
    const prevFile = path.join(avatars, value('avatar'))
    const remote = withPhoto ? 'Đổi tên và ảnh' : 'Tên khác'
    await name.fill('Nháp cục bộ')
    if (withPhoto) await file.setInputFiles(image())
    const priorPreview = await preview.getAttribute('src')
    await elsewhere(remote, true)
    assert.equal((await saveProfile(409)).errors.reason, 'profile_conflict')
    await expect(reloadProfile).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(header).toHaveText(remote)
    await expect(name).toHaveValue('Nháp cục bộ')
    await expect(reloadProfile).toBeEnabled()
    await expect(save).toBeDisabled()
    assert.ok(!fs.existsSync(prevFile))
    const source = new URL('/web/avatar/' + value('avatar'), api).href
    await expect(avatar).toHaveAttribute('src', source)
    await expect(preview).toHaveAttribute('src', withPhoto ? priorPreview : source)
    if (withPhoto) await expect(file).not.toHaveValue('')
    else await expect(file).toHaveValue('')
    await reloadProfile.click()
    await assertCurrentProfile(remote)
  }
  pass('F23 focus after 409 updates a clean avatar and preserves a selected file and draft')

  await require('./no46-matrix.cjs')({
    page, api, avatars, value, json, elsewhere, image, saveProfile, assertCurrentProfile,
    profile, header, avatar, name, file, preview, save, reloadProfile,
  })
  await secondLogin.close()
  // F29: neither the old nor the new file may be discarded on an ambiguous COMMIT.
  for (const outcome of ['committed', 'rolled-back', 'shared']) {
    const committed = outcome !== 'rolled-back'
    const shared = outcome === 'shared'
    const old = value('avatar')
    assert.match(old, /^av_\w+\.png$/)
    if (shared) {
      sql("INSERT INTO users (email, name, password, avatar) SELECT 'shared29@example.test', 'Shared', password, avatar" + owner)
    }
    const before = disk()
    const row = value('*')
    const nextName = 'Commit ' + outcome
    const saveId = 'receipt-' + outcome
    const failure = await withCommitFault(committed, () => post(req, 'profile.php', {
      session_marker: currentMarker, name: nextName, avatar: image(), save_id: saveId,
    }, 500, true))
    assert.doesNotMatch(JSON.stringify(failure), /no46-commit-unknown|PDOException|SQLSTATE/)
    const added = disk().filter(f => !before.includes(f))
    assert.equal(added.length, 1)
    const [fresh] = added
    assert.deepEqual(disk(), [...before, fresh].sort())
    assert.equal(value('avatar'), committed ? fresh : old)
    if (committed) assert.equal(value('name'), nextName)
    else assert.ok(value('*') === row)
    assert.deepEqual(pendingAvatars(), [old + '.pending', fresh + '.pending'].sort())

    const read = await get(req, 'profile.php?' + new URLSearchParams({
      session_marker: currentMarker, save_id: saveId,
    }))
    assert.equal(read.data.save_confirmed, false)
    assert.equal(read.data.avatar_url, '/web/avatar/' + value('avatar'))
    assert.equal(read.data.name, value('name'))
    const kept = committed ? before.filter(f => shared || f !== old).concat(fresh) : before
    assert.deepEqual(disk(), kept.sort())
    assert.deepEqual(pendingAvatars(), [])
    if (shared) assert.equal(sql("SELECT avatar FROM users WHERE email='shared29@example.test'"), old)
  }
  pass('F29 unknown COMMIT: committed, rolled back and shared avatar reconciled on next GET')
  // F30: exercise the actual Vue form, including the explicit check and retry.
  for (const fields of ['name', 'photo', 'both']) {
    for (const committed of [false, true]) {
      const photo = fields !== 'name'
      const rename = fields !== 'photo'
      const oldName = value('name')
      const oldPhoto = value('avatar')
      const draft = rename ? 'Draft ' + fields + ' ' + Number(committed) : oldName
      await page.reload()
      await expect(name).toHaveValue(oldName)
      if (rename) await name.fill(draft)
      if (photo) await file.setInputFiles(image())
      const selected = await preview.getAttribute('src')
      let writes = 0
      const countPost = r => {
        if (r.url() === api + '/profile.php' && r.method() === 'POST') writes++
      }
      page.on('request', countPost)
      try {
        const failure = await withCommitFault(committed, () => saveProfile(500))
        assert.equal(failure.errors.reason, 'profile_commit_unknown')
        await expect(reloadProfile).toBeVisible()
        await expect(save).toBeDisabled()
        await expect(name).toBeDisabled()
        await expect(file).toBeDisabled()
        await expect(name).toHaveValue(draft)
        await expect(preview).toHaveAttribute('src', selected)
        await expect(profile.locator('.banner--success')).toHaveCount(0)
        const checked = page.waitForResponse(r => r.url().startsWith(api + '/profile.php?') &&
          new URL(r.url()).searchParams.has('save_id'))
        await reloadProfile.click()
        assert.equal((await json(await checked)).data.save_confirmed, false)
        await expect(name).toBeEnabled()
        assert.equal(value('name'), committed ? draft : oldName)
        assert.equal(value('avatar') !== oldPhoto, committed && photo)
        await expect(header).toHaveText(value('name'))
        await expect(avatar).toHaveAttribute('src', new URL('/web/avatar/' + value('avatar'), api).href)
        await expect(profile.locator('.banner--success')).toHaveCount(0)
        await expect(name).toHaveValue(draft)
        if (photo) {
          await expect(file).not.toHaveValue('')
          await expect(preview).toHaveAttribute('src', selected)
        }
        assert.equal(writes, 1)
        if (!committed) {
          await expect(save).toBeEnabled()
          await saveProfile(200)
          await expect(profile.locator('.banner--success')).toBeVisible()
        } else if (photo) {
          await expect(save).toBeDisabled()
          await reloadProfile.click()
        } else {
          await expect(save).toBeEnabled()
          await page.reload()
        }
        await assertCurrentProfile(draft)
        assert.equal(writes, committed ? 1 : 2)
        assert.deepEqual(pendingAvatars(), [])
      } finally {
        page.off('request', countPost)
      }
      pass('F30 Vue ' + fields + (committed ? ' committed' : ' rolled back'))
    }
  }
  console.log(count, 'groups passed')
}

isolated(acceptance).catch(error => {
  // Do not print URLs, cookies, mail or database rows from a failed assertion.
  console.error('No5 failed:', error.name, error.code || '', error.stack?.split('\n').filter(s => /^ +at .*no46/.test(s)))
  process.exitCode = 1
})
