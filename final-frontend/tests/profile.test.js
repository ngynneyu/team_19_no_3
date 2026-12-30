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
  await client.getProfile({ sessionMarker: 'marker-1' })
  await client.updateProfile({ name: 'An', avatarFile: new Blob(['image']), sessionMarker: 'marker-1' }, { csrfToken: 'csrf-1' })
  await client.updateProfile({ name: 'An', removeAvatar: true, sessionMarker: 'marker-1' }, { csrfToken: 'csrf-1' })
  await client.changeProfilePassword({ currentPassword: 'Old12345', newPassword: 'New12345',
    passwordConfirm: 'New12345', sessionMarker: 'marker-1' }, { csrfToken: 'csrf-2' })

  assert.equal(calls[0].url.pathname, '/app/controller/profile.php')
  assert.equal(calls[0].url.searchParams.get('session_marker'), 'marker-1')
  assert.equal(calls[0].request.credentials, 'include')
  assert.equal(calls[1].request.method, 'POST')
  assert.equal(calls[1].request.headers.get('x-csrf-token'), 'csrf-1')
  assert.equal(calls[1].request.body.get('name'), 'An')
  assert.equal(calls[1].request.body.get('session_marker'), 'marker-1')
  assert.equal(calls[2].request.body.get('remove_avatar'), 'true')
  assert.equal(calls[3].url.pathname, '/app/controller/profile-password.php')
  assert.equal(calls[3].request.headers.get('x-csrf-token'), 'csrf-2')
  assert.deepEqual(JSON.parse(calls[3].request.body), {
    current_password: 'Old12345', new_password: 'New12345', password_confirm: 'New12345', session_marker: 'marker-1',
  })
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
  loadGate.resolve({ data: { name: 'An', avatar_url: null, session_marker: 'marker-1' } })
  await flush()
  assert.equal(findNode(mounted.root, node => node.type === 'h1')?.text, 'Hồ sơ cá nhân')
  assert.equal(findById(mounted.root, 'profile-name').value, 'An')

  const fileInput = findById(mounted.root, 'profile-avatar')
  fileInput.value = 'C:\\fakepath\\profile.png'
  fileInput.props.onChange({ target: { files: [new Blob(['image'], { type: 'image/png' })] } })
  await flush()
  assert.notEqual(fileInput.value, '')
  const remove = findNode(mounted.root, node => node.type === 'input' && node.props.type === 'checkbox')
  remove.props['onUpdate:modelValue'](true)
  remove.props.onChange()
  await flush()
  assert.equal(fileInput.value, '')

  fileInput.value = 'C:\\fakepath\\profile.png'
  fileInput.props.onChange({ target: { files: [new Blob(['image'], { type: 'image/png' })] } })
  await flush()
  const profileForm = formFor(mounted.root, 'Thông tin cá nhân')
  profileForm.props.onSubmit({ preventDefault() {} })
  await flush()
  assert.ok(calls.some(([kind]) => kind === 'profile'))
  assert.equal(findNode(mounted.root, node => node.type === 'button' && node.text === 'Đổi mật khẩu').props.disabled, true)
  saveGate.resolve({ message: 'Đã lưu', data: { name: 'An Mới', avatar_url: '/web/avatar/new.png', session_marker: 'marker-1' } })
  await flush()
  assert.equal(fileInput.value, '')
  assert.deepEqual(mounted.emitted.at(-1), ['profile-updated', { name: 'An Mới', avatar_url: '/web/avatar/new.png' }])
  assert.ok(findNode(mounted.root, node => node.type === 'p' && node.text === 'Đã lưu'))

  const current = findById(mounted.root, 'current-password')
  const next = findById(mounted.root, 'new-password')
  const confirm = findById(mounted.root, 'password-confirm')
  current.props['onUpdate:modelValue']('OldPassword1')
  next.props['onUpdate:modelValue']('NewPassword1')
  confirm.props['onUpdate:modelValue']('NewPassword1')
  formFor(mounted.root, 'Đổi mật khẩu').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.ok(calls.some(([kind]) => kind === 'password'))
  passwordGate.resolve({ message: 'Đã đổi', data: { session_marker: 'marker-1' } })
  await flush()
  assert.ok(findNode(mounted.root, node => node.type === 'p' && node.text === 'Đã đổi'))
  mounted.app.unmount()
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
