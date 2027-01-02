import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { compileScript, parse, compileTemplate } from '@vue/compiler-sfc'
import { createRenderer, h, nextTick } from 'vue'
import { ApiError, createApiClient } from '../src/services/api.js'

globalThis.Document ??= class TestDocument {}
globalThis.ShadowRoot ??= class TestShadowRoot {}

test('Profile API gửi marker, cookie, CSRF và chỉ các trường hồ sơ cho endpoint tương ứng', async () => {
  const calls = []
  const client = createApiClient({ fetcher(url, request) {
    calls.push({ url, request })
    return Response.json({ success: true, code: 200, message: 'OK', data: {}, errors: {} })
  } })
  await client.getProfile({ sessionMarker: 'marker-1', saveId: 'check-1' })
  await client.updateProfile({ name: 'An', originalName: 'Cũ', saveId: 'check-1', originalAvatarUrl: null, avatarFile: new Blob(['image']), sessionMarker: 'marker-1' }, { csrfToken: 'csrf-1' })
  await client.updateProfile({ name: 'An', removeAvatar: true, sessionMarker: 'marker-1' }, { csrfToken: 'csrf-1' })
  await client.changeProfilePassword({ currentPassword: 'Old12345', newPassword: 'New12345',
    passwordConfirm: 'New12345', sessionMarker: 'marker-1' }, { csrfToken: 'csrf-2' })

  assert.equal(calls[0].url.pathname, '/app/controller/profile.php')
  assert.equal(calls[0].url.searchParams.get('session_marker'), 'marker-1')
  assert.equal(calls[0].url.searchParams.get('save_id'), 'check-1')
  assert.equal(calls[1].request.body.get('save_id'), 'check-1')
  assert.equal(calls[0].request.credentials, 'include')
  assert.equal(calls[1].request.method, 'POST')
  assert.equal(calls[1].request.headers.get('x-csrf-token'), 'csrf-1')
  assert.equal(calls[1].request.body.get('name'), 'An')
  assert.equal(calls[1].request.body.get('original_name'), 'Cũ')
  assert.equal(calls[1].request.body.get('original_avatar_url'), '')
  assert.equal(calls[1].request.body.get('session_marker'), 'marker-1')
  assert.deepEqual([...calls[2].request.body.keys()], ['name', 'session_marker'])
  assert.equal(calls[3].url.pathname, '/app/controller/profile-password.php')
  assert.equal(calls[3].request.headers.get('x-csrf-token'), 'csrf-2')
  assert.deepEqual(JSON.parse(calls[3].request.body), {
    current_password: 'Old12345', new_password: 'New12345', password_confirm: 'New12345', session_marker: 'marker-1',
  })
})

test('Profile API giữ nguyên errors.reason từ phản hồi lỗi HTTP', async () => {
  const client = createApiClient({ fetcher: async () => Response.json({
    success: false, code: 500, message: 'Unknown', data: null, errors: { reason: 'password_commit_unknown' },
  }, { status: 500 }) })
  await assert.rejects(client.changeProfilePassword({ currentPassword: 'x', newPassword: 'y',
    passwordConfirm: 'y', sessionMarker: 'marker-1' }), error => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.errors.reason, 'password_commit_unknown')
    return true
  })
})

test('No5 F21 multipart giữ tên gốc chính xác khi trình duyệt chuyển xuống dòng thành CRLF', async () => {
  const client = createApiClient({ async fetcher(url, request) {
    const wire = await new Response(request.body).formData()
    assert.equal(wire.get('original_name'), 'An\r\nMinh')
    assert.equal(JSON.parse(wire.get('original_name_json')), 'An\nMinh')
    assert.equal(wire.get('name'), 'Tên mới')
    return Response.json({ success: true, code: 200, message: 'OK', data: {}, errors: {} })
  } })
  await client.updateProfile({ originalName: 'An\nMinh', name: 'Tên mới', sessionMarker: 'marker-1' }, { csrfToken: 'csrf-1' })
})

function deferred() {
  let resolve
  let reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

async function flush() {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
}

function hostElement(type, text = '') {
  return {
    type, text, props: {}, children: [], parent: null, value: '', listeners: {},
    addEventListener(name, callback) { this.listeners[name] = callback },
    removeEventListener(name) { delete this.listeners[name] },
    getRootNode() { return this },
  }
}

function makeRenderer() {
  return createRenderer({
    createElement: type => hostElement(type),
    createText: text => hostElement('#text', text),
    createComment: text => hostElement('#comment', text),
    setText(node, text) { node.text = text },
    setElementText(node, text) { node.text = text; node.children = [] },
    patchProp(node, key, _old, value) {
      node.props[key] = value
      if (key === 'value') node.value = value
    },
    parentNode: node => node.parent,
    nextSibling(node) {
      if (!node.parent) return null
      return node.parent.children[node.parent.children.indexOf(node) + 1] || null
    },
    insert(node, parent, anchor = null) {
      if (node.parent) {
        const old = node.parent.children.indexOf(node)
        if (old >= 0) node.parent.children.splice(old, 1)
      }
      node.parent = parent
      const index = anchor ? parent.children.indexOf(anchor) : -1
      if (index < 0) parent.children.push(node)
      else parent.children.splice(index, 0, node)
    },
    remove(node) {
      if (!node.parent) return
      const index = node.parent.children.indexOf(node)
      if (index >= 0) node.parent.children.splice(index, 1)
      node.parent = null
    },
  })
}

function findNode(root, predicate) {
  if (predicate(root)) return root
  for (const child of root.children) {
    const found = findNode(child, predicate)
    if (found) return found
  }
  return null
}

async function loadProfileComponent(api) {
  const filename = new URL('../src/components/Profile.vue', import.meta.url)
  const source = await readFile(filename, 'utf8')
  const { descriptor } = parse(source, { filename: filename.pathname })
  const compiled = compileScript(descriptor, { id: 'profile-mount-test', inlineTemplate: true }).content
    .replace(/^import \{([^}]+)\} from ["']vue["']\s*/gm, (_all, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = __deps.vue\n`)
    .replace(/^import \{([^}]+)\} from ["']\.\.\/services\/api\.js["']\s*/m, 'const {$1} = __deps.apiModule\n')
    .replace(/^export default /m, 'return ')
  assert.deepEqual(compiled.split('\n').filter(line => line.startsWith('import ')), [])
  return new Function('__deps', compiled)({
    vue: await import('vue'),
    apiModule: { ApiError, resolveBackendAssetUrl: () => null, api },
  })
}

async function mountProfile(api, sessionMarker = 'marker-1') {
  const component = await loadProfileComponent(api)
  const emitted = []
  const root = hostElement('root')
  const renderer = makeRenderer()
  const app = renderer.createApp({
    render: () => h(component, {
      sessionMarker,
      onProfileUpdated: value => emitted.push(['profile-updated', value]),
      onSessionChanged: () => emitted.push(['session-changed']),
      onAccessDenied: (...args) => emitted.push(['access-denied', ...args]),
    }),
  })
  app.mount(root)
  return { app, root, emitted }
}

function findById(root, id) {
  return findNode(root, node => node.props?.id === id)
}

function formFor(root, heading) {
  const title = findNode(root, node => node.type === 'h2' && node.text === heading)
  assert.ok(title, `missing heading ${heading}`)
  return title.parent.children.find(node => node.type === 'form')
}

test('Profile.vue mounts, loads, saves, resets avatar input, and changes password with separate form feedback', async () => {
  const loadGate = deferred()
  const saveGate = deferred()
  const passwordGate = deferred()
  const calls = []
  const fakeApi = {
    getProfile: ({ sessionMarker }) => { calls.push(['get', sessionMarker]); return loadGate.promise },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: args => { calls.push(['profile', args]); return saveGate.promise },
    changeProfilePassword: args => { calls.push(['password', args]); return passwordGate.promise },
  }
  const mounted = await mountProfile(fakeApi)
  assert.ok(findNode(mounted.root, node => node.type === 'p' && node.text === 'Đang tải hồ sơ…'))
  loadGate.resolve({ data: { email: 'an@example.test', name: 'An', avatar_url: null, session_marker: 'marker-1' } })
  await flush()
  assert.equal(findNode(mounted.root, node => node.type === 'h1')?.text, 'Hồ sơ cá nhân')
  assert.equal(findById(mounted.root, 'profile-name').value, 'An')

  const fileInput = findById(mounted.root, 'profile-avatar')
  fileInput.value = 'C:\\fakepath\\profile.png'
  fileInput.props.onChange({ target: { files: [new Blob(['image'], { type: 'image/png' })] } })
  await flush()
  assert.notEqual(fileInput.value, '')
  assert.ok(findNode(mounted.root, node => node.text === 'an@example.test' && node.type !== 'input'))
  assert.ok(!findNode(mounted.root, node => node.type === 'input' && node.props.type === 'checkbox'))
  const profileForm = formFor(mounted.root, 'Thông tin cá nhân')
  profileForm.props.onSubmit({ preventDefault() {} })
  await flush()
  assert.ok(calls.some(([kind]) => kind === 'profile'))
  assert.equal(findNode(mounted.root, node => node.type === 'button' && node.text === 'Đổi mật khẩu').props.disabled, true)
  saveGate.resolve({ message: 'Đã cập nhật hồ sơ.', data: { name: 'An Mới', avatar_url: '/web/avatar/new.png', session_marker: 'marker-1' } })
  await flush()
  assert.equal(fileInput.value, '')
  assert.equal(findById(mounted.root, 'profile-name').value, 'An Mới')
  assert.deepEqual(mounted.emitted.at(-1), ['profile-updated', { name: 'An Mới', avatar_url: '/web/avatar/new.png' }])
  assert.ok(findNode(mounted.root, node => node.type === 'p' && node.text === 'Đã cập nhật hồ sơ.'))

  const current = findById(mounted.root, 'current-password')
  const next = findById(mounted.root, 'new-password')
  const confirm = findById(mounted.root, 'password-confirm')
  current.props['onUpdate:modelValue']('OldPassword1')
  next.props['onUpdate:modelValue']('NewPassword1')
  confirm.props['onUpdate:modelValue']('NewPassword1')
  formFor(mounted.root, 'Đổi mật khẩu').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.ok(calls.some(([kind]) => kind === 'password'))
  assert.ok([current, next, confirm].every(field => field.props.disabled))
  assert.ok(findNode(profileForm, node => node.type === 'button').props.disabled)
  passwordGate.resolve({ message: 'Đã đổi mật khẩu.', data: { session_version: 2, session_marker: 'marker-1' } })
  await flush()
  assert.ok(findNode(mounted.root, node => node.type === 'p' && node.text === 'Đã đổi mật khẩu.'))
  assert.deepEqual([current.value, next.value, confirm.value], ['', '', ''])
  mounted.app.unmount()
})

test('Password COMMIT unknown clears all fields, explains re-login, and blocks duplicate POST', async t => {
  let posts = 0
  const { root, app } = await mountProfile({
    getProfile: async () => ({ data: loaded }),
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    changeProfilePassword: async () => {
      posts++
      throw new ApiError('http', { status: 500, message: 'unknown', errors: { reason: 'password_commit_unknown' } })
    },
  })
  t.after(() => app.unmount())
  await flush()
  const fields = ['current-password', 'new-password', 'password-confirm'].map(findById.bind(null, root))
  fields.forEach((field, index) => field.props['onUpdate:modelValue'](['OldPassword1', 'NewPassword1', 'NewPassword1'][index]))
  const form = formFor(root, 'Đổi mật khẩu')
  submit(form)
  await flush()
  assert.equal(posts, 1)
  assert.deepEqual(fields.map(field => field.value), ['', '', ''])
  assert.match(findNode(root, node => node.props?.role === 'alert')?.text || '', /đăng nhập lại để kiểm tra/i)
  assert.equal(findNode(form, node => node.type === 'button').props.disabled, true)
  submit(form)
  await flush()
  assert.equal(posts, 1)
})

test('Profile.vue reports stale session and access-denied errors without applying stale profile data', async () => {
  const stale = await mountProfile({
    getProfile: async () => ({ data: { name: 'Stale', avatar_url: null, session_marker: 'other-marker' } }),
  })
  await flush()
  assert.deepEqual(stale.emitted, [['session-changed']])
  stale.app.unmount()

  const denied = await mountProfile({
    getProfile: async () => { throw new ApiError('http', { status: 403, message: 'Không có quyền', errors: { reason: 'wrong_role' } }) },
  })
  await flush()
  assert.equal(denied.emitted[0][0], 'access-denied')
  assert.equal(denied.emitted[0][2], 'wrong_role')
  denied.app.unmount()
})

test('Profile.vue biên dịch được và hiển thị form hồ sơ, avatar, mật khẩu cùng thông báo truy cập', async () => {
  const filename = new URL('../src/components/Profile.vue', import.meta.url)
  const source = await readFile(filename, 'utf8')
  const { descriptor, errors } = parse(source, { filename: filename.pathname })
  assert.deepEqual(errors, [])
  assert.ok(descriptor.scriptSetup)
  const compiled = compileTemplate({ source: descriptor.template.content, filename: filename.pathname, id: 'profile-test' })
  assert.deepEqual(compiled.errors, [])
  assert.match(compiled.code, /Hồ sơ cá nhân/)
  assert.match(compiled.code, /Ảnh đại diện/)
  assert.match(compiled.code, /Đổi mật khẩu/)
  assert.match(compiled.code, /role/)
})

const loaded = { email: 'an@example.test', name: 'An', avatar_url: null, session_marker: 'marker-1' }
const submit = form => form.props.onSubmit({ preventDefault() {} })

test('GET lỗi không mở form trống, Thử lại tải đúng hồ sơ', async t => {
  let attempts = 0
  const { root, app } = await mountProfile({
    async getProfile() {
      if (++attempts === 1) throw new Error('offline')
      return { data: loaded }
    },
  })
  t.after(() => app.unmount())
  await flush()
  assert.ok(!findById(root, 'profile-name'))
  findNode(root, node => node.text === 'Thử lại').props.onClick()
  await flush()
  assert.equal(attempts, 2)
  assert.equal(findById(root, 'profile-name').value, 'An')
})

test('chặn gửi chồng từ lúc chờ CSRF, lỗi 422 giữ tệp để sửa và gửi lại', async t => {
  const csrf = deferred()
  const save = deferred()
  let requests = 0
  const { root, app, emitted } = await mountProfile({
    getProfile: async () => ({ data: loaded }),
    getCsrfToken() { requests++; return csrf.promise },
    updateProfile: () => save.promise,
  })
  t.after(() => app.unmount())
  await flush()
  const name = findById(root, 'profile-name')
  const avatar = findById(root, 'profile-avatar')
  avatar.value = 'keep.png'
  avatar.props.onChange({ target: { files: [new Blob(['image'])] } })
  const form = formFor(root, 'Thông tin cá nhân')
  submit(form)
  submit(form)
  submit(formFor(root, 'Đổi mật khẩu'))
  await flush()
  assert.equal(requests, 1)
  assert.equal(name.props.disabled, true)
  csrf.resolve({ data: { csrf_token: 'csrf' } })
  await flush()
  assert.equal(avatar.props.disabled, true)
  save.reject(new ApiError('http', { status: 422, message: 'Lỗi', errors: { name: 'Không nhập quá 50 ký tự.' } }))
  await flush()
  assert.ok(findNode(form, node => node.text === 'Không nhập quá 50 ký tự.'))
  assert.equal(avatar.value, 'keep.png')
  assert.equal(name.props.disabled, false)
  assert.deepEqual(emitted, [])
})

test('phản hồi lưu thiếu dữ liệu không cập nhật header hoặc báo thành công', async t => {
  const { app, root, emitted } = await mountProfile({
    getProfile: async () => ({ data: loaded }),
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async () => ({ message: 'Đã cập nhật hồ sơ.', data: { session_marker: 'marker-1' } }),
  })
  t.after(() => app.unmount())
  await flush()
  submit(formFor(root, 'Thông tin cá nhân'))
  await flush()
  assert.deepEqual(emitted, [])
  assert.ok(findNode(root, node => node.props?.role === 'alert'))
  assert.ok(!findNode(root, node => node.text === 'Đã cập nhật hồ sơ.'))
})

for (const phase of ['getProfile', 'getCsrfToken', 'updateProfile', 'changeProfilePassword']) {
  test(`No5 hết thời gian chờ ${phase}, cho phép phục hồi và không gửi lại ngầm`, async t => {
    let timer
    t.mock.method(AbortSignal, 'timeout', duration => {
      assert.ok(duration > 0 && duration <= 15000)
      timer = new AbortController()
      return timer.signal
    })
    let attempts = 0
    const api = {
      getProfile: async () => ({ data: loaded }),
      getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
      [phase](...args) {
        attempts++
        const { signal } = args.at(-1)
        return new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        })
      },
    }
    const { root, app, emitted } = await mountProfile(api)
    t.after(() => app.unmount())
    await flush()
    if (phase !== 'getProfile') {
      const password = phase === 'changeProfilePassword'
      if (password) findById(root, 'current-password').props['onUpdate:modelValue']('example')
      submit(formFor(root, password ? 'Đổi mật khẩu' : 'Thông tin cá nhân'))
      await flush()
    }
    timer.abort(new DOMException('Timeout', 'TimeoutError'))
    await flush()
    assert.equal(attempts, 1)
    assert.deepEqual(emitted, [])
    assert.ok(findNode(root, node => node.props?.role === 'alert'))
    assert.ok(!findNode(root, node => node.props?.role === 'status'))
    if (phase === 'getProfile' || phase === 'updateProfile') {
      const retry = phase === 'getProfile' ? 'Thử lại' : 'Tải lại hồ sơ'
      api.getProfile = async () => ({ data: { ...loaded, name: 'Tên đã lưu' } })
      findNode(root, node => node.text === retry).props.onClick()
      await flush()
      assert.equal(findById(root, 'profile-name').value, 'Tên đã lưu')
    }
    assert.equal(attempts, 1)
    assert.equal(findById(root, 'current-password').value, '')
    for (const text of ['Lưu hồ sơ', 'Đổi mật khẩu']) {
      assert.equal(findNode(root, node => node.type === 'button' && node.text === text).props.disabled, false)
    }
  })
}

test('No5 giữ nháp và tệp qua POST không tới máy chủ, GET lỗi và lần kiểm tra lại', async t => {
  let reads = 0
  let saveId
  const data = { ...loaded }
  const sent = []
  const { app, root } = await mountProfile({
    getProfile: async options => {
      if (++reads === 1) return { data }
      assert.ok(saveId && options.saveId === saveId)
      if (reads === 2) throw new Error('offline')
      return { data: { ...data, save_confirmed: false } }
    },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async args => {
      saveId = args.saveId
      sent.push(args)
      throw new Error('offline')
    },
  })
  t.after(() => app.unmount())
  await flush()
  const file = new Blob(['image'])
  const input = findById(root, 'profile-avatar')
  input.value = 'keep.png'
  input.props.onChange({ target: { files: [file] } })
  findById(root, 'profile-name').props['onUpdate:modelValue']('Nháp mới')
  submit(formFor(root, 'Thông tin cá nhân'))
  await flush()
  for (let i = 0; i < 2; i++) {
    findNode(root, node => node.text === 'Tải lại hồ sơ').props.onClick()
    await flush()
    assert.equal(findById(root, 'profile-name')?.value, 'Nháp mới')
    assert.equal(findById(root, 'profile-avatar')?.value, 'keep.png')
    assert.ok(findNode(root, node => node.type === 'img' && node.props.src.startsWith('blob:')))
    assert.equal(sent.length, 1)
  }
  submit(formFor(root, 'Thông tin cá nhân'))
  await flush()
  assert.equal(sent.length, 2)
  assert.equal(sent[1].avatarFile, file)
  assert.notEqual(sent[0].saveId, sent[1].saveId)
})

test('No5 ảnh đã lưu nhưng không tạo được dấu dọn tệp, không hứa thử lại', async t => {
  const { app, root } = await mountProfile({
    getProfile: async () => ({ data: loaded }),
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async () => ({
      data: { ...loaded, avatar_url: '/web/avatar/new.png', avatar_cleanup_failed: true },
      message: 'Đã cập nhật hồ sơ.',
    }),
  })
  t.after(() => app.unmount())
  await flush()
  submit(formFor(root, 'Thông tin cá nhân'))
  await flush()
  assert.ok(findNode(root, node => node.text === 'Đã cập nhật hồ sơ.'))
  assert.ok(findNode(root, node => node.props?.role === 'alert' && node.text.includes('quản trị viên')))
  assert.ok(!findNode(root, node => node.text?.includes('thử dọn lại')))
})

test('No5 đối chiếu sau lỗi mạng không gán lần lưu khác cho nháp đang mở', async t => {
  let postedId
  const { root, app } = await mountProfile({
    getProfile: async ({ saveId }) => saveId
      ? { data: { ...loaded, name: 'Tên tab khác', avatar_url: '/web/avatar/different.png', save_confirmed: false } }
      : { data: loaded },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async ({ saveId }) => {
      postedId = saveId
      throw new Error('offline')
    },
  })
  t.after(() => app.unmount())
  await flush()
  const name = findById(root, 'profile-name')
  name.props['onUpdate:modelValue']('Tên nháp')
  const file = findById(root, 'profile-avatar')
  file.value = 'draft.png'
  file.props.onChange({ target: { files: [new Blob(['image'])] } })
  submit(formFor(root, 'Thông tin cá nhân'))
  await flush()
  assert.ok(postedId)
  findNode(root, node => node.text === 'Tải lại hồ sơ').props.onClick()
  await flush()
  assert.equal(name.value, 'Tên nháp')
  assert.equal(file.value, 'draft.png')
  assert.ok(findNode(root, node => node.props?.role === 'alert' && node.text.includes('ở nơi khác')))
  assert.equal(findNode(root, node => node.text === 'Lưu hồ sơ').props.disabled, true)
})

test('No5 F15 lần ghi đã bị thay thế giữ nháp và cảnh báo dọn ảnh đến khi chủ động tải lại', async t => {
  let writes = 0
  const latest = { ...loaded, name: 'Tên mới hơn', avatar_url: '/web/avatar/latest.png' }
  const { root, app } = await mountProfile({
    getProfile: async ({ saveId }) => saveId
      ? { data: { ...latest, save_confirmed: false, save_superseded: true, avatar_cleanup_failed: true } }
      : { data: writes ? latest : loaded },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async () => { writes++; throw new Error('offline') },
  })
  t.after(() => app.unmount())
  await flush()
  const name = findById(root, 'profile-name')
  const file = findById(root, 'profile-avatar')
  name.props['onUpdate:modelValue']('Bản gửi')
  file.value = 'first.png'
  file.props.onChange({ target: { files: [new Blob(['image'])] } })
  submit(formFor(root, 'Thông tin cá nhân'))
  await flush()
  const reload = () => findNode(root, node => node.text === 'Tải lại hồ sơ').props.onClick()
  await reload()
  await flush()
  assert.equal(name.value, 'Bản gửi')
  assert.equal(file.value, 'first.png')
  assert.ok(findNode(root, n => n.props?.role === 'alert' && n.text.includes('đã lưu')))
  assert.ok(findNode(root, n => n.props?.role === 'alert' && n.text.includes('quản trị viên')))
  assert.ok(!findNode(root, n => n.text === 'Đã cập nhật hồ sơ.'))
  await reload()
  await flush()
  assert.equal(name.value, latest.name)
  assert.equal(file.value, '')
  assert.equal(writes, 1)
})
