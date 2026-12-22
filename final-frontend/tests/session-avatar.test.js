import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'
import { createRenderer, defineComponent, h, nextTick, reactive } from 'vue'
import { resolveBackendAssetUrl } from '../src/services/api.js'

const { createApp: createHeadlessApp } = createRenderer({
  patchProp(el, key, _prevValue, nextValue) {
    el.props[key] = nextValue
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
    return {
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
    }
  },
  createText(text) {
    return { type: '#text', text, parentNode: null }
  },
  createComment(text) {
    return { type: '#comment', text, parentNode: null }
  },
  setText(node, text) {
    node.text = text
  },
  setElementText(node, text) {
    node.children = [{ type: '#text', text, parentNode: node }]
  },
  parentNode(node) {
    return node.parentNode
  },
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

function makeRootContainer() {
  return { type: 'root', props: {}, children: [], parentNode: null }
}

function serializeNode(node) {
  if (!node) return ''
  if (node.type === '#text') return String(node.text ?? '')
  if (node.type === '#comment') return ''
  const attrs = Object.entries(node.props || {})
    .filter(([k, v]) => v !== undefined && v !== null && v !== false && !k.startsWith('on'))
    .map(([k, v]) => {
      if (k === 'class') {
        const cls = Array.isArray(v)
          ? v.flatMap((x) => (typeof x === 'string' ? [x] : Object.keys(x || {}).filter((key) => x[key]))).join(' ')
          : String(v)
        return ` class="${cls}"`
      }
      return ` ${k}="${String(v)}"`
    })
    .join('')
  const inner = (node.children || []).map(serializeNode).join('')
  return `<${node.type}${attrs}>${inner}</${node.type}>`
}

function findNode(node, predicate) {
  if (!node) return null
  if (predicate(node)) return node
  for (const child of node.children || []) {
    const found = findNode(child, predicate)
    if (found) return found
  }
  return null
}

function createWindowStub() {
  const doc = {
    visibilityState: 'visible',
    addEventListener() {},
    removeEventListener() {},
  }
  const win = {
    location: {
      href: 'http://localhost:5173/',
      origin: 'http://localhost:5173',
      pathname: '/',
      search: '',
      hash: '',
    },
    history: {
      replaceState(_s, _t, url) {
        const idx = String(url).indexOf('#')
        win.location.hash = idx >= 0 ? String(url).slice(idx) : ''
      },
    },
    localStorage: { setItem() {}, getItem() { return null } },
    addEventListener() {},
    removeEventListener() {},
  }
  return { doc, win }
}

async function loadSfcComponent(filePath, id, extraDeps = {}) {
  const source = readFileSync(filePath, 'utf8')
  const { descriptor } = parse(source, { filename: filePath })
  const scriptCompiled = compileScript(descriptor, {
    id,
    inlineTemplate: false,
  })
  const templateCompiled = compileTemplate({
    source: descriptor.template.content,
    filename: filePath,
    id,
    scoped: descriptor.styles.some((s) => s.scoped),
    compilerOptions: {
      bindingMetadata: scriptCompiled.bindings,
    },
  })

  const renderCode = templateCompiled.code
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]vue["\x27]/gm, (_, m) => `const {${m.replace(/\s+as\s+/g, ": ")}} = __deps.vue`)
    .replace(/export function render/, 'function render')

  const renderFn = new Function('__deps', `${renderCode}; return render;`)(extraDeps)

  let scriptCode = scriptCompiled.content
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]vue["\x27]/gm, (_, m) => `const {${m.replace(/\s+as\s+/g, ": ")}} = __deps.vue`)
    .replace(/^import\s+AppHeader\s+from\s+["\x27]\.\/components\/AppHeader\.vue["\x27]/gm, 'const AppHeader = __deps.AppHeader')
    .replace(/^import\s+CustomerList\s+from\s+["\x27]\.\/components\/CustomerList\.vue["\x27]/gm, 'const CustomerList = __deps.CustomerList')
    .replace(/^import\s+CustomerCreate\s+from\s+["\x27]\.\/components\/CustomerCreate\.vue["\x27]/gm, 'const CustomerCreate = __deps.CustomerCreate')
    .replace(/^import\s+OrderList\s+from\s+["\x27]\.\/components\/OrderList\.vue["\x27]/gm, 'const OrderList = __deps.OrderList')
    .replace(/^import\s+ForgotPasswordForm\s+from\s+["\x27]\.\/components\/ForgotPasswordForm\.vue["\x27]/gm, 'const ForgotPasswordForm = __deps.ForgotPasswordForm ?? { name: "ForgotPasswordForm", render: () => null }')
    .replace(/^import\s+RegisterForm\s+from\s+["\x27]\.\/components\/RegisterForm\.vue["\x27]/gm, 'const RegisterForm = __deps.RegisterForm ?? { name: "RegisterForm", render: () => null }')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\.\/services\/api\.js["\x27]/gm, 'const {$1} = __deps.apiModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\/services\/api\.js["\x27]/gm, 'const {$1} = __deps.apiModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\.\/services\/routes\.js["\x27]/gm, 'const {$1} = __deps.routesModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\/services\/routes\.js["\x27]/gm, 'const {$1} = __deps.routesModule')
    .replace(/export default\s+/, 'const __sfc__ = ')

  return new Function('__deps', `${scriptCode}; __sfc__.render = __deps.render; return __sfc__;`)(
    { ...extraDeps, render: renderFn }
  )
}

test('resolveBackendAssetUrl trỏ ảnh tương đối về cổng backend 8000 thay vì Vite 5173', () => {
  assert.equal(
    resolveBackendAssetUrl('/web/avatar/user1.png'),
    'http://localhost:8000/web/avatar/user1.png'
  )
  assert.equal(
    resolveBackendAssetUrl('web/avatar/user2.png'),
    'http://localhost:8000/web/avatar/user2.png'
  )
  assert.equal(
    resolveBackendAssetUrl('/web/avatar/user3.png', {
      baseUrl: 'http://localhost:8000/crm/final-api/app/controller',
    }),
    'http://localhost:8000/crm/final-api/web/avatar/user3.png'
  )
  assert.equal(resolveBackendAssetUrl(null), null)
  assert.equal(resolveBackendAssetUrl('   '), null)
})

test('AppHeader.vue hiển thị ảnh thật từ backend 8000, reset lỗi khi đổi URL/tài khoản, và dùng SVG mặc định khi trống avatar', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const AppHeader = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/AppHeader.vue', import.meta.url)),
    'app-header-test',
    { vue, apiModule, routesModule }
  )

  const { doc, win } = createWindowStub()
  globalThis.window = win
  globalThis.document = doc
  try {
    const state = reactive({
      account: {
        id: 1,
        role: 'user',
        name: 'Nguyễn Văn A',
        avatar_url: '/web/avatar/u1.png',
        last_login: '2026-12-15 10:00:00',
      },
    })

    const rootEl = makeRootContainer()
    const app = createHeadlessApp({
      render: () => h(AppHeader, { account: state.account }),
    })
    app.mount(rootEl)

    // 1. User có avatar thật -> tải từ backend 8000 thay vì Vite 5173
    let html = serializeNode(rootEl)
    assert.match(html, /<img[^>]+src="http:\/\/localhost:8000\/web\/avatar\/u1\.png"/)
    assert.doesNotMatch(html, /5173\/web\/avatar/)

    // 2. Giả lập sự kiện @error khi ảnh hỏng -> rơi về icon mặc định
    const imgNode = findNode(rootEl, (n) => n.type === 'img')
    assert.ok(imgNode && typeof imgNode.props.onError === 'function')
    imgNode.props.onError()
    await nextTick()
    html = serializeNode(rootEl)
    assert.doesNotMatch(html, /<img/)
    assert.match(html, /avatar-circle--default/)

    // 3. Đổi tài khoản hoặc URL ảnh mới -> tự động reset lỗi ảnh và hiển thị lại <img>
    state.account = {
      id: 3,
      role: 'user',
      name: 'User Ảnh Mới',
      avatar_url: '/web/avatar/valid-new.png',
      last_login: '2026-12-15 10:10:00',
    }
    await nextTick()
    html = serializeNode(rootEl)
    assert.match(html, /<img[^>]+src="http:\/\/localhost:8000\/web\/avatar\/valid-new\.png"/)

    // 4. User để trống avatar -> hiển thị icon SVG mặc định
    state.account = {
      id: 2,
      role: 'user',
      name: 'Trần Thị B',
      avatar_url: null,
      last_login: '2026-12-15 10:05:00',
    }
    await nextTick()
    html = serializeNode(rootEl)
    assert.doesNotMatch(html, /<img/)
    assert.match(html, /avatar-circle--default/)

    app.unmount()
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})

test('No7 đóng form khi đổi phiên A sang B, kể cả khi lần kiểm tra đầu trả 500', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const stub = defineComponent({ render: () => h('div') })
  const userA = { role: 'user', name: 'User A' }
  const userB = { role: 'user', name: 'User B' }
  let mountedForms = 0
  const CustomerCreate = defineComponent({
    setup() {
      const draft = vue.ref(++mountedForms === 1 ? 'Nháp riêng của A' : '')
      return () => h('form', { id: 'no7-form' }, [h('input', { value: draft.value })])
    },
  })
  let rejectFirstSync
  const firstSync = new Promise((_resolve, reject) => { rejectFirstSync = reject })
  let resolveRetry
  const retry = new Promise(resolve => { resolveRetry = resolve })
  let calls = 0
  const api = {
    getSession() {
      calls += 1
      if (calls === 1) return Promise.resolve({ data: userA })
      return calls === 2 ? firstSync : retry
    },
  }
  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'no7-session-retry-test',
    { vue, AppHeader: stub, CustomerList: stub, CustomerCreate, OrderList: stub, routesModule,
      apiModule: { ...apiModule, api } },
  )
  const { doc, win } = createWindowStub()
  win.location.hash = '#customers/new'
  let onStorage
  win.addEventListener = (event, callback) => {
    if (event === 'storage') onStorage = callback
  }
  globalThis.window = win
  globalThis.document = doc

  let state
  const root = makeRootContainer()
  const app = createHeadlessApp(defineComponent({
    setup() {
      state = App.setup({}, { emit() {}, expose() {} })
      return state
    },
    render: App.render,
  }))
  const findForm = () => findNode(root, node => node.props?.id === 'no7-form')
  try {
    app.mount(root)
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.ok(findForm())
    assert.match(serializeNode(root), /Nháp riêng của A/)

    const firstCheck = onStorage({ key: 'crm_t2_session_sync_ts', newValue: 'login B' })
    await nextTick()
    assert.equal(findForm(), null)
    assert.match(serializeNode(root), /Đang kiểm tra phiên/)
    rejectFirstSync(new apiModule.ApiError('http', { status: 500, message: 'Server error' }))
    await firstCheck
    await nextTick()
    assert.equal(findForm(), null)
    assert.equal(mountedForms, 1)
    assert.match(serializeNode(root), /Chưa xác nhận được phiên/)

    const retryButton = findNode(root, node => node.type === 'button' && serializeNode(node).includes('Thử lại'))
    assert.ok(retryButton)
    const retryCheck = retryButton.props.onClick()
    await nextTick()
    assert.equal(findForm(), null)
    resolveRetry({ data: userB })
    await retryCheck
    await nextTick()
    assert.equal(state.currentAccount.value.name, 'User B')
    assert.ok(findForm())
    assert.equal(mountedForms, 2)
    assert.doesNotMatch(serializeNode(root), /Nháp riêng của A/)
  } finally {
    app.unmount()
    delete globalThis.window
    delete globalThis.document
  }
})

test('App.vue bỏ qua phản hồi GET session.php cũ trả 200 sau khi bấm Logout và giữ nguyên form đăng nhập', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const stubComp = defineComponent({ render: () => h('div') })

  const adminSession = {
    role: 'admin',
    login_id: 'admin_root',
    name: 'Quản trị viên',
    last_login: '2026-12-15 09:00:00',
  }

  let releaseStaleSession200
  let staleSignal
  const staleSessionPromise = new Promise((resolve) => {
    releaseStaleSession200 = () => resolve({ data: adminSession })
  })

  let sessionCallCount = 0
  let logoutCalled = false

  const mockApi = {
    async getSession({ signal } = {}) {
      sessionCallCount += 1
      if (sessionCallCount === 1) {
        return { data: adminSession }
      }
      if (sessionCallCount === 2) {
        staleSignal = signal
        assert.ok(signal instanceof AbortSignal)
        return staleSessionPromise
      }
      throw new apiModule.ApiError('http', {
        status: 401,
        code: 401,
        message: 'Vui lòng đăng nhập lại.',
      })
    },
    async logout() {
      logoutCalled = true
      return { data: null }
    },
  }

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'app-race-test',
    {
      vue,
      AppHeader: stubComp,
      CustomerList: stubComp,
      OrderList: stubComp,
      apiModule: {
        ...apiModule,
        api: mockApi,
      },
      routesModule,
    }
  )

  const { doc, win } = createWindowStub()
  globalThis.window = win
  globalThis.document = doc
  try {
    let appState
    const RootHarness = defineComponent({
      setup() {
        const state = App.setup({}, { emit() {}, expose() {} })
        appState = state
        return state
      },
      render: App.render,
    })

    const rootEl = makeRootContainer()
    const app = createHeadlessApp(RootHarness)
    app.mount(rootEl)

    // Chờ fetchCurrentSession() trong onMounted hoàn tất -> đang ở Home Admin
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
    assert.equal(sessionCallCount, 1)
    assert.equal(appState.currentAccount.value?.role, 'admin')
    assert.match(serializeNode(rootEl), /Trang chủ Quản trị viên/)

    // Bắt đầu kiểm tra phiên đang bay (bị giữ chậm)
    const inFlightCheck = appState.syncActiveSession()
    assert.equal(sessionCallCount, 2)

    // Trong lúc GET session.php cũ chưa về, người dùng bấm Logout
    await appState.handleLogout()
    await nextTick()
    assert.equal(logoutCalled, true)
    assert.equal(staleSignal.aborted, true)
    assert.equal(appState.currentAccount.value, null)
    assert.match(serializeNode(rootEl), /class="login-form"/)

    // Phiên mới gọi GET session.php -> nhận 401
    await assert.rejects(() => mockApi.getSession(), { status: 401 })

    // Phản hồi GET session.php 200 cũ đến sau cùng
    releaseStaleSession200()
    await inFlightCheck
    await nextTick()

    // Xác nhận currentAccount KHÔNG bị ghi đè và DOM đang mount vẫn giữ form đăng nhập
    assert.equal(appState.currentAccount.value, null)
    const htmlAfterStale = serializeNode(rootEl)
    assert.match(htmlAfterStale, /class="login-form"/)
    assert.doesNotMatch(htmlAfterStale, /Trang chủ Quản trị viên/)

    app.unmount()
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})

test('No11 trong Home User xóa danh sách và về đăng nhập khi tìm lại bị 403', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const order = {
    id: 2, order_code: 'DH000002', customer_code: 'KH00001', customer_name: 'Nguyễn Văn An',
    order_date: '2026-01-02', product_name: 'Trà sen', quantity: 3, unit_price: '80000',
    total_amount: '240000', payment_status: 2, paid_amount: '90000',
  }
  let expired = false
  const api = {
    async getSession() {
      return { data: { role: 'user', name: 'User 1' } }
    },
    async searchOrders() {
      if (expired) {
        throw new apiModule.ApiError('http', {
          status: 403, errors: { reason: 'session_required' },
        })
      }
      return { data: { items: [order], total: 1 } }
    },
  }
  const deps = { vue, apiModule: { ...apiModule, api }, routesModule }
  const OrderList = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/OrderList.vue', import.meta.url)), 'no11-list', deps
  )
  const stub = defineComponent({ render: () => h('div') })
  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)), 'no11-home',
    { ...deps, AppHeader: stub, CustomerList: stub, OrderList }
  )

  const { doc, win } = createWindowStub()
  win.location.hash = '#orders'
  globalThis.window = win
  globalThis.document = doc
  const app = createHeadlessApp(App)
  const root = makeRootContainer()
  try {
    app.mount(root)
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.match(serializeNode(root), /DH000002/)
    expired = true
    const form = findNode(root, node => node.type === 'form')
    await form.props.onSubmit({ preventDefault() {} })
    await nextTick()
    const html = serializeNode(root)
    assert.doesNotMatch(html, /DH000002|Nguyễn Văn An/)
    assert.match(html, /class="login-form"/)
    assert.match(html, /Vui lòng đăng nhập lại/)
    assert.equal(win.location.hash, '')
  } finally {
    app.unmount()
    delete globalThis.window
    delete globalThis.document
  }
})

test('App.vue mở /#home, /#customers, /#orders khi chưa đăng nhập (401) hiển thị form đăng nhập, không treo kiểm tra phiên', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const stubComp = defineComponent({ render: () => h('div') })

  const mockApi = {
    async getSession() {
      throw new apiModule.ApiError('http', {
        status: 401,
        code: 401,
        message: 'Vui lòng đăng nhập lại.',
      })
    },
  }

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'app-unauth-route-test',
    {
      vue,
      AppHeader: stubComp,
      CustomerList: stubComp,
      OrderList: stubComp,
      apiModule: {
        ...apiModule,
        api: mockApi,
      },
      routesModule,
    }
  )

  for (const hash of ['#home', '#customers', '#orders']) {
    const { doc, win } = createWindowStub()
    win.location.hash = hash
    win.location.href = `http://localhost:5173/${hash}`
    globalThis.window = win
    globalThis.document = doc
    try {
      let appState
      const RootHarness = defineComponent({
        setup() {
          const state = App.setup({}, { emit() {}, expose() {} })
          appState = state
          return state
        },
        render: App.render,
      })

      const rootEl = makeRootContainer()
      const app = createHeadlessApp(RootHarness)
      app.mount(rootEl)

      await new Promise((r) => setTimeout(r, 0))
      await nextTick()

      const html = serializeNode(rootEl)
      assert.equal(appState.checkingSession.value, false, `${hash} không được treo checkingSession`)
      assert.equal(appState.currentAccount.value, null)
      assert.doesNotMatch(html, /Đang kiểm tra phiên đăng nhập/)
      assert.match(html, /class="login-form"/)
      if (hash !== '#home') {
        assert.equal(win.location.hash, '')
        assert.equal(appState.bannerMessage.value, 'Vui lòng đăng nhập lại.')
      }

      app.unmount()
    } finally {
      delete globalThis.window
      delete globalThis.document
    }
  }
})

test('No3 tab #register giữ nháp khi storage trả 401, hủy form cũ và chuyển User về #profile khi tab khác đăng nhập', async (t) => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')

  let resolveValidate
  let validateAborted = false
  let formUnmounted = false
  let staleResponseApplied = false
  let sessionReads = 0

  const stub = defineComponent({ render: () => h('div') })
  const RegisterFormStub = defineComponent({
    setup() {
      const controller = new AbortController()
      controller.signal.addEventListener('abort', () => { validateAborted = true })
      const pendingValidate = new Promise((resolve) => { resolveValidate = resolve })
      pendingValidate.then(() => {
        if (formUnmounted || controller.signal.aborted) return
        staleResponseApplied = true
      })
      vue.onBeforeUnmount(() => {
        formUnmounted = true
        controller.abort()
      })
      return () => h('form', { id: 'register-draft' }, 'draft@example.test')
    },
  })

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'no3-storage-login',
    {
      vue,
      routesModule,
      AppHeader: stub,
      CustomerList: stub,
      OrderList: stub,
      RegisterForm: RegisterFormStub,
      apiModule: {
        ...apiModule,
        api: {
          async getSession() {
            sessionReads += 1
            if (sessionReads <= 2) {
              throw new apiModule.ApiError('http', { status: 401, message: 'Chưa đăng nhập.' })
            }
            return { data: { role: 'user', name: 'User Mới' } }
          },
        },
      },
    }
  )

  const listeners = {}
  const docListeners = {}
  const win = {
    location: { pathname: '/', search: '', hash: '#register' },
    history: {
      replaceState(_state, _title, nextUrl = '') {
        const hashIdx = String(nextUrl).indexOf('#')
        win.location.hash = hashIdx >= 0 ? String(nextUrl).slice(hashIdx) : ''
      },
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener(name, fn) { listeners[name] = fn },
    removeEventListener(name, fn) {
      if (listeners[name] === fn) delete listeners[name]
    },
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener(name, fn) { docListeners[name] = fn },
    removeEventListener(name, fn) {
      if (docListeners[name] === fn) delete docListeners[name]
    },
  }

  globalThis.window = win
  globalThis.document = doc
  let appState
  const RootHarness = defineComponent({
    setup() {
      const state = App.setup({}, { emit() {}, expose() {} })
      appState = state
      return state
    },
    render: App.render,
  })
  const rootEl = makeRootContainer()
  const app = createHeadlessApp(RootHarness)
  t.after(() => {
    app.unmount()
    delete globalThis.window
    delete globalThis.document
  })

  const flush = async () => {
    await Promise.resolve()
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
  }

  app.mount(rootEl)
  await flush()
  assert.equal(appState.checkingSession.value, false)
  assert.equal(appState.currentRoute.value, 'register')
  assert.match(serializeNode(rootEl), /draft@example\.test/)

  // 1. Tab khác đăng xuất (401) -> giữ nguyên form nháp, không unmount
  listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'logout_guest' })
  await flush()
  assert.equal(sessionReads, 2)
  assert.equal(formUnmounted, false)
  assert.equal(appState.checkingSession.value, false)
  assert.equal(appState.currentRoute.value, 'register')
  assert.match(serializeNode(rootEl), /draft@example\.test/)

  // 2. Tab khác đăng nhập User (200) lúc Xác nhận còn đang chờ
  listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login_user' })
  await flush()
  assert.equal(sessionReads, 3)
  assert.equal(formUnmounted, true)
  assert.equal(validateAborted, true)
  assert.equal(appState.currentAccount.value?.role, 'user')
  assert.equal(appState.currentRoute.value, 'profile')
  assert.equal(win.location.hash, '#profile')
  assert.doesNotMatch(serializeNode(rootEl), /draft@example\.test/)

  // 3. Phản hồi Xác nhận cũ quay về sau khi đã unmount -> bị bỏ qua
  resolveValidate({ avatar_draft_token: 'stale-token' })
  await flush()
  assert.equal(staleResponseApplied, false)
  assert.equal(appState.currentRoute.value, 'profile')
  assert.equal(win.location.hash, '#profile')
})
