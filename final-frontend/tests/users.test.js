import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'
import { createRenderer, defineComponent, nextTick } from 'vue'
import { ApiError, resolveBackendAssetUrl } from '../src/services/api.js'

const { createApp: createHeadlessApp } = createRenderer({
  patchProp(el, key, _prev, next) {
    el.props[key] = next
    if (key === 'value') el.value = next ?? ''
  },
  insert(child, parent, anchor) {
    child.parentNode = parent
    const idx = anchor ? parent.children.indexOf(anchor) : -1
    if (idx >= 0) parent.children.splice(idx, 0, child)
    else parent.children.push(child)
  },
  remove(child) {
    const parent = child.parentNode
    if (!parent) return
    const idx = parent.children.indexOf(child)
    if (idx >= 0) parent.children.splice(idx, 1)
    child.parentNode = null
  },
  createElement(type) {
    const el = {
      type,
      props: {},
      children: [],
      parentNode: null,
      value: '',
      style: {},
      addEventListener() {},
      removeEventListener() {},
      setAttribute() {},
      removeAttribute() {},
      contains() { return false },
      getRootNode() { return el },
    }
    if (type === 'select') {
      el.multiple = false
      el.selectedIndex = -1
      Object.defineProperty(el, 'options', {
        get() { return findAll(el, (n) => n.type === 'option') },
      })
    }
    return el
  },
  createText(text) { return { type: '#text', text, parentNode: null } },
  createComment(text) { return { type: '#comment', text, parentNode: null } },
  setText(node, text) { node.text = text },
  setElementText(node, text) { node.children = [{ type: '#text', text, parentNode: node }] },
  parentNode(node) { return node.parentNode },
  nextSibling(node) {
    const parent = node.parentNode
    if (!parent) return null
    const idx = parent.children.indexOf(node)
    return idx >= 0 ? parent.children[idx + 1] ?? null : null
  },
  insertStaticContent(content, parent, anchor) {
    const node = { type: '#text', text: String(content ?? ''), parentNode: parent }
    const idx = anchor ? parent.children.indexOf(anchor) : -1
    if (idx >= 0) parent.children.splice(idx, 0, node)
    else parent.children.push(node)
    return [node, node]
  },
})

function serialize(node) {
  if (!node) return ''
  if (node.type === '#text') return String(node.text ?? '')
  if (node.type === '#comment') return ''
  const attrs = Object.entries(node.props || {})
    .filter(([k, v]) => v !== undefined && v !== null && v !== false && !k.startsWith('on'))
    .map(([k, v]) => ` ${k}="${String(Array.isArray(v) ? v.join(' ') : v)}"`)
    .join('')
  return `<${node.type}${attrs}>${(node.children || []).map(serialize).join('')}</${node.type}>`
}

function findAll(node, predicate, acc = []) {
  if (!node) return acc
  if (predicate(node)) acc.push(node)
  for (const child of node.children || []) findAll(child, predicate, acc)
  return acc
}

async function mountUserManagement(t, apiStub, { confirmImpl = () => true } = {}) {
  const vue = await import('vue')
  const filePath = fileURLToPath(new URL('../src/components/UserManagement.vue', import.meta.url))
  const source = readFileSync(filePath, 'utf8')
  const { descriptor } = parse(source, { filename: filePath })
  const script = compileScript(descriptor, { id: 'users-mgmt-test', inlineTemplate: false })
  const template = compileTemplate({
    source: descriptor.template.content,
    filename: filePath,
    id: 'users-mgmt-test',
    compilerOptions: { bindingMetadata: script.bindings },
  })
  const scriptCode = script.content
    .replace(/import\s+\{[^}]+\}\s+from\s+['"]vue['"]/, 'const { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, reactive, ref } = __deps.vue')
    .replace(/import\s+\{[^}]+\}\s+from\s+['"]\.\.\/services\/api\.js['"]/, 'const { ApiError, api, resolveBackendAssetUrl } = __deps.apiModule')
    .replace('export default', 'const __sfc__ =')
  const renderCode = template.code
    .replace(/import\s+\{([^}]+)\}\s+from\s+['"]vue['"]/, (_, names) => {
      const mapped = names.split(',').map((n) => n.trim()).filter(Boolean).map((n) => {
        const [a, b] = n.split(/\s+as\s+/)
        return b ? `${a}: ${b}` : a
      }).join(', ')
      return `const { ${mapped} } = __deps.vue`
    })
    .replace('export function render', 'function render')

  const factory = new Function('__deps', `${scriptCode}\n${renderCode}\n__sfc__.render = render;\nreturn __sfc__;`)
  const Comp = factory({ vue, apiModule: { ApiError, api: apiStub, resolveBackendAssetUrl } })

  const hadDoc = 'Document' in globalThis
  const prevDoc = globalThis.Document
  const hadShadow = 'ShadowRoot' in globalThis
  const prevShadow = globalThis.ShadowRoot
  if (typeof globalThis.Document === 'undefined') globalThis.Document = class Document {}
  if (typeof globalThis.ShadowRoot === 'undefined') globalThis.ShadowRoot = class ShadowRoot {}

  const deniedEvents = []
  const confirms = []
  globalThis.window = {
    location: { href: 'http://localhost:5173/#users' },
    confirm(msg) {
      confirms.push(msg)
      return confirmImpl(msg)
    },
  }

  let state
  const Root = defineComponent({
    setup() {
      const setupState = Comp.setup({}, { emit(ev, val) { if (ev === 'access-denied') deniedEvents.push(val) }, expose() {} })
      state = setupState
      return setupState
    },
    render: Comp.render,
  })
  const rootEl = { type: 'root', props: {}, children: [], parentNode: null }
  const app = createHeadlessApp(Root)
  t.after(() => {
    app.unmount()
    delete globalThis.window
    if (!hadDoc) delete globalThis.Document
    else globalThis.Document = prevDoc
    if (!hadShadow) delete globalThis.ShadowRoot
    else globalThis.ShadowRoot = prevShadow
  })
  const flush = async () => {
    await Promise.resolve()
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
  }
  app.mount(rootEl)
  await flush()
  return { rootEl, state, deniedEvents, confirms, flush, html: () => serialize(rootEl) }
}

const sampleUsers = [
  { id: 10, email: 'pending@example.test', name: 'Pending U', avatar_url: null, status: 0, reset_requested: 0, reset_requested_at: null, created: '2026-12-22 10:00', customer_count: 0 },
  { id: 11, email: 'active@example.test', name: 'Active U', avatar_url: '/web/avatar/u11.png', status: 1, reset_requested: 1, reset_requested_at: '2026-12-22 09:00', created: '2026-12-21 09:00', customer_count: 2 },
  { id: 12, email: 'locked@example.test', name: 'Locked U', avatar_url: null, status: 2, reset_requested: 0, reset_requested_at: null, created: '2026-12-20 08:00', customer_count: 0 },
]

test('UserManagement hiển thị đúng cột, avatar backend, nhãn trạng thái và nút theo quyền/cờ', async (t) => {
  const page = await mountUserManagement(t, {
    searchUsers: async () => ({ data: { items: sampleUsers, total: 3, page: 1, per_page: 10 } }),
  })
  const html = page.html()
  assert.match(html, /http:\/\/localhost:5173\/web\/avatar\/u11\.png|http:\/\/localhost:8000\/web\/avatar\/u11\.png/)
  assert.match(html, /Chưa kích hoạt/)
  assert.match(html, /Hoạt động/)
  assert.match(html, /Bị khóa/)
  assert.match(html, /2026-12-22 10:00/)
  assert.match(html, /Khóa tài khoản active@example\.test/)
  assert.match(html, /Mở khóa tài khoản locked@example\.test/)
  assert.doesNotMatch(html, /Khóa tài khoản pending@example\.test/)
  assert.doesNotMatch(html, /Mở khóa tài khoản pending@example\.test/)
  const resetButtons = findAll(page.rootEl, (n) => n.type === 'button' && n.props?.class === 'reset-button')
  assert.equal(resetButtons.length, 1)
  assert.match(resetButtons[0].props['aria-label'], /active@example\.test/)
})

test('UserManagement hủy hộp thoại xác nhận giữ nguyên danh sách và không gọi API ghi', async (t) => {
  let mutateCalls = 0
  const page = await mountUserManagement(t, {
    searchUsers: async () => ({ data: { items: sampleUsers, total: 3, page: 1, per_page: 10 } }),
    getCsrfToken: async () => ({ data: { csrf_token: 'tok' } }),
    mutateUser: async () => { mutateCalls += 1; return { message: 'ok' } },
  }, { confirmImpl: () => false })

  await page.state.runAction('lock', sampleUsers[1])
  await page.state.runAction('unlock', sampleUsers[2])
  await page.state.runAction('delete', sampleUsers[0])
  await page.state.runAction('reset_password', sampleUsers[1])
  assert.equal(mutateCalls, 0)
  assert.equal(page.confirms.length, 4)
  assert.match(page.confirms[0], /active@example\.test/)
  assert.equal(page.confirms[1], 'Mở khóa tài khoản locked@example.test?')
  assert.match(page.confirms[2], /pending@example\.test/)
  assert.equal(page.confirms[3], 'Cấp lại mật khẩu cho active@example.test? Mật khẩu mới sẽ được gửi qua email.')
})

test('UserManagement gửi CSRF, giữ thông báo thành công khi tải lại và hiện lỗi 409/502', async (t) => {
  const calls = []
  let mode = 'ok'
  const page = await mountUserManagement(t, {
    searchUsers: async () => ({ data: { items: sampleUsers, total: 3, page: 1, per_page: 10 } }),
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf_123' } }),
    mutateUser: async (payload, opts) => {
      calls.push({ payload, csrfToken: opts.csrfToken })
      if (mode === '409') {
        throw new ApiError('http', { status: 409, message: 'User đã có dữ liệu khách hàng, không thể xóa. Hãy khóa tài khoản.' })
      }
      if (mode === '502') {
        throw new ApiError('http', { status: 502, message: 'Không gửi được email, vui lòng thử lại.' })
      }
      return { message: 'Đã khóa tài khoản.' }
    },
  })

  await page.state.runAction('lock', sampleUsers[1])
  await page.flush()
  assert.deepEqual(calls[0], { payload: { action: 'lock', id: 11 }, csrfToken: 'csrf_123' })
  assert.match(page.html(), /Đã khóa tài khoản\./)

  mode = '409'
  await page.state.runAction('delete', sampleUsers[1])
  await page.flush()
  assert.match(page.html(), /User đã có dữ liệu khách hàng, không thể xóa\. Hãy khóa tài khoản\./)

  mode = '502'
  await page.state.runAction('reset_password', sampleUsers[1])
  await page.flush()
  assert.match(page.html(), /Không gửi được email, vui lòng thử lại\./)
  assert.match(page.html(), /Reset mật khẩu cho active@example\.test/)
})

test('UserManagement phát access-denied khi 403 và bỏ phản hồi tải cũ khi đổi bộ lọc', async (t) => {
  const resolvers = []
  let fail403 = false
  const page = await mountUserManagement(t, {
    searchUsers: ({ q, signal } = {}) => {
      if (fail403) {
        return Promise.reject(new ApiError('http', {
          status: 403,
          message: 'Vui lòng đăng nhập bằng tài khoản Admin.',
          errors: { reason: 'wrong_role' },
        }))
      }
      if (q === 'slow') {
        return new Promise((resolve) => {
          resolvers.push({ resolve, signal })
        })
      }
      if (q === 'fast') {
        return Promise.resolve({ data: { items: [sampleUsers[2]], total: 1, page: 1, per_page: 10 } })
      }
      return Promise.resolve({ data: { items: sampleUsers, total: 3, page: 1, per_page: 10 } })
    },
  })

  page.state.filters.q = 'slow'
  const slowP = page.state.search()
  await Promise.resolve()
  page.state.filters.q = 'fast'
  const fastP = page.state.search()
  await fastP
  await page.flush()
  assert.equal(resolvers[0].signal.aborted, true)
  resolvers[0].resolve({ data: { items: [sampleUsers[0]], total: 1, page: 1, per_page: 10 } })
  await slowP
  await page.flush()
  assert.match(page.html(), /locked@example\.test/)
  assert.doesNotMatch(page.html(), /pending@example\.test/)

  fail403 = true
  await page.state.loadUsers()
  await page.flush()
  assert.equal(page.deniedEvents.length, 1)
  assert.doesNotMatch(page.html(), /locked@example\.test/)
})
