import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'
import { createRenderer, defineComponent, h, nextTick, reactive } from 'vue'
import { ApiError, createApiClient, resolveBackendAssetUrl } from '../src/services/api.js'

const { createApp: createHeadlessApp } = createRenderer({
  patchProp(el, key, _prevValue, nextValue) {
    el.props[key] = nextValue
  },
  insert(child, parent, anchor) {
    // Like DOM insertBefore, moving a cached Vue node detaches it from the previous parent.
    const old = child.parentNode?.children
    const from = old?.indexOf(child)
    if (from >= 0) old.splice(from, 1)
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
      options: [],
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
      getRootNode() { return this },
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

  if (scriptCompiled.content.includes('import OrderDateInput from')) {
    const dateInput = fileURLToPath(new URL('../src/components/OrderDateInput.vue', import.meta.url))
    extraDeps = { ...extraDeps, OrderDateInput: await loadSfcComponent(dateInput, 'order-date', extraDeps) }
  }
  let scriptCode = scriptCompiled.content
    .replace(/^import Report from '\.\/components\/Report\.vue'/gm, 'const Report = __deps.Report')
    .replace(/^import Profile from '\.\/components\/Profile\.vue'/gm, 'const Profile = __deps.Profile ?? { name: "Profile", render: () => null }')
    .replace(/^import \{([^}]+)\} from '\.\.\/services\/report\.js'/gm, 'const {$1} = __deps.reportModule')
    .replace(/^import OrderDateInput from .*$/gm, 'const OrderDateInput = __deps.OrderDateInput')
    .replace(/^import ActivityForm from .*$/gm, 'const ActivityForm = __deps.ActivityForm')
    .replace(/^import Reminders from '\.\/components\/Reminders\.vue'/gm, 'const Reminders = __deps.Reminders ?? { render: () => null }')
    .replace(/^import \{([^}]+)\} from '\.\.\/services\/reminders\.js'/gm, 'const {$1} = __deps.reminders')
    .replace(/^import \{([^}]+)\} from '\.\.\/services\/activity\.js'/gm, 'const {$1} = __deps.activity')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]vue["\x27]/gm, (_, m) => `const {${m.replace(/\s+as\s+/g, ": ")}} = __deps.vue`)
    .replace(/^import\s+AppHeader\s+from\s+["\x27]\.\/components\/AppHeader\.vue["\x27]/gm, 'const AppHeader = __deps.AppHeader')
    .replace(/^import\s+CustomerList\s+from\s+["\x27]\.\/components\/CustomerList\.vue["\x27]/gm, 'const CustomerList = __deps.CustomerList')
    .replace(/^import\s+UserManagement\s+from\s+["\x27]\.\/components\/UserManagement\.vue["\x27]/gm, 'const UserManagement = __deps.UserManagement ?? { name: "UserManagement", render: () => null }')
    .replace(/^import\s+CustomerActivities\s+from\s+["\x27]\.\/components\/CustomerActivities\.vue["\x27]/gm, 'const CustomerActivities = __deps.CustomerActivities')
    .replace(/^import CustomerActivities from '\.\/CustomerActivities\.vue'/gm, 'const CustomerActivities = __deps.CustomerActivities')
    .replace(/^import CustomerDetail from '\.\/components\/CustomerDetail\.vue'/gm, 'const CustomerDetail = __deps.CustomerDetail')
    .replace(/^import \{ facebookLink \} from '\.\.\/services\/customer\.js'/gm, 'const { facebookLink } = __deps.customerModule')
    .replace(/^import\s+OrderCreate\s+from\s+["\x27]\.\/components\/OrderCreate\.vue["\x27]/gm, 'const OrderCreate = __deps.OrderCreate')
    .replace(/^import\s+CustomerForm\s+from\s+["\x27]\.\/components\/CustomerForm\.vue["\x27]/gm, 'const CustomerForm = __deps.CustomerForm')
    .replace(/^import\s+OrderList\s+from\s+["\x27]\.\/components\/OrderList\.vue["\x27]/gm, 'const OrderList = __deps.OrderList')
    .replace(/^import\s+ActivateAccount\s+from\s+["\x27]\.\/components\/ActivateAccount\.vue["\x27]/gm, 'const ActivateAccount = __deps.ActivateAccount ?? { name: "ActivateAccount", render: () => null }')
    .replace(/^import\s+ForgotPasswordForm\s+from\s+["\x27]\.\/components\/ForgotPasswordForm\.vue["\x27]/gm, 'const ForgotPasswordForm = __deps.ForgotPasswordForm ?? { name: "ForgotPasswordForm", render: () => null }')
    .replace(/^import\s+RegisterForm\s+from\s+["\x27]\.\/components\/RegisterForm\.vue["\x27]/gm, 'const RegisterForm = __deps.RegisterForm ?? { name: "RegisterForm", render: () => null }')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\.\/services\/api\.js["\x27]/gm, 'const {$1} = __deps.apiModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\.\/services\/order\.js["\x27]/gm, 'const {$1} = __deps.orderModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\/services\/api\.js["\x27]/gm, 'const {$1} = __deps.apiModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\.\/services\/routes\.js["\x27]/gm, 'const {$1} = __deps.routesModule')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["\x27]\.\/services\/routes\.js["\x27]/gm, 'const {$1} = __deps.routesModule')
    .replace(/export default\s+/, 'const __sfc__ = ')

  return new Function('__deps', `${scriptCode}; __sfc__.render = __deps.render; return __sfc__;`)(
    { ...extraDeps, render: renderFn }
  )
}

async function mountNo9(t, api, hash = '#customer?id=1', browser = createWindowStub(), fullDetail = false, fullOrders = false, home = false) {
  const { doc, win } = browser
  const events = {}
  win.addEventListener = (name, handler) => { events[name] = handler }
  doc.addEventListener = (name, handler) => { events[name] = handler }
  win.location.hash = hash
  globalThis.window = win
  globalThis.document = doc
  const stub = defineComponent({ render: () => h('div') })
  const deps = {
    vue: await import('vue'),
    routesModule: await import('../src/services/routes.js'),
    apiModule: { ...await import('../src/services/api.js'), api },
    activity: await import('../src/services/activity.js'),
    AppHeader: stub, CustomerList: stub, OrderList: stub,
    Profile: defineComponent({ render: () => h('main', 'Hồ sơ cá nhân') }),
    OrderCreate: defineComponent({
      props: { orderId: Number },
      render() { return h('div', 'Order form ' + (this.orderId ?? 'new')) },
    }),
    ActivityForm: defineComponent({
      emits: ['save'],
      setup(_, { emit }) {
        return () => h('button', { onClick: () => emit('save', { content: 'Bản nháp' }) }, 'Lưu')
      },
    }),
  }
  const load = (name) => loadSfcComponent(
    fileURLToPath(new URL('../src/' + name + '.vue', import.meta.url)), name, deps
  )
  if (hash === '#profile' && api.getProfile) deps.Profile = await load('components/Profile')
  deps.CustomerActivities = await load('components/CustomerActivities')
  if (hash === '#reports' || home) {
    deps.reportModule = await import('../src/services/report.js')
    deps.Report = await load('components/Report')
  }
  deps.customerModule = await import('../src/services/customer.js')
  deps.orderModule = await import('../src/services/order.js')
  // Existing history-only cases exercise the #34 contract in isolation.
  deps.CustomerDetail = fullDetail ? await load('components/CustomerDetail') : defineComponent({
    props: { customerId: Number },
    render() { return h(deps.CustomerActivities, { customer_id: this.customerId, ...this.$attrs }) },
  })
  if (fullOrders) deps.OrderList = await load('components/OrderList')
  if (hash.startsWith('#customers/')) deps.CustomerForm = await load('components/CustomerForm')
  if (hash === '#users') deps.UserManagement = await load('components/UserManagement')
  if (home) {
    deps.reminders = await import('../src/services/reminders.js')
    deps.Reminders = await load('components/Reminders')
    deps.CustomerList = await load('components/CustomerList')
  }
  const app = createHeadlessApp(await load('App'))
  const root = makeRootContainer()
  t.after(() => {
    app.unmount()
    delete globalThis.window
    delete globalThis.document
  })
  app.mount(root)
  await settleNo9()
  return { events, win, root, html: () => serializeNode(root) }
}

const settleNo9 = () => new Promise(resolve => setImmediate(resolve))
const userSession = { data: { role: 'user', name: 'User A' } }

const reportSession = marker => ({ data: { ...userSession.data, session_marker: marker.repeat(32) } })

function emptyReport({ from, to }, debt = 0) {
  const months = []
  for (const d = new Date(from + '-01'); d.toISOString().slice(0, 7) <= to; d.setUTCMonth(d.getUTCMonth() + 1)) {
    months.push(d.toISOString().slice(0, 7))
  }
  const zeros = months.map(() => 0)
  return { status: 200, code: 200, data: {
    months, new_customers: zeros, converted: zeros, total_customers: zeros,
    revenue: zeros, paid: zeros, orders: zeros, top_customers: [],
    kpi: {
      total_customers: 0, new_customers: 0, converted: 0, conversion: null,
      revenue: 0, paid: 0, orders: 0, average: null, debt, debt_count: debt ? 1 : 0,
      change_direction: { total_customers: null, new_customers: null, revenue: null, orders: null },
      change: { total_customers: null, new_customers: null, revenue: null, orders: null },
    },
  } }
}

for (const status of [200, 403]) {
  test('No14 đổi phiên bỏ phản hồi ' + status + ' cũ kể cả khi không hủy được HTTP', async t => {
    const first = Promise.withResolvers()
    let request
    let marker = 'a'
    const page = await mountNo9(t, {
      getSession: async () => reportSession(marker),
      getReport: args => {
        if (request) return emptyReport(args, 230000)
        request = args
        return first.promise
      },
    }, '#reports')
    assert.match(page.html(), /Đang tải báo cáo/)
    marker = 'b'
    await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: '1' })
    await settleNo9()
    assert.ok(request.signal.aborted)
    if (status === 200) first.resolve(emptyReport(request, 150000))
    else first.reject(new ApiError('http', { status, code: status, errors: { reason: 'session_required' } }))
    await settleNo9()
    assert.match(page.html(), /230.000 đ/)
    assert.doesNotMatch(page.html(), /150.000 đ|Đăng nhập|Đang tải báo cáo/)
  })
}

for (const status of [200, 403, 500]) {
  test('No14 kiểm lại phiên sau HTTP ' + status + ' kể cả khi thiếu sự kiện đổi tab', async t => {
    let marker = 'a'
    const page = await mountNo9(t, {
      getSession: async () => reportSession(marker),
      getReport: async args => {
        if (marker === 'b') return emptyReport(args, 230000)
        marker = 'b'
        if (status !== 200) throw new ApiError('http', { status, code: status, errors: { reason: 'session_required' } })
        return emptyReport(args, 150000)
      },
    }, '#reports')
    await settleNo9()
    assert.match(page.html(), /230.000 đ/)
    assert.doesNotMatch(page.html(), /150.000 đ|Đăng nhập|Đang tải báo cáo/)
  })
}

test('No14 dừng tự tải nếu đổi phiên liên tiếp, cho thử lại khi phiên ổn định', async t => {
  let calls = 0
  let marker = 'a'
  const page = await mountNo9(t, {
    getSession: async () => reportSession(marker),
    getReport: async args => {
      if (++calls <= 2) marker = marker === 'a' ? 'b' : 'a'
      return emptyReport(args, 123000)
    },
  }, '#reports')
  await settleNo9()
  assert.equal(calls, 2)
  assert.match(page.html(), /Chưa thể kiểm tra phiên/)
  assert.doesNotMatch(page.html(), /123.000 đ/)
  await findNode(page.root, node => node.type === 'button').props.onClick()
  await settleNo9()
  assert.match(page.html(), /123.000 đ/)
})

test('No14 finally của yêu cầu cũ không tắt trạng thái tải, rời trang hủy yêu cầu mới', async t => {
  const pending = []
  const page = await mountNo9(t, {
    getSession: async () => reportSession('a'),
    getReport: args => {
      const request = { ...Promise.withResolvers(), args }
      pending.push(request)
      return request.promise
    },
  }, '#reports')
  findNode(page.root, node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(pending.length, 2)
  assert.ok(pending[0].args.signal.aborted)
  pending[0].resolve(emptyReport(pending[0].args, 120000))
  await settleNo9()
  assert.match(page.html(), /Đang tải báo cáo/)
  assert.doesNotMatch(page.html(), /120.000 đ/)
  page.win.location.hash = '#home'
  await page.events.hashchange()
  assert.ok(pending[1].args.signal.aborted)
  pending[1].reject(new ApiError('http', { status: 403, code: 403, errors: { reason: 'session_required' } }))
  await settleNo9()
  assert.match(page.html(), /Trang chủ Nhân viên/)
})

test('No14 mất dấu phiên khi focus ẩn báo cáo và cho kiểm lại', async t => {
  let valid = true
  const page = await mountNo9(t, {
    getSession: async () => valid ? reportSession('a') : userSession,
    getReport: async args => emptyReport(args, 123000),
  }, '#reports')
  assert.match(page.html(), /123.000 đ/)
  valid = false
  await page.events.focus()
  await settleNo9()
  assert.doesNotMatch(page.html(), /123.000 đ/)
  assert.match(page.html(), /Chưa thể kiểm tra phiên/)
  valid = true
  await findNode(page.root, node => node.type === 'button').props.onClick()
  await settleNo9()
  assert.match(page.html(), /123.000 đ/)
})

test('No14 403 đúng lý do chuyển về đăng nhập tại tab hiện tại', async t => {
  const page = await mountNo9(t, {
    getSession: async () => reportSession('a'),
    getReport: async () => {
      throw new ApiError('http', { status: 403, code: 403, errors: { reason: 'wrong_role' } })
    },
  }, '#reports')
  assert.equal(page.win.location.hash, '')
  assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
})

const mountHome = (t, api, hash = '#home') => mountNo9(t, api, hash, undefined, false, false, true)
const homeSession = marker => ({ data: { role: 'user', name: 'Cùng tên', session_marker: marker } })
function homeResponse(marker, id = 25) {
  return { status: 200, success: true, code: 200, message: 'OK', errors: {}, data: {
    session_marker: marker, today: '2027-01-01', server_time: '2027-01-01 00:01:00',
    due_count: 1, overdue_count: 1, debt_count: 0, debt: '0', orders: [],
    customers: [{ id, code: 'KH00001', name: `Khách số ${id}`, next_contact_at: '2026-12-31 23:59:00',
      activity_type: 3, days: 1 }],
  } }
}

test('Home gắn component thật tại đường dẫn mặc định, nạp lại khi quay về, không gọi ngoài Home', async t => {
  let calls = 0
  const page = await mountHome(t, {
    getSession: async () => reportSession('a'),
    getReminders: async () => homeResponse('a'.repeat(32), ++calls),
    getReport: async args => emptyReport(args, 5400000),
  }, '')
  assert.match(page.html(), /Nhắc việc hôm nay/)
  assert.match(page.html(), /href="#customer\?id=1"/)
  assert.match(page.html(), /Nhắn tin/)
  assert.match(page.html(), /Quá hạn 1 ngày/)
  assert.match(page.html(), /Không có đơn hàng còn nợ\./)
  for (const hash of ['#profile', '#reports', '#unknown', '#login']) {
    page.win.location.hash = hash
    await page.events.hashchange()
    await settleNo9()
    assert.doesNotMatch(page.html(), /Nhắc việc hôm nay|Khách số/)
    if (hash === '#reports') assert.match(page.html(), /5\.400\.000 đ/)
    assert.equal(calls, 1)
  }
  page.win.location.hash = '#home'
  await page.events.hashchange()
  await settleNo9()
  assert.match(page.html(), /Khách số 2/)
})

for (const status of [200, 403]) {
  test(`Home bỏ cả kết quả ${status} và finally cũ khi người cùng tên đăng nhập`, async t => {
    const a = Promise.withResolvers()
    const b = Promise.withResolvers()
    let marker = 'A'
    let oldSignal
    const page = await mountHome(t, {
      getSession: async () => homeSession(marker),
      getReminders({ signal }) {
        if (marker === 'B') return b.promise
        oldSignal = signal
        return a.promise
      },
    })
    marker = 'B'
    await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
    assert.equal(oldSignal.aborted, true)
    if (status === 200) a.resolve(homeResponse('A', 1))
    else a.reject(new ApiError('http', { status, code: status, errors: { reason: 'wrong_role' } }))
    await settleNo9()
    assert.match(page.html(), /Đang tải nhắc việc/)
    assert.doesNotMatch(page.html(), /Khách số|Thử lại|id="identifier"/)
    b.resolve(homeResponse('B'))
    await settleNo9()
    assert.match(page.html(), /Khách số 25/)
  })
}

test('Home không giữ giao diện tài khoản cũ khi dấu phiên thay đổi và xác minh thất bại', async t => {
  let reads = 0
  const page = await mountHome(t, {
    getSession: async () => {
      if (++reads === 1) return homeSession('A')
      throw new ApiError('network', { message: 'Offline' })
    },
    getReminders: async () => homeResponse('B'),
  })
  assert.equal(reads, 2)
  assert.doesNotMatch(page.html(), /Khách số|Nhắc việc hôm nay|Đang tải nhắc việc|menu-grid/)
  assert.match(page.html(), /Thử lại/)
})

test('Home không tự tải lặp nếu API và phiên tiếp tục trả hai dấu khác nhau', async t => {
  let requests = 0
  const page = await mountHome(t, {
    getSession: async () => homeSession('A'),
    getReminders: async () => {
      if (++requests > 1) throw new Error('GET lặp')
      return homeResponse('B')
    },
  })
  assert.equal(requests, 1)
  assert.doesNotMatch(page.html(), /Khách số|Đang tải nhắc việc/)
  assert.match(page.html(), /Thử lại/)
})

test('Home hiển thị ngày và giờ Việt Nam, giữ ISO cho thuộc tính datetime', async t => {
  const page = await mountHome(t, {
    getSession: async () => homeSession('A'),
    getReminders: async () => homeResponse('A'),
  })
  assert.match(page.html(), /datetime="2027-01-01">01-01-2027/)
  assert.match(page.html(), /31-12-2026 23:59:00/)
})

test('Home nhận lại cùng ngày lúc giao thừa vẫn hiện đúng dữ liệu và chỉ thử lại một lần', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let reads = 0
  const page = await mountHome(t, {
    getSession: async () => homeSession('A'),
    getReminders: async () => {
      const result = homeResponse('A', ++reads)
      if (reads <= 2) {
        Object.assign(result.data, { today: '2026-12-31', server_time: '2026-12-31 23:59:59', overdue_count: 0 })
        result.data.customers[0].days = 0
      }
      return result
    },
  })
  t.mock.timers.tick(1000)
  await settleNo9()
  assert.equal(reads, 2)
  assert.doesNotMatch(page.html(), /Chưa thể tải nhắc việc/)
  assert.match(page.html(), /Khách số 2/)
  t.mock.timers.tick(2000)
  await settleNo9()
  assert.equal(reads, 3)
  assert.match(page.html(), /Quá hạn 1 ngày/)
  t.mock.timers.tick(60000)
  assert.equal(reads, 3)
})

test('Home không lặp GET nếu giờ server đứng yên trước nửa đêm', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let reads = 0
  const page = await mountHome(t, {
    getSession: async () => homeSession('A'),
    getReminders: async () => {
      const result = homeResponse('A', ++reads)
      result.data.server_time = '2027-01-01 23:59:59'
      return result
    },
  })
  for (const ms of [1000, 2000, 60000]) {
    t.mock.timers.tick(ms)
    await settleNo9()
  }
  assert.equal(reads, 3)
  assert.match(page.html(), /Khách số 3/)
})

test('Home qua giao thừa chỉ GET một lần theo giờ server, hủy timer khi rời trang', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let reads = 0
  const page = await mountHome(t, {
    getSession: async () => homeSession('A'),
    getReminders: async () => {
      const result = homeResponse('A')
      if (++reads === 1) {
        Object.assign(result.data, { today: '2026-12-31', server_time: '2026-12-31 23:59:59', overdue_count: 0 })
        result.data.customers[0].days = 0
      }
      return result
    },
  })
  assert.match(page.html(), /Hôm nay/)
  t.mock.timers.tick(999)
  assert.equal(reads, 1)
  t.mock.timers.tick(1)
  await settleNo9()
  assert.equal(reads, 2)
  assert.match(page.html(), /Quá hạn 1 ngày/)
  page.win.location.hash = '#reports'
  await page.events.hashchange()
  t.mock.timers.tick(86400000)
  assert.equal(reads, 2)
})

test('No6 chọn và áp dụng Cần chăm sóc từ GET đầu, đổi query trên cùng route', async t => {
  const calls = []
  const page = await mountHome(t, {
    getSession: async () => homeSession('A'),
    searchCustomers: async query => {
      calls.push([query.needsCare, query.page, query.perPage, query.user_id])
      return { data: { items: [], today: '2027-01-01', total: 0, page: 1, per_page: 10 } }
    },
  }, '#customers?needs_care=1&user_id=2&page=9')
  assert.match(page.html(), /Không tìm thấy khách hàng khớp với bộ lọc/)
  for (const hash of ['#customers', '#customers?needs_care=1']) {
    page.win.location.hash = hash
    await page.events.hashchange()
    await settleNo9()
  }
  assert.deepEqual(calls, [[true, 1, 10, undefined], [false, 1, 10, undefined], [true, 1, 10, undefined]])
})

function detailFixture(id, name) {
  return {
    customer: { id, name, code: 'KH00001', customer_type: 1, created: '2026-01-01 10:00:00' },
    totals: { order_count: 0, revenue: '0', paid: '0', outstanding: '0' },
    orders: [],
    today: '2026-12-26',
  }
}

test('No9 chi tiết bỏ phản hồi khách cũ và lấy hai thẻ từ lịch sử đúng ID', async t => {
  const first = Promise.withResolvers()
  let firstSignal
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    getCustomerDetail: (id, { signal }) => {
      if (id !== 1) return Promise.resolve({ data: detailFixture(id, 'Khách hiện tại') })
      firstSignal = signal
      return first.promise
    },
    request: async (_, { query }) => ({
      data: {
        customer_id: query.customer_id, items: [], csrf_token: 'test-only', server_time: '2026-12-26 10:00:00',
        last_activity_at: '2026-12-25 09:00:00', next_contact_at: '2026-12-26 23:59:59',
      },
    }),
  }, '#customer?id=1', undefined, true)
  assert.match(page.html(), /Đang tải chi tiết khách hàng/)
  page.win.location.hash = '#customer?id=2'
  await page.events.hashchange()
  await settleNo9()
  first.resolve({ data: detailFixture(1, 'Khách cũ') })
  await settleNo9()
  assert.equal(firstSignal.aborted, true)
  assert.doesNotMatch(page.html(), /Khách cũ/)
  assert.match(page.html(), /Khách hiện tại/)
  assert.match(page.html(), /#orders\/new\?customer_id=2/)
  assert.match(page.html(), /class="due">2026-12-26 23:59:59/)
  assert.match(page.html(), /Khách hàng chưa có đơn hàng/)
})

test('No9 tô đỏ hẹn khi qua nửa đêm theo giờ server mà không tải lại lịch sử', async t => {
  let elapsed = 0
  let historyReads = 0
  t.mock.timers.enable({ apis: ['setInterval'] })
  t.mock.method(performance, 'now', () => elapsed)
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    getCustomerDetail: async () => ({ data: detailFixture(1, 'Khách có hẹn') }),
    request: async () => {
      historyReads++
      return { data: { ...historyData, server_time: '2026-12-26 23:59:59', next_contact_at: '2026-12-27 09:00:00' } }
    },
  }, '#customer?id=1', undefined, true)
  assert.match(page.html(), /Hẹn tiếp theo<\/dt><dd[^>]*>2026-12-27 09:00:00/)
  assert.doesNotMatch(page.html(), /class="due"/)
  elapsed = 2000
  t.mock.timers.tick(elapsed)
  await nextTick()
  assert.match(page.html(), /class="due">2026-12-27 09:00:00/)
  assert.equal(historyReads, 1)
})

test('No9 chi tiết trả khách ngoài chủ về danh sách mà không mở lịch sử', async t => {
  let historyReads = 0
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    getCustomerDetail: async () => { throw new ApiError('http', { status: 404, message: 'Không tìm thấy khách hàng.' }) },
    request: async () => { historyReads++ },
  }, '#customer?id=1', undefined, true)
  assert.equal(page.win.location.hash, '#customers')
  assert.match(page.html(), /Không tìm thấy khách hàng/)
  assert.equal(historyReads, 0)
})

test('No9 thử lại khi API chi tiết thiếu ngày tạo', async t => {
  const detail = detailFixture(1, 'Khách đã tải')
  let reads = 0
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    getCustomerDetail: async () => ({
      data: ++reads === 1 ? { ...detail, customer: { ...detail.customer, created: null } } : detail,
    }),
    request: async () => ({ data: historyData }),
  }, '#customer?id=1', undefined, true)
  assert.match(page.html(), /Chưa thể tải chi tiết khách hàng/)
  findNode(page.root, node => node.type === 'button').props.onClick()
  await settleNo9()
  assert.match(page.html(), /Khách đã tải/)
  assert.doesNotMatch(page.html(), /Chưa thể tải chi tiết khách hàng/)
})

for (const [field, value] of [
  ['revenue', undefined], ['paid', null], ['outstanding', ''], ['order_count', 'abc'],
]) {
  test('No9 cho thử lại khi ' + field + ' không hợp lệ và chấp nhận số liệu bằng 0', async t => {
    const detail = detailFixture(1, 'Khách chưa có đơn')
    const invalid = { ...detail.totals, [field]: value }
    if (value === undefined) delete invalid[field]
    let data = { ...detail, totals: invalid }
    const page = await mountNo9(t, {
      getSession: async () => userSession,
      getCustomerDetail: async () => ({ data }),
      request: async () => ({ data: historyData }),
    }, '#customer?id=1', undefined, true)
    assert.match(page.html(), /Chưa thể tải chi tiết khách hàng/)
    assert.doesNotMatch(page.html(), /NaN|Khách chưa có đơn/)
    data = detail
    findNode(page.root, node => node.type === 'button' && serializeNode(node).includes('Thử lại')).props.onClick()
    await settleNo9()
    assert.match(page.html(), /Doanh thu<\/dt><dd>0 đ<\/dd>/)
    assert.doesNotMatch(page.html(), /Chưa thể tải chi tiết khách hàng|NaN/)
  })
}

test('No9 bỏ hai thẻ hẹn cũ khi mất phản hồi xóa và thử lại chỉ tải lịch sử', async t => {
  const calls = []
  const browser = createWindowStub()
  browser.win.confirm = () => true
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    getCustomerDetail: async () => ({ data: detailFixture(1, 'Khách đang chăm sóc') }),
    request: async (_, { method = 'GET' }) => {
      calls.push(method)
      if (calls.length === 1) {
        return { data: { ...historyData,
          items: [{ id: 5, activity_type: 1, activity_at: historyData.server_time }],
          last_activity_at: historyData.server_time,
          next_contact_at: '2026-01-02 10:00:00',
        } }
      }
      if (method === 'DELETE' || calls.length === 3) throw new ApiError('network', { message: 'Offline' })
      return { data: { ...historyData, last_activity_at: null, next_contact_at: null } }
    },
  }, '#customer?id=1', browser, true)
  const click = label => findNode(page.root, node => node.type === 'button' && serializeNode(node).includes(label)).props.onClick()
  assert.match(page.html(), /2026-01-02 10:00:00/)
  click('Xóa')
  await settleNo9()
  assert.doesNotMatch(page.html(), /2026-01-02 10:00:00/)
  assert.match(page.html(), /Chưa cập nhật/)
  click('Thử lại')
  await settleNo9()
  assert.deepEqual(calls, ['GET', 'DELETE', 'GET', 'GET'])
  assert.match(page.html(), /Chưa chăm sóc/)
  assert.doesNotMatch(page.html(), /2026-01-02 10:00:00|Chưa cập nhật/)
})

for (const [screen, hash] of [['No12', '#orders/new'], ['No13', '#orders/edit?id=42']]) {
  test(screen + ' 403 wrong_role trước thông báo Admin muộn vẫn giữ đăng nhập và nhận phiên User mới', async t => {
    let session = userSession
    const page = await mountNo9(t, { getSession: async () => session }, hash)
    const editor = findNode(page.root, node => node.props?.onAccessDenied)
    session = { data: { role: 'admin', login_id: 'admin' } }
    editor.props.onAccessDenied('Chỉ dành cho User.', 'wrong_role')
    await settleNo9()
    assert.match(page.html(), /Email hoặc Login ID/)
    const notify = async value => {
      await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: value })
      await settleNo9()
    }
    await notify('admin')
    assert.match(page.html(), /Chỉ dành cho User/)
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.doesNotMatch(page.html(), /Trang chủ Quản trị viên|Order form/)
    session = { data: { role: 'user', name: 'User B' } }
    await notify('user')
    assert.match(page.html(), /Trang chủ Nhân viên/)
  })
}

for (const mode of ['F5', 'focus', 'storage', 'Back']) {
  test('No13 ' + mode + ' gặp Admin thì hiện đăng nhập cục bộ và giữ phiên tab kia', async t => {
    const admin = { data: { role: 'admin', login_id: 'admin' } }
    let session = mode === 'F5' ? admin : userSession
    let logouts = 0
    const page = await mountNo9(t, {
      getSession: async () => {
        if (!session) throw new ApiError('http', { status: 500, message: 'Unavailable' })
        return session
      },
      logout: async () => { logouts++ },
    }, '#orders/edit?id=42')
    const notify = () => page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'admin' })
    if (mode !== 'F5') assert.match(page.html(), /Order form 42/)
    session = admin
    if (mode === 'Back') {
      session = null
      page.events.focus()
      await settleNo9()
      assert.match(page.html(), /Chưa xác nhận được phiên/)
      session = admin
      page.win.location.hash = '#orders/edit?id=41'
      await page.events.hashchange()
    } else if (mode === 'focus') await page.events.focus()
    else if (mode === 'storage') await notify()
    await settleNo9()
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
    await notify()
    await settleNo9()
    assert.equal(logouts, 0)
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.doesNotMatch(page.html(), /Order form|Trang chủ Quản trị viên/)
  })
}

for (const [hash, expected] of [['#orders/new', 'new'], ['#orders/edit?id=42', '42']]) {
  for (const phase of ['pending', 'failed']) {
    test(hash + ' Back về danh sách khi kiểm tra phiên ' + phase + ' chờ xác minh mới', async t => {
      const old = Promise.withResolvers()
      const destination = Promise.withResolvers()
      let session = { data: { role: 'user', name: 'A', session_marker: 'a' } }
      const page = await mountNo9(t, { getSession: async () => session }, hash)
      session = old.promise
      page.events.focus()
      if (phase === 'failed') old.reject(new ApiError('network', { message: 'Offline' }))
      await settleNo9()
      session = destination.promise
      page.win.location.hash = '#orders'
      const back = page.events.hashchange()
      await nextTick()
      const waiting = page.html()
      old.resolve({ data: { role: 'user', name: 'A', session_marker: 'a' } })
      destination.reject(new ApiError('http', { status: 500, message: 'Unavailable' }))
      await back
      await settleNo9()
      assert.match(waiting, /Đang kiểm tra phiên/)
      assert.match(page.html(), /Chưa thể kiểm tra phiên/)
      assert.doesNotMatch(page.html(), /Order form|Email hoặc Login ID/)
      session = { data: { role: 'user', name: 'B', session_marker: 'b' } }
      const retry = findNode(page.root, node => node.type === 'button' && serializeNode(node).includes('Thử lại'))
      await retry.props.onClick()
      await settleNo9()
      assert.equal(page.win.location.hash, '#orders')
      page.win.location.hash = hash
      await page.events.hashchange()
      await settleNo9()
      assert.match(page.html(), /Order form/)
      assert.doesNotMatch(page.html(), /Thử lại/)
    })
  }

  test(hash + ' cùng mã phiên giữ nháp khi tên và avatar thay đổi', async t => {
    const profile = { role: 'user', name: 'An', avatar_url: null, session_marker: 'same' }
    const page = await mountNo9(t, { getSession: async () => ({ data: { ...profile } }) }, hash)
    const editor = () => findNode(page.root, node => node.text === 'Order form ' + expected)
    const original = editor()
    assert.ok(original)
    profile.name = 'Bình'
    page.events.focus()
    await settleNo9()
    assert.ok(editor() === original)
    profile.avatar_url = '/web/avatar/new.png'
    await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'profile' })
    await settleNo9()
    assert.ok(editor() === original)
  })

  for (const failure of ['offline', '500']) {
    test(hash + ' ẩn nháp khi kiểm tra phiên lỗi ' + failure + ' và chỉ khôi phục đúng phiên', async t => {
      const pending = Promise.withResolvers()
      const initial = { data: { role: 'user', name: 'An', session_marker: 'a' } }
      let session = initial
      const page = await mountNo9(t, { getSession: async () => session }, hash)
      const editor = () => findNode(page.root, node => node.text === 'Order form ' + expected)
      const original = editor()
      assert.ok(original)
      session = pending.promise
      page.events.focus()
      await nextTick()
      assert.ok(!editor())
      assert.match(page.html(), /Đang kiểm tra phiên/)
      pending.reject(failure === '500'
        ? new ApiError('http', { status: 500, message: 'Unavailable' })
        : new ApiError('network', { message: 'Offline' }))
      await settleNo9()
      assert.ok(!editor())
      assert.match(page.html(), /Chưa xác nhận được phiên/)
      session = failure === '500' ? initial : { data: { ...initial.data, session_marker: 'b' } }
      const retry = findNode(page.root, node => node.type === 'button' && serializeNode(node).includes('Thử lại'))
      await retry.props.onClick()
      await settleNo9()
      assert.ok(editor())
      assert.equal(editor() === original, failure === '500')
    })
  }

  test(hash + ' chỉ mở lại form khi đổi phiên dù hai tài khoản trùng thông tin hiển thị', async t => {
    const profile = { role: 'user', name: 'Nguyễn An', avatar_url: null, last_login: '2026-12-26 10:00' }
    let marker = 'session-a'
    const page = await mountNo9(t, {
      getSession: async () => ({ data: { ...profile, session_marker: marker } }),
    }, hash)
    const orderForm = () => findNode(page.root, node =>
      node.type === 'div' && serializeNode(node).endsWith('>Order form ' + expected + '</div>'))
    const original = orderForm()
    assert.ok(original)
    page.events.focus()
    await settleNo9()
    assert.equal(orderForm(), original)
    marker = 'session-b'
    page.events.focus()
    await settleNo9()
    assert.ok(orderForm())
    assert.ok(orderForm() !== original)
  })

  test(hash + ' giữ URL và cho thử lại khi tải phiên gặp lỗi 500', async t => {
    const { ApiError } = await import('../src/services/api.js')
    let calls = 0
    const page = await mountNo9(t, {
      async getSession() {
        if (++calls === 1) throw new ApiError('http', { status: 500, message: 'Unavailable' })
        return userSession
      },
    }, hash)
    assert.match(page.html(), /Chưa thể kiểm tra phiên đăng nhập/)
    assert.doesNotMatch(page.html(), /Email hoặc Login ID|Order form/)
    const retry = findNode(page.root, node => node.type === 'button' && serializeNode(node).includes('Thử lại'))
    await retry.props.onClick()
    await settleNo9()
    assert.equal(calls, 2)
    assert.equal(page.win.location.hash, hash)
    assert.ok(page.html().includes('Order form ' + expected))
  })
}

const historyData = {
  customer_id: 1, code: 'KH00001', name: 'Khách A', items: [],
  server_time: '2026-01-01 10:00:00', csrf_token: 'test-only',
}

test('No8 đổi ID hoặc đổi phiên hủy lần tải cũ và không tự điền dữ liệu khách trước đó', async t => {
  const oldForm = Promise.withResolvers()
  const resumeSession = Promise.withResolvers()
  const response = name => ({ data: { form_id: 'form', csrf_token: 'test', fields: { name, customer_type: 1 } } })
  let holdSession = false
  let originalSignal
  let switched = false
  const page = await mountNo9(t, {
    getSession: () => holdSession ? resumeSession.promise : Promise.resolve(userSession),
    openCustomerForm: ({ customerId, signal }) => {
      if (customerId === 1) {
        originalSignal = signal
        return oldForm.promise
      }
      if (switched) throw new ApiError('http', { status: 404, message: 'Không tìm thấy khách hàng.' })
      return response('Khách của User A')
    },
  }, '#customers/edit?id=1')
  assert.match(page.html(), /Đang mở biểu mẫu/)
  page.win.location.hash = '#customers/edit?id=2'
  await page.events.hashchange()
  await settleNo9()
  assert.equal(originalSignal.aborted, true)
  oldForm.resolve(response('Dữ liệu cũ của khách 1'))
  await settleNo9()
  const nameInput = () => findNode(page.root, node => node.props?.id === 'customer-name')
  assert.equal(nameInput().value, 'Khách của User A')

  holdSession = true
  const switching = page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login B' })
  await settleNo9()
  assert.equal(nameInput(), null)
  switched = true
  resumeSession.resolve({ data: { role: 'user', name: 'User B' } })
  await switching
  await settleNo9()
  assert.equal(page.win.location.hash, '#customers')
  assert.match(page.html(), /Không tìm thấy khách hàng/)
})

test('No8 ID trùng tham số quay về No6 mà không mở biểu mẫu', async t => {
  let reads = 0
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    openCustomerForm: async () => { reads++ },
  }, '#customers/edit?id=1&id=2')
  assert.equal(reads, 0)
  assert.equal(page.win.location.hash, '#customers')
  assert.match(page.html(), /Không tìm thấy khách hàng/)
})

test('Tab khách ở Home vẫn nhận đăng nhập từ tab khác sau khi ghép No9', async t => {
  let reads = 0
  const page = await mountNo9(t, {
    getSession: async () => {
      if (++reads === 1) throw new ApiError('http', { status: 401, message: 'Hết phiên.' })
      return userSession
    },
  }, '#home')
  assert.match(page.html(), /Email hoặc Login ID/)
  await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login' })
  await settleNo9()
  assert.equal(reads, 2)
  assert.match(page.html(), /app-workspace/)
})

test('No9 nhận User đăng nhập từ tab khác trước khi mở đăng ký và chuyển về Hồ sơ', async t => {
  let signedIn = false
  const page = await mountNo9(t, {
    getSession: async () => {
      if (!signedIn) throw new ApiError('http', { status: 401, message: 'Hết phiên.' })
      return userSession
    },
  })
  assert.match(page.html(), /Email hoặc Login ID/)
  signedIn = true
  await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login' })
  await settleNo9()
  assert.match(page.html(), /Trang chủ Nhân viên/)
  page.win.location.hash = '#register'
  await page.events.hashchange()
  await settleNo9()
  assert.equal(page.win.location.hash, '#profile')
  assert.match(page.html(), /Hồ sơ cá nhân/)
})

test('No9 nhận đăng nhập khi đang mở đăng ký và bỏ qua 401 cũ', async t => {
  const expired = new ApiError('http', { status: 401, message: 'Vui lòng đăng nhập lại.' })
  const pending = Promise.withResolvers()
  let getSession = async () => { throw expired }
  const page = await mountNo9(t, { getSession: () => getSession() })
  assert.match(page.html(), /Vui lòng đăng nhập lại/)
  getSession = () => pending.promise
  page.win.location.hash = '#register'
  const opening = page.events.hashchange()
  await settleNo9()
  assert.match(page.html(), /Đang kiểm tra phiên/)

  getSession = async () => userSession
  const login = page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login' })
  pending.reject(expired)
  await Promise.all([opening, login])
  await settleNo9()
  assert.equal(page.win.location.hash, '#profile')
  assert.match(page.html(), /Hồ sơ cá nhân/)
  assert.doesNotMatch(page.html(), /Vui lòng đăng nhập lại|Đang kiểm tra phiên/)
})

for (const change of ['login', 'logout']) {
  test(`No9 Back khi đang kiểm phiên đăng ký vẫn nhận ${change} từ tab khác`, async t => {
    const admin = { data: { role: 'admin', login_id: 'admin' } }
    const expired = new ApiError('http', { status: 401, message: 'Vui lòng đăng nhập lại.' })
    const guest = async () => { throw expired }
    const pending = Promise.withResolvers()
    let getSession = change === 'login' ? guest : async () => admin
    const page = await mountNo9(t, { getSession: () => getSession() })
    assert.match(page.html(), /Email hoặc Login ID/)

    getSession = () => pending.promise
    page.win.location.hash = '#register'
    const opening = page.events.hashchange()
    await settleNo9()
    page.win.location.hash = ''
    await page.events.hashchange()
    assert.match(page.html(), /Đang kiểm tra phiên/)

    getSession = change === 'login' ? async () => userSession : guest
    await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: change })
    if (change === 'login') pending.reject(expired)
    else pending.resolve(admin)
    await opening
    await settleNo9()
    assert.equal(page.win.location.hash, '')
    assert.doesNotMatch(page.html(), /Đang kiểm tra phiên|Trang chủ Quản trị viên/)
    if (change === 'login') {
      assert.match(page.html(), /Trang chủ Nhân viên/)
      assert.doesNotMatch(page.html(), /Vui lòng đăng nhập lại/)
    } else {
      assert.match(page.html(), /Email hoặc Login ID/)
      assert.doesNotMatch(page.html(), /app-workspace/)
    }
  })
}

test('No9 mở đăng ký giữa lúc đồng bộ User thì Hồ sơ không còn banner hết phiên', async t => {
  const pending = Promise.withResolvers()
  let getSession = async () => {
    throw new ApiError('http', { status: 401, message: 'Vui lòng đăng nhập lại.' })
  }
  const page = await mountNo9(t, { getSession: () => getSession() }, '#activity-new?customer_id=1')
  assert.match(page.html(), /Vui lòng đăng nhập lại/)
  getSession = () => pending.promise
  const login = page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login' })
  await settleNo9()

  getSession = async () => userSession
  page.win.location.hash = '#register'
  await page.events.hashchange()
  pending.resolve(userSession)
  await login
  await settleNo9()
  assert.equal(page.win.location.hash, '#profile')
  assert.match(page.html(), /Hồ sơ cá nhân/)
  assert.doesNotMatch(page.html(), /Vui lòng đăng nhập lại/)
})

test('No9 về đăng nhập vẫn kiểm phiên khi người dùng mở trang đăng ký', async t => {
  const page = await mountNo9(t, {
    getSession: async () => ({ data: { role: 'admin', login_id: 'admin' } }),
  })
  assert.match(page.html(), /Email hoặc Login ID/)
  page.win.location.hash = '#register'
  await page.events.hashchange()
  await settleNo9()
  assert.match(page.html(), /Trang chủ Quản trị viên/)
})

test('No9 hủy kiểm tra phiên No7 rồi Back mở lại form khi phiên mới đã được xác nhận', async t => {
  let account = userSession
  let holdNext = false
  const page = await mountNo9(t, {
    getSession: async ({ signal }) => {
      if (!holdNext) return account
      holdNext = false
      return new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      })
    },
    openCustomerForm: async () => ({ data: { form_id: 1, csrf_token: 'test-only' } }),
    request: async () => ({ data: { ...historyData, name: 'Khách B' } }),
  }, '#customers/new')
  assert.match(page.html(), /customer-name/)
  account = { data: { role: 'user', name: 'User B' } }
  holdNext = true
  const checking = page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login B' })
  await settleNo9()
  assert.doesNotMatch(page.html(), /customer-name/)
  page.win.location.hash = '#customer?id=1'
  await page.events.hashchange()
  await checking
  await settleNo9()
  assert.match(page.html(), /Khách B/)
  page.win.location.hash = '#customers/new'
  await page.events.hashchange()
  await settleNo9()
  assert.doesNotMatch(page.html(), /Chưa xác nhận được phiên|Đang kiểm tra phiên/)
  assert.match(page.html(), /customer-name/)
})

for (const route of ['#customer?id=1', '#activity-new?customer_id=1']) {
  for (const target of ['#customers', '#customers/new', '#orders']) {
    for (const load of ['đầu tiên', 'sau storage', 'sau focus']) {
      test(`No9 Back từ ${route} về ${target} khi lịch sử ${load} còn chờ phải kiểm phiên trước khi mở trang`, async t => {
        const history = Promise.withResolvers()
        const session = Promise.withResolvers()
        let loading = load === 'đầu tiên'
        let getSession = async () => userSession
        let logouts = 0
        const page = await mountNo9(t, {
          getSession: () => getSession(),
          request: async () => loading ? history.promise : { data: historyData },
          logout: async () => { logouts++ },
        }, route)
        if (!loading) {
          assert.match(page.html(), /Khách A/)
          loading = true
          if (load === 'sau storage') {
            await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'same-user' })
          } else {
            getSession = async () => ({ data: { role: 'user', name: 'User B' } })
            page.events.focus()
          }
          await settleNo9()
        }
        assert.match(page.html(), /Đang tải lịch sử/)
        getSession = () => session.promise
        page.win.location.hash = target
        const back = page.events.hashchange()
        await settleNo9()
        assert.match(page.html(), /Đang kiểm tra phiên/)
        assert.doesNotMatch(page.html(), /app-workspace/)
        session.resolve({ data: { role: 'admin', login_id: 'admin' } })
        await back
        history.resolve({ data: historyData })
        await settleNo9()
        assert.equal(logouts, 0)
        assert.equal(page.win.location.hash, '')
        assert.match(page.html(), /Email hoặc Login ID/)
        assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
        assert.doesNotMatch(page.html(), /app-workspace|Đang kiểm tra phiên|Khách A/)
      })
    }

    for (const flow of ['F5', 'Đăng ký rồi Back hai lần', 'Đăng ký nhận Admin giữa hai lần Back']) {
      test(`No9 ${route} ${flow} về ${target} khi chờ Admin chỉ hiện đăng nhập cục bộ`, async t => {
        const admin = { data: { role: 'admin', login_id: 'admin' } }
        const pending = Promise.withResolvers()
        const registering = flow !== 'F5'
        const between = flow === 'Đăng ký nhận Admin giữa hai lần Back'
        let getSession = registering ? async () => admin : () => pending.promise
        let logouts = 0
        const page = await mountNo9(t, {
          getSession: () => getSession(),
          logout: async () => { logouts++ },
        }, route)
        let opening
        if (registering) {
          assert.match(page.html(), /Email hoặc Login ID/)
          getSession = () => pending.promise
          page.win.location.hash = '#register'
          opening = page.events.hashchange()
          await settleNo9()
          page.win.location.hash = ''
          await page.events.hashchange()
          if (between) {
            pending.resolve(admin)
            await opening
            await settleNo9()
            assert.match(page.html(), /Email hoặc Login ID/)
          }
        }
        page.win.location.hash = target
        await page.events.hashchange()
        if (!between) {
          assert.match(page.html(), /Đang kiểm tra phiên/)
          pending.resolve(admin)
          await opening
        }
        await settleNo9()
        assert.equal(logouts, 0)
        assert.equal(page.win.location.hash, '')
        assert.match(page.html(), /Email hoặc Login ID/)
        assert.match(page.html(), between ? /Vui lòng đăng nhập để tiếp tục/ : /Vui lòng đăng nhập bằng tài khoản User/)
        assert.doesNotMatch(page.html(), /app-workspace|Đang kiểm tra phiên|Lịch sử chăm sóc/)
      })
    }
  }
}

for (const target of ['#customers', '#orders', '#home']) {
  for (const offline of [true, false]) {
    test(`No9 Back về ${target} bỏ phiên cũ khi tab kia logout, mất mạng=${offline}`, async t => {
      const stale = Promise.withResolvers()
      let checks = 0
      const api = createApiClient({ fetcher: async () => {
        checks++
        if (checks === 1) return activityResponse(userSession.data)
        if (offline && checks === 2) throw new TypeError('offline')
        if (checks === (offline ? 3 : 2)) return stale.promise
        return Response.json({
          success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
        }, { status: 401 })
      } })
      const page = await mountNo9(t, api, target)
      page.win.location.hash = '#customer?id=1'
      const entering = page.events.hashchange()
      await settleNo9()
      if (offline) assert.match(page.html(), /Thử lại/)
      page.win.location.hash = target
      const back = page.events.hashchange()
      await settleNo9()
      assert.match(page.html(), /Đang kiểm tra phiên/)
      page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'logout' })
      await settleNo9()
      stale.resolve(activityResponse(userSession.data))
      await Promise.all([entering, back])
      await settleNo9()
      assert.match(page.html(), /Email hoặc Login ID/)
      assert.doesNotMatch(page.html(), /app-workspace|Thử lại|Đang kiểm tra phiên/)
      assert.equal(checks, offline ? 4 : 3)
    })
  }

  test(`No9 Back khi mất mạng về ${target} thử lại phiên ngay tại đích`, async t => {
    let checks = 0
    const page = await mountNo9(t, {
      getSession: async () => {
        checks++
        if (checks === 2 || checks === 3) throw new TypeError('offline')
        return userSession
      },
    }, target)
    page.win.location.hash = '#customer?id=1'
    await page.events.hashchange()
    await settleNo9()
    assert.match(page.html(), /Thử lại/)
    page.win.location.hash = target
    await page.events.hashchange()
    await settleNo9()
    assert.equal(checks, 3)
    assert.match(page.html(), /Thử lại/)
    assert.doesNotMatch(page.html(), /Email hoặc Login ID|app-workspace/)
    findNode(page.root, el => el.type === 'button').props.onClick()
    await settleNo9()
    assert.equal(checks, 4)
    assert.equal(page.win.location.hash, target)
    assert.match(page.html(), /app-workspace/)
  })
}

for (const outcome of ['ok', 'network', 'invalid-response', 'activity_missing']) {
  test(`No9 báo hai thẻ hết hiệu lực sau DELETE ${outcome} và chỉ đồng bộ khi GET thành công`, async t => {
    await checkDeleteSync(t, outcome)
  })
}

test('No9 thử lại GET sau DELETE mất kết nối nhắc người dùng khi dòng vẫn còn', async t => {
  await checkDeleteSync(t, 'network', true)
})

async function checkDeleteSync(t, outcome, stillPresent = false) {
  const calls = []
  const events = []
  const reload = Promise.withResolvers()
  const api = { request: async (_, { method = 'GET' }) => {
    calls.push(method)
    if (method === 'DELETE') {
      if (outcome === 'ok') return {}
      if (outcome === 'activity_missing') {
        throw new ApiError('http', { status: 404, errors: { reason: outcome } })
      }
      throw new ApiError(outcome, { status: 200 })
    }
    if (calls.length === 3) return reload.promise
    const present = calls.length === 1 || stillPresent
    return { data: { ...historyData,
      last_activity_at: present ? historyData.server_time : null,
      next_contact_at: present ? '2026-01-02 10:00:00' : null,
      items: present ? [{ id: 5, activity_type: 1, activity_at: historyData.server_time }] : [],
    } }
  } }
  const component = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/CustomerActivities.vue', import.meta.url)), 'cards',
    { vue: await import('vue'), apiModule: { api }, activity: await import('../src/services/activity.js') }
  )
  globalThis.window = { confirm: () => true }
  const app = createHeadlessApp(component, {
    customer_id: 1, showCards: false,
    onInvalidated: data => events.push(['invalidated', data]),
    onSynced: data => events.push(['synced', data]),
  })
  const root = makeRootContainer()
  t.after(() => { app.unmount(); delete globalThis.window })
  app.mount(root)
  await settleNo9()
  const click = () => findNode(root, el => el.type === 'button').props.onClick()
  click()
  await settleNo9()
  assert.deepEqual(events[1], ['invalidated', { customer_id: 1 }])
  reload.reject(new TypeError('offline'))
  await settleNo9()
  assert.equal(events.length, 2)
  assert.match(serializeNode(root), /Thử lại/)
  click()
  await settleNo9()
  assert.deepEqual(calls, ['GET', 'DELETE', 'GET', 'GET'])
  if (stillPresent) {
    assert.match(serializeNode(root), /vẫn còn trong lịch sử/)
    assert.deepEqual(events[2], events[0])
  } else {
    assert.doesNotMatch(serializeNode(root), /vẫn còn trong lịch sử/)
    assert.deepEqual(events[2], ['synced', { customer_id: 1, last_activity_at: null, next_contact_at: null }])
  }
}

test('No9 bỏ cả phiên và lịch sử cũ khi tab khác đổi tài khoản giữa hai yêu cầu', async t => {
  const oldSession = Promise.withResolvers()
  const oldHistory = Promise.withResolvers()
  const newSession = Promise.withResolvers()
  const sessions = [userSession, oldSession.promise, newSession.promise]
  const page = await mountNo9(t, {
    getSession: () => sessions.shift(),
    request: () => oldHistory.promise,
  })
  page.events.focus()
  page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
  oldSession.resolve(userSession)
  oldHistory.resolve({ data: historyData })
  await settleNo9()
  assert.doesNotMatch(page.html(), /Khách A/)
  assert.match(page.html(), /Đang kiểm tra phiên/)
  newSession.resolve({ data: { role: 'admin', login_id: 'admin' } })
  await settleNo9()
  assert.doesNotMatch(page.html(), /Khách A|Đang kiểm tra phiên/)
})

test('No9 nhận thông báo khi tab khác tự đăng xuất vì sai vai trò', async t => {
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    logout: async () => ({ data: null }),
  }, '#customers')
  const notifications = []
  page.win.localStorage.setItem = (key, value) => {
    if (value) notifications.push(key)
  }
  page.win.location.hash = '#users'
  await page.events.hashchange()
  await settleNo9()
  assert.match(page.html(), /Email hoặc Login ID/)
  assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
})

test('No9 bỏ lịch sử cũ và kiểm lại phiên khi tab khác đổi tài khoản giữa lúc đăng xuất lỗi mạng', async t => {
  const logout = Promise.withResolvers()
  const oldHistory = Promise.withResolvers()
  const sessions = [userSession, { data: { role: 'admin', login_id: 'admin' } }]
  const page = await mountNo9(t, {
    getSession: () => sessions.shift(),
    request: () => oldHistory.promise,
    logout: () => logout.promise,
  })
  const pending = findNode(page.root, el => el.props?.onLogout).props.onLogout()
  page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
  await settleNo9()
  const waiting = page.html()
  logout.reject(new TypeError('offline'))
  await pending
  oldHistory.resolve({ data: historyData })
  await settleNo9()
  assert.doesNotMatch(page.html(), /Khách A|Đang kiểm tra phiên/)
  assert.match(page.html(), /Trang chủ Quản trị viên/)
  assert.match(waiting, /Đang kiểm tra phiên/)
})

for (const route of ['#customer?id=1', '#activity-new?customer_id=1']) {
  test(`No9 thử lại phiên khi mất mạng lúc mở ${route}`, async t => {
    const calls = []
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/session.php')) {
        calls.push('session')
        if (calls.length === 2) throw new TypeError('offline')
        return activityResponse(userSession.data)
      }
      calls.push('history')
      return activityResponse(historyData)
    } })
    const page = await mountNo9(t, api, '#customers')
    page.win.location.hash = route
    await page.events.hashchange()
    await settleNo9()
    assert.match(page.html(), /Thử lại/)
    assert.doesNotMatch(page.html(), /Email hoặc Login ID|Khách A/)
    assert.deepEqual(calls, ['session', 'session'])
    findNode(page.root, el => el.type === 'button').props.onClick()
    await settleNo9()
    assert.equal(page.win.location.hash, route)
    assert.match(page.html(), /Khách A/)
    assert.deepEqual(calls, ['session', 'session', 'session', 'history'])
  })

  for (const mode of ['Back', 'No6', 'storage']) {
    test(`No9 đổi hash ${mode} ${route} giữ Admin và về đăng nhập cục bộ`, async t => {
      const admin = { data: { role: 'admin', login_id: 'admin' } }
      const history = Promise.withResolvers()
      const calls = []
      let session = mode === 'Back' ? admin : userSession
      const page = await mountNo9(t, {
        getSession: async () => session,
        request: () => { calls.push('history'); return history.promise },
        logout: async () => calls.push('logout'),
      }, mode === 'Back' ? '#home' : '#customers')
      page.win.localStorage.setItem = () => calls.push('notify')
      if (mode !== 'storage') session = admin
      page.win.location.hash = route
      await page.events.hashchange()
      await settleNo9()
      if (mode === 'storage') {
        assert.match(page.html(), /Đang tải lịch sử/)
        session = admin
        page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
        await settleNo9()
      }
      history.resolve({ data: historyData })
      await settleNo9()
      assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
      assert.equal(page.win.location.hash, '')
      assert.doesNotMatch(page.html(), /Khách A|Trang chủ Quản trị viên/)
      assert.deepEqual(calls, mode === 'storage' ? ['history'] : [])
    })
  }

  test(`No9 F5 ${route} giữ phiên Admin khi GET đầu tiên trả Admin trước storage`, async t => {
    const first = Promise.withResolvers()
    const calls = []
    const page = await mountNo9(t, {
      getSession: () => first.promise,
      request: async () => { calls.push('history'); return { data: historyData } },
      logout: async () => calls.push('logout'),
    }, route)
    page.win.localStorage.setItem = () => calls.push('notify')
    page.events.focus()
    first.resolve({ data: { role: 'admin', login_id: 'admin' } })
    await settleNo9()
    assert.deepEqual(calls, [])
    assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
    page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
    await settleNo9()
    assert.equal(page.win.location.hash, '')
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.doesNotMatch(page.html(), /Khách A|Trang chủ Quản trị viên|Đang kiểm tra phiên/)
    assert.deepEqual(calls, [])
  })

  test(`No9 F5 ${route} về đăng nhập khi đổi sang Admin, giữ phiên tab kia`, async t => {
    const first = Promise.withResolvers()
    const sessions = [first.promise, { data: { role: 'admin', login_id: 'admin' } }]
    const calls = []
    const page = await mountNo9(t, {
      getSession: () => sessions.shift(),
      request: async () => { calls.push('history'); return { data: historyData } },
      logout: async () => { calls.push('logout') },
    }, route)
    page.win.localStorage.setItem = () => calls.push('notify')
    page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
    await settleNo9()
    first.resolve(userSession)
    await settleNo9()
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
    assert.doesNotMatch(page.html(), /Khách A|Trang chủ Quản trị viên|Đang kiểm tra phiên/)
    assert.equal(page.win.location.hash, '')
    assert.deepEqual(calls, [])
  })

  test(`No9 F5 ${route} đổi sang Admin khi đang tải lịch sử đầu tiên`, async t => {
    const history = Promise.withResolvers()
    const sessions = [userSession, { data: { role: 'admin', login_id: 'admin' } }]
    const page = await mountNo9(t, {
      getSession: () => sessions.shift(),
      request: () => history.promise,
      logout: () => assert.fail('Không đăng xuất Admin ở tab khác'),
    }, route)
    assert.match(page.html(), /Đang tải lịch sử/)
    const notifications = []
    page.win.localStorage.setItem = key => notifications.push(key)
    page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
    await settleNo9()
    history.resolve({ data: historyData })
    await settleNo9()
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
    assert.doesNotMatch(page.html(), /Khách A|Trang chủ Quản trị viên|Đang kiểm tra phiên/)
    assert.equal(page.win.location.hash, '')
    assert.deepEqual(notifications, [])
  })

  for (const event of ['focus', 'visibilitychange']) {
    test(`No9 F5 ${route} nhận Admin qua ${event} trước storage khi lịch sử còn chờ`, async t => {
      const history = Promise.withResolvers()
      const sessions = [userSession, { data: { role: 'admin', login_id: 'admin' } }]
      const calls = []
      const page = await mountNo9(t, {
        getSession: () => sessions.shift(),
        request: () => history.promise,
        logout: async () => calls.push('logout'),
      }, route)
      assert.match(page.html(), /Đang tải lịch sử/)
      page.win.localStorage.setItem = () => calls.push('notify')
      page.events[event]()
      await settleNo9()
      assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
      page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
      history.resolve({ data: historyData })
      await settleNo9()
      assert.match(page.html(), /Email hoặc Login ID/)
      assert.doesNotMatch(page.html(), /Khách A|Trang chủ Quản trị viên|Đang kiểm tra phiên/)
      assert.equal(page.win.location.hash, '')
      assert.deepEqual(calls, [])
    })
  }

  for (const outcome of ['200', '401', 'mất phản hồi rồi GET 401']) {
    test(`No9 ${route} nhận đăng nhập Admin mới sau logout ${outcome}`, async t => {
      const expired = new ApiError('http', { status: 401, message: 'Hết phiên.' })
      let session = userSession
      let logouts = 0
      const page = await mountNo9(t, {
        getSession: async () => {
          if (!session) throw expired
          return session
        },
        request: async () => ({ data: historyData }),
        logout: async () => {
          logouts++
          session = null
          if (outcome === '401') throw expired
          if (outcome !== '200') throw new TypeError('offline')
        },
      }, route)
      assert.match(page.html(), /Khách A/)
      await findNode(page.root, el => el.props?.onLogout).props.onLogout()
      await settleNo9()
      assert.match(page.html(), /Email hoặc Login ID/)
      session = { data: { role: 'admin', login_id: 'admin' } }
      await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'new-login' })
      await settleNo9()
      assert.equal(logouts, 1)
      assert.match(page.html(), /Trang chủ Quản trị viên/)
      assert.doesNotMatch(page.html(), /Khách A|Email hoặc Login ID|Đã đăng xuất|Hết phiên/)
    })
  }

  for (const event of ['storage', 'focus', 'visibilitychange']) {
    test(`No9 ${route} nhận Admin mới sau khi tab khác logout và ${event} xác nhận 401`, async t => {
      let session = userSession
      let logouts = 0
      const page = await mountNo9(t, {
        getSession: async () => {
          if (!session) throw new ApiError('http', { status: 401, message: 'Hết phiên.' })
          return session
        },
        request: async () => ({ data: historyData }),
        logout: async () => { logouts++ },
      }, route)
      assert.match(page.html(), /Khách A/)
      session = null
      await page.events[event]({ key: 'crm_t2_session_sync_ts', newValue: 'logout' })
      await settleNo9()
      assert.match(page.html(), /Email hoặc Login ID/)
      assert.doesNotMatch(page.html(), /Khách A|app-workspace/)

      session = { data: { role: 'admin', login_id: 'admin' } }
      await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'new-login' })
      await settleNo9()
      assert.match(page.html(), /Trang chủ Quản trị viên/)
      assert.doesNotMatch(page.html(), /Khách A|Email hoặc Login ID|workspace-banner/)
      assert.equal(logouts, 0)
    })
  }

  test(`No9 ${route} bỏ qua Admin cũ nhưng nhận Admin mới sau khi tab khác logout`, async t => {
    const admin = { data: { role: 'admin', login_id: 'admin' } }
    let session = admin
    let logouts = 0
    const page = await mountNo9(t, {
      getSession: async () => {
        if (!session) throw new ApiError('http', { status: 401, message: 'Hết phiên.' })
        return session
      },
      logout: async () => { logouts++ },
    }, route)
    const notify = newValue => page.events.storage({ key: 'crm_t2_session_sync_ts', newValue })
    await notify('delayed-admin')
    assert.match(page.html(), /Vui lòng đăng nhập bằng tài khoản User/)
    session = null
    await notify('logout')
    assert.match(page.html(), /Email hoặc Login ID/)
    session = admin
    await notify('new-login')
    await settleNo9()
    assert.match(page.html(), /Trang chủ Quản trị viên/)
    assert.doesNotMatch(page.html(), /Email hoặc Login ID|workspace-banner/)
    assert.equal(logouts, 0)
  })

  test(`No9 ${route} đã tải xong vẫn về Home khi đổi sang Admin`, async t => {
    const sessions = [userSession, { data: { role: 'admin', login_id: 'admin' } }]
    const page = await mountNo9(t, {
      getSession: () => sessions.shift(),
      request: async () => ({ data: historyData }),
    }, route)
    assert.match(page.html(), /Khách A/)
    page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
    await settleNo9()
    assert.match(page.html(), /Trang chủ Quản trị viên/)
    assert.doesNotMatch(page.html(), /Khách A/)
  })

  test(`No9 ${route} xác nhận hết phiên khi có mạng lại sau hai phản hồi bị mất`, async t => {
    let logouts = 0
    let offline = true
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/logout.php')) {
        logouts++
        return { status: 200, text: async () => { throw new TypeError('offline') } }
      }
      if (!url.pathname.endsWith('/session.php')) return activityResponse(historyData)
      if (!logouts) return activityResponse(userSession.data)
      if (offline) throw new TypeError('offline')
      return Response.json({
        success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
      }, { status: 401 })
    } })
    const page = await mountNo9(t, api, route)
    const notifications = []
    page.win.localStorage.setItem = key => notifications.push(key)
    await findNode(page.root, el => el.props?.onLogout).props.onLogout()
    await settleNo9()
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.deepEqual(notifications, [])
    offline = false
    page.events.focus()
    await settleNo9()
    page.events.focus()
    await settleNo9()
    assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
    assert.equal(logouts, 1)
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.doesNotMatch(page.html(), /Khách A|Đang kiểm tra phiên/)
  })

  test(`No9 ${route} F5 sau khi mất hai phản hồi chỉ báo hết phiên một lần`, async t => {
    const browser = createWindowStub()
    const stored = new Map()
    browser.win.sessionStorage = {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: key => stored.delete(key),
    }
    const notifications = []
    browser.win.localStorage.setItem = key => notifications.push(key)
    let logouts = 0
    let offline = true
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/logout.php')) {
        logouts++
        throw new TypeError('offline')
      }
      if (!url.pathname.endsWith('/session.php')) return activityResponse(historyData)
      if (!logouts) return activityResponse(userSession.data)
      if (offline) throw new TypeError('offline')
      return Response.json({
        success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
      }, { status: 401 })
    } })
    let unmount
    t.after(() => unmount?.())
    const reload = async () => {
      unmount?.()
      return mountNo9({ after: fn => { unmount = fn } }, api, browser.win.location.hash, browser)
    }
    const page = await mountNo9({ after: fn => { unmount = fn } }, api, route, browser)
    await findNode(page.root, el => el.props?.onLogout).props.onLogout()
    await settleNo9()
    await reload()
    assert.deepEqual(notifications, [])
    offline = false
    const login = await reload()
    assert.match(login.html(), /Email hoặc Login ID/)
    assert.doesNotMatch(login.html(), /Khách A|Đang kiểm tra phiên/)
    assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
    await reload()
    assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
    assert.equal(logouts, 1)
  })
}

for (const route of ['#customer?id=1', '#activity-new?customer_id=1', '#customers', '#orders', '#users']) {
  test(`No9 nhận thông báo khi F5 giữa POST đăng xuất từ ${route}`, async t => {
    const browser = createWindowStub()
    const stored = new Map()
    browser.win.sessionStorage = {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: key => stored.delete(key),
    }
    const notifications = []
    browser.win.localStorage.setItem = key => notifications.push(key)
    let logouts = 0
    const pending = Promise.withResolvers()
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/logout.php')) {
        logouts++
        return pending.promise
      }
      if (!url.pathname.endsWith('/session.php')) return activityResponse(historyData)
      if (!logouts) return activityResponse(userSession.data)
      return Response.json({
        success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
      }, { status: 401 })
    } })
    let unmount
    const page = await mountNo9({ after: fn => { unmount = fn } }, api, route, browser)
    if (route !== '#users') findNode(page.root, el => el.props?.onLogout).props.onLogout()
    await settleNo9()
    unmount()
    assert.equal(logouts, 1)
    assert.deepEqual(notifications, [])
    const login = await mountNo9(t, api, route, browser)
    assert.match(login.html(), /Email hoặc Login ID/)
    assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
    assert.equal(logouts, 1)
  })
}

function activityApi(fetcher) {
  return { ...createApiClient({ fetcher }), getSession: async () => userSession }
}

function activityResponse(data) {
  return Response.json({ success: true, code: 200, message: 'OK', data, errors: {} })
}

test('No9 bỏ GET cũ khi mất phản hồi logout sau khi PHP đã hủy phiên', async t => {
  const history = Promise.withResolvers()
  const expired = Promise.withResolvers()
  let signedIn = true
  const api = createApiClient({ fetcher: async url => {
    if (url.pathname.endsWith('/session.php')) {
      return signedIn ? activityResponse(userSession.data) : expired.promise
    }
    if (url.pathname.endsWith('/logout.php')) {
      signedIn = false
      return { status: 200, text: async () => { throw new TypeError('offline') } }
    }
    return history.promise
  } })
  const page = await mountNo9(t, api)
  const notifications = []
  page.win.localStorage.setItem = (key, value) => {
    if (value) notifications.push(key)
  }
  const pending = findNode(page.root, el => el.props?.onLogout).props.onLogout()
  await settleNo9()
  history.resolve(activityResponse(historyData))
  await settleNo9()
  assert.doesNotMatch(page.html(), /Khách A/)
  assert.match(page.html(), /Đang kiểm tra phiên/)
  expired.resolve(Response.json({
    success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
  }, { status: 401 }))
  await pending
  await settleNo9()
  assert.match(page.html(), /Email hoặc Login ID/)
  assert.doesNotMatch(page.html(), /Khách A|Đang kiểm tra phiên/)
  assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
})

for (const source of ['No6', 'No11', 'sai vai trò']) {
  test(`No9 được báo hết phiên khi tab khác mất phản hồi đăng xuất từ ${source}`, async t => {
    let ended = false
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/logout.php')) {
        ended = true
        return { status: 200, text: async () => { throw new TypeError('offline') } }
      }
      if (!ended) return activityResponse(userSession.data)
      return Response.json({
        success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
      }, { status: 401 })
    } })
    const page = await mountNo9(t, api, source === 'No11' ? '#orders' : '#customers')
    const notifications = []
    page.win.localStorage.setItem = (key, value) => {
      if (value) notifications.push(key)
    }
    if (source === 'sai vai trò') {
      page.win.location.hash = '#users'
      await page.events.hashchange()
    } else {
      await findNode(page.root, el => el.props?.onLogout).props.onLogout()
    }
    await settleNo9()
    assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
    assert.match(page.html(), /Email hoặc Login ID/)
  })
}

for (const mode of ['No6', 'No11', 'No9', 'sai vai trò', 'thử lại', 'focus']) {
  test(`No9 nhận đúng một thông báo khi xác nhận hết phiên 401 qua ${mode}`, async t => {
    const recover = mode === 'thử lại' || mode === 'focus'
    let logoutCount = 0
    let lostCheck = false
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/logout.php')) {
        logoutCount++
        if (recover && logoutCount === 1) throw new TypeError('offline')
      } else if (url.pathname.endsWith('/session.php')) {
        if (!logoutCount) return activityResponse(userSession.data)
        if (recover && !lostCheck) {
          lostCheck = true
          throw new TypeError('offline')
        }
      } else return activityResponse(historyData)
      return Response.json({
        success: false, code: 401, message: 'Hết phiên.', data: null, errors: {},
      }, { status: 401 })
    } })
    const route = mode === 'No9' ? '#customer?id=1' : mode === 'No11' ? '#orders' : '#customers'
    const page = await mountNo9(t, api, route)
    const notifications = []
    page.win.localStorage.setItem = (key, value) => {
      if (value) notifications.push(key)
    }
    const logout = () => findNode(page.root, el => el.props?.onLogout).props.onLogout()
    if (mode === 'sai vai trò') {
      page.win.location.hash = '#users'
      await page.events.hashchange()
    } else {
      await logout()
    }
    await settleNo9()
    if (recover) {
      assert.deepEqual(notifications, [])
      assert.match(page.html(), /thử đăng xuất lại/i)
      if (mode === 'focus') page.events.focus()
      else await logout()
      await settleNo9()
    }
    assert.deepEqual(notifications, ['crm_t2_session_sync_ts'])
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.equal(logoutCount, mode === 'thử lại' ? 2 : 1)
  })
}

for (const [route, offline] of [['#customers', false], ['#orders', true]]) {
  test(`No9 không nhận báo hết phiên khi ${route} mất phản hồi và GET phiên ${offline ? 'lỗi mạng' : 'trả 200'}`, async t => {
    let logoutStarted = false
    const api = createApiClient({ fetcher: async url => {
      if (url.pathname.endsWith('/logout.php')) {
        logoutStarted = true
        throw new TypeError('offline')
      }
      if (logoutStarted && offline) throw new TypeError('offline')
      return activityResponse(userSession.data)
    } })
    const page = await mountNo9(t, api, route)
    let notified = false
    page.win.localStorage.setItem = () => { notified = true }
    await findNode(page.root, el => el.props?.onLogout).props.onLogout()
    await settleNo9()
    assert.equal(notified, false)
    assert.equal(page.win.location.hash, route)
    assert.match(page.html(), /thử đăng xuất lại/i)
    assert.doesNotMatch(page.html(), /Email hoặc Login ID|Đang kiểm tra phiên/)
  })
}

test('No9 về No6 sau 404 không che lỗi đăng xuất tiếp theo', async t => {
  const api = activityApi(async url => {
    if (url.pathname.endsWith('/logout.php')) throw new TypeError('offline')
    return Response.json({
      success: false, code: 404, message: 'Không tìm thấy khách hàng.', data: null, errors: {},
    }, { status: 404 })
  })
  const page = await mountNo9(t, api)
  assert.equal(page.win.location.hash, '#customers')
  assert.match(page.html(), /Không tìm thấy khách hàng/)
  await findNode(page.root, el => el.props?.onLogout).props.onLogout()
  await settleNo9()
  assert.match(page.html(), /thử đăng xuất lại/i)
  assert.doesNotMatch(page.html(), /Không tìm thấy khách hàng/)
})

test('No9 cho thử lại khi 404 trả HTML thay vì báo sai chủ và chuyển về No6', async t => {
  const page = await mountNo9(t, activityApi(async () => new Response('<html/>', { status: 404 })))
  assert.match(page.html(), /Thử lại/)
  assert.equal(page.win.location.hash, '#customer?id=1')
})

test('No9 cho thử lại khi server_time thiếu hoặc sai, chỉ hiện dữ liệu sau GET hợp lệ', async t => {
  const times = [undefined, 'sai', '2026-02-30 10:00:00', historyData.server_time]
  const api = activityApi(async () => activityResponse({ ...historyData, server_time: times.shift() }))
  const page = await mountNo9(t, api)
  for (let i = 0; i < 3; i++) {
    assert.match(page.html(), /Thử lại/)
    assert.doesNotMatch(page.html(), /Khách A|Chưa chăm sóc/)
    findNode(page.root, el => el.type === 'button').props.onClick()
    await settleNo9()
  }
  assert.match(page.html(), /Khách A/)
  assert.doesNotMatch(page.html(), /Thử lại/)
})

for (const skew of [20000, -20000]) {
  test(`No9 kiểm lại giờ khi GET chậm và đồng hồ lệch ${skew} ms`, async t => {
    let elapsed = 0
    let reads = 0
    t.mock.method(Date, 'now', () => Date.parse('2026-01-01T03:00:00Z') + skew + elapsed)
    t.mock.method(performance, 'now', () => elapsed)
    const page = await mountNo9(t, {
      getSession: async () => userSession,
      request: async () => {
        elapsed = 30000
        reads++
        return { data: { ...historyData,
          server_time: skew < 0 && reads === 1 ? historyData.server_time : '2026-01-01 10:00:30',
          next_contact_at: skew < 0 ? '2026-01-01 10:00:20' : '2026-01-01 10:00:40',
        } }
      },
    })
    assert.equal(page.html().includes('class="due"'), skew < 0)
    assert.equal(reads, 2)
  })
}

test('No9 lấy giờ mặc định mới khi cả hai lần tải trang thêm đều chậm', async t => {
  let elapsed = 0
  let reads = 0
  t.mock.method(performance, 'now', () => elapsed)
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    request: async (_, { query, csrfToken }) => {
      if (query.clock_only) {
        assert.equal(csrfToken, historyData.csrf_token)
        return { data: { server_time: '2026-01-01 10:01:00' } }
      }
      elapsed += 30000
      return { data: { ...historyData,
        server_time: ++reads === 1 ? historyData.server_time : '2026-01-01 10:00:30',
      } }
    },
  }, '#activity-new?customer_id=1')
  assert.equal(reads, 2)
  assert.match(page.html(), /default-time="2026-01-01 10:01:00"/)
  assert.doesNotMatch(page.html(), /Kết nối chậm/)
})

test('No9 lấy giờ bị invalid_csrf cho thử lại và nhận token mới, không tự gửi POST', async t => {
  let elapsed = 0
  let reads = 0
  let samples = 0
  const calls = []
  t.mock.method(performance, 'now', () => elapsed)
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    request: async (_, opts) => {
      calls.push(opts.method || 'GET')
      if (opts.query.clock_only) {
        assert.equal(opts.csrfToken, reads < 3 ? 'old' : 'new')
        if (++samples === 1) {
          throw new ApiError('http', { status: 403, errors: { reason: 'invalid_csrf' } })
        }
        return { data: { server_time: '2026-01-01 10:00:10' } }
      }
      elapsed += 2000
      return { data: { ...historyData, csrf_token: ++reads < 3 ? 'old' : 'new' } }
    },
  }, '#activity-new?customer_id=1')
  assert.match(page.html(), /Thử lại/)
  assert.doesNotMatch(page.html(), /Email hoặc Login ID|Khách A/)
  assert.equal(samples, 1)
  await findNode(page.root, el => el.type === 'button').props.onClick()
  await settleNo9()
  assert.match(page.html(), /default-time="2026-01-01 10:00:10"/)
  assert.doesNotMatch(page.html(), /Email hoặc Login ID|Thử lại/)
  assert.deepEqual(calls, Array(6).fill('GET'))
})

for (const reason of ['session_required', 'wrong_role']) {
  test(`No9 lấy giờ bị ${reason} vẫn về đăng nhập`, async t => {
    let elapsed = 0
    t.mock.method(performance, 'now', () => elapsed)
    const page = await mountNo9(t, {
      getSession: async () => userSession,
      request: async (_, { query }) => {
        if (query.clock_only) throw new ApiError('http', { status: 403, errors: { reason } })
        elapsed += 2000
        return { data: historyData }
      },
    }, '#activity-new?customer_id=1')
    assert.match(page.html(), /Email hoặc Login ID/)
    assert.doesNotMatch(page.html(), /Khách A|Thử lại/)
  })
}

test('No9 DELETE 500 đã rollback giữ hai thẻ độc lập khi GET chậm, mất mạng rồi thử lại', async t => {
  const methods = []
  const retry = Promise.withResolvers()
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    request: async (_, { method = 'GET' }) => {
      methods.push(method)
      if (method === 'DELETE') throw new ApiError('http', { status: 500, message: 'Rollback' })
      if (methods.length === 3) return retry.promise
      return { data: {
        ...historyData, last_activity_at: '2025-10-01 10:00:00',
        next_contact_at: methods.length === 1 ? '2025-10-02 10:00:00' : '2025-10-03 10:00:00',
        items: [{ id: 5, activity_type: 1, activity_at: '2025-10-01 10:00:00' }],
      } }
    },
  })
  page.win.confirm = () => true
  const click = label => findNode(page.root,
    el => el.type === 'button' && serializeNode(el).includes(label)).props.onClick()
  const checkCards = () => {
    assert.match(page.html(), /<dd[^>]*>2025-10-01 10:00:00<\/dd>/)
    assert.match(page.html(), /<dd[^>]*>2025-10-02 10:00:00<\/dd>/)
    assert.doesNotMatch(page.html(), /Gọi điện|Thêm chăm sóc/)
  }
  click('Xóa')
  await settleNo9()
  checkCards()
  click('Thử lại')
  await settleNo9()
  assert.match(page.html(), /Đang tải lịch sử/)
  checkCards()
  retry.reject(new ApiError('network', { message: 'Offline' }))
  await settleNo9()
  checkCards()
  assert.match(page.html(), /Chưa thể cập nhật lịch sử/)
  click('Thử lại')
  await settleNo9()
  assert.deepEqual(methods, ['GET', 'DELETE', 'GET', 'GET'])
  assert.match(page.html(), /<dd[^>]*>2025-10-03 10:00:00<\/dd>/)
  assert.match(page.html(), /Gọi điện/)
})

test('No9 DELETE 500 đã rollback giữ hai thẻ trang cha và chỉ thử lại GET', async t => {
  const calls = []
  const events = []
  const data = { ...historyData, last_activity_at: historyData.server_time,
    next_contact_at: '2026-01-02 10:00:00',
    items: [{ id: 5, activity_type: 1, activity_at: historyData.server_time }],
  }
  const api = { request: async (_, { method = 'GET' }) => {
    calls.push(method)
    if (method === 'DELETE') throw new ApiError('http', { status: 500, message: 'Rollback' })
    return { data }
  } }
  const component = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/CustomerActivities.vue', import.meta.url)), 'rollback-cards',
    { vue: await import('vue'), apiModule: { api }, activity: await import('../src/services/activity.js') }
  )
  globalThis.window = { confirm: () => true }
  const root = makeRootContainer()
  const app = createHeadlessApp(component, {
    customer_id: 1, showCards: false,
    onInvalidated: value => events.push(['invalidated', value]),
    onSynced: value => events.push(['synced', value]),
  })
  t.after(() => { app.unmount(); delete globalThis.window })
  app.mount(root)
  await settleNo9()
  const original = events[0]
  findNode(root, el => el.type === 'button').props.onClick()
  await settleNo9()
  assert.match(serializeNode(root), /Thử lại/)
  assert.deepEqual(events, [original])
  findNode(root, el => el.type === 'button').props.onClick()
  await settleNo9()
  assert.deepEqual(calls, ['GET', 'DELETE', 'GET'])
  assert.deepEqual(events, [original, original])
  assert.match(serializeNode(root), /Gọi điện/)
})

test('No9 không dùng giờ lỗi, chỉ lấy giờ một lần mỗi lượt và cảnh báo nếu vẫn chậm', async t => {
  let elapsed = 0
  let samples = 0
  t.mock.method(performance, 'now', () => elapsed)
  const page = await mountNo9(t, {
    getSession: async () => userSession,
    request: async (_, { query }) => {
      elapsed += 2000
      if (!query.clock_only) return { data: historyData }
      return { data: { server_time: ++samples === 1 ? 'sai' : '2026-01-01 10:00:10' } }
    },
  }, '#activity-new?customer_id=1')
  assert.match(page.html(), /Thử lại/)
  assert.doesNotMatch(page.html(), /Khách A/)
  await findNode(page.root, el => el.type === 'button').props.onClick()
  await settleNo9()
  assert.equal(samples, 2)
  assert.match(page.html(), /Kết nối chậm/)
  assert.match(page.html(), /default-time="2026-01-01 10:00:10"/)
})

for (const delayed of [true, false]) {
  test(`No9 đồng hồ khi GET chậm 30 giây do ${delayed ? 'truyền dữ liệu' : 'xử lý trước khi lấy giờ'}`, async t => {
    const start = Date.parse('2026-01-01T03:00:00Z')
    let now = start
    t.mock.method(Date, 'now', () => now)
    t.mock.method(performance, 'now', () => now - start)
    const page = await mountNo9(t, {
      getSession: async () => userSession,
      request: async () => {
        const first = now === start
        if (first) now += 30000
        return { data: { ...historyData,
          server_time: delayed && first ? historyData.server_time : '2026-01-01 10:00:30',
          next_contact_at: delayed ? '2026-01-01 10:00:20' : '2026-01-01 10:00:40',
        } }
      },
    })
    assert.equal(page.html().includes('class="due"'), delayed)
  })
}

test('No9 báo lỗi khi mất kết nối lúc đọc 422 và giữ trang thêm', async t => {
  const api = activityApi(async (_, { method }) => method === 'GET'
    ? activityResponse(historyData)
    : { status: 422, text: async () => { throw new TypeError('offline') } })
  const page = await mountNo9(t, api, '#activity-new?customer_id=1')
  const save = findNode(page.root, el => el.type === 'button')
  save.props.onClick()
  await settleNo9()
  assert.match(page.html(), /Chưa xác nhận được kết quả lưu/)
  assert.equal(findNode(page.root, el => el.type === 'button'), save)
})

function csrfRejected() {
  return Response.json({
    success: false, code: 403, message: 'Vui lòng tải lại trang.',
    data: null, errors: { reason: 'invalid_csrf' },
  }, { status: 403 })
}

test('No9 cập nhật token qua GET, giữ form và chỉ gửi lại khi người dùng bấm Lưu', async t => {
  const requests = []
  const api = activityApi(async (_, { method, headers }) => {
    requests.push([method, headers.get('X-CSRF-Token')])
    if (method === 'GET') {
      return activityResponse({ ...historyData, csrf_token: requests.length === 1 ? 'first' : 'second' })
    }
    return requests.length === 2 ? csrfRejected() : activityResponse(null)
  })
  const page = await mountNo9(t, api, '#activity-new?customer_id=1')
  const save = findNode(page.root, el => el.type === 'button')
  save.props.onClick()
  await settleNo9()
  assert.deepEqual(requests, [['GET', null], ['POST', 'first'], ['GET', null]])
  assert.equal(findNode(page.root, el => el.type === 'button'), save)
  assert.match(page.html(), /Lưu lại/)
  save.props.onClick()
  await settleNo9()
  assert.deepEqual(requests.at(-1), ['POST', 'second'])
  assert.equal(page.win.location.hash, '#customer?id=1')
})

test('No9 xóa form khi kiểm tra lại CSRF phát hiện phiên đã hết', async t => {
  const responses = [
    activityResponse(historyData),
    csrfRejected(),
    Response.json({
      success: false, code: 403, message: 'Vui lòng đăng nhập lại.',
      data: null, errors: { reason: 'session_required' },
    }, { status: 403 }),
  ]
  const page = await mountNo9(t, activityApi(async () => responses.shift()), '#activity-new?customer_id=1')
  findNode(page.root, el => el.type === 'button').props.onClick()
  await settleNo9()
  assert.match(page.html(), /Vui lòng đăng nhập lại/)
  assert.doesNotMatch(page.html(), /Khách A/)
})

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

for (const hash of ['#customers/new', '#customers/edit?id=1', '#orders/new', '#orders/edit?id=1']) {
test(hash + ' đóng form khi đổi phiên A sang B sau lỗi 500', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const stub = defineComponent({ render: () => h('div') })
  const userA = { role: 'user', name: 'User A' }
  const userB = { role: 'user', name: 'User B' }
  let mountedForms = 0
  const CustomerForm = defineComponent({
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
    { vue, AppHeader: stub, CustomerList: stub, CustomerForm, OrderCreate: CustomerForm, OrderList: stub, routesModule,
      apiModule: { ...apiModule, api } },
  )
  const { doc, win } = createWindowStub()
  win.location.hash = hash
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
}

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
      CustomerActivities: stubComp,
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

function no11Page(page = 1, marker = 'a') {
  const items = Array.from({ length: page === 1 ? 10 : 1 }, (_, i) => ({
    id: 11 - (page - 1) * 10 - i, order_code: 'DH' + page + i, customer_id: 88, customer_code: 'KH00100',
    customer_name: 'Khách thử', product_name: 'Cà phê', order_date: '2026-02-28', payment_status: 1,
    quantity: 1, unit_price: '100000', total_amount: '100000', paid_amount: '0',
  }))
  return { data: { session_marker: marker.repeat(32), page, per_page: 10, total: 11, items,
    totals: { revenue: '1100000', paid: '0', outstanding: '1100000' } } }
}

for (const source of ['#home', '#customers']) {
  test('No11 chờ xác minh khi vào từ ' + source + ', mất mạng chỉ tải đơn sau khi thử lại', async t => {
    const pending = Promise.withResolvers()
    let checks = 0
    let reads = 0
    const page = await mountNo9(t, {
      getSession() {
        if (++checks === 1) return orderSession('a')
        if (checks === 2) return pending.promise
        return orderSession('b')
      },
      searchOrders() {
        reads++
        return no11Page(1, 'b')
      },
    }, source, createWindowStub(), false, true)
    page.win.location.hash = '#orders'
    const entering = page.events.hashchange()
    await settleNo9()
    assert.equal(reads, 0)
    assert.match(page.html(), /Đang kiểm tra phiên/)
    assert.doesNotMatch(page.html(), /app-workspace|order-totals|Xóa/)
    pending.reject(new ApiError('network', { message: 'Offline' }))
    await entering
    await settleNo9()
    assert.equal(reads, 0)
    assert.doesNotMatch(page.html(), /app-workspace|order-totals|Xóa/)
    const retry = findNode(page.root, n => n.type === 'button' && serializeNode(n).includes('Thử lại'))
    await retry.props.onClick()
    await settleNo9()
    assert.equal(checks, 4)
    assert.equal(reads, 1)
    assert.match(page.html(), /DH10/)
  })
}

for (const errors of [{}, { reason: 'unknown' }]) {
  test('No11 GET 403 về đăng nhập khi reason ' + (errors.reason ?? 'bị thiếu'), async t => {
    const page = await mountNo9(t, {
      getSession: () => orderSession('a'),
      searchOrders() { throw new ApiError('http', { status: 403, code: 403, errors }) },
    }, '#orders', createWindowStub(), false, true)
    assert.match(page.html(), /class="login-form"/)
    assert.match(page.html(), /Vui lòng đăng nhập lại/)
    assert.doesNotMatch(page.html(), /Thử lại|order-totals|app-workspace/)
  })
}

test('No11 F5 với Admin chỉ hiện đăng nhập cục bộ, không gọi logout', async t => {
  let logouts = 0
  const page = await mountNo9(t, {
    getSession: async () => ({ data: { role: 'admin', login_id: 'admin' } }),
    logout: async () => { logouts++ },
  }, '#orders')
  assert.match(page.html(), /class="login-form"/)
  assert.equal(logouts, 0)
})

const orderSession = marker => ({ data: { role: 'user', name: 'User', session_marker: marker.repeat(32) } })

for (const action of ['Tìm kiếm', 'Sau', 'Xóa']) {
  test('No11 đổi phiên ngay trong danh sách khi bấm ' + action, async t => {
    const pending = Promise.withResolvers()
    const queries = []
    let checks = 0
    let deletes = 0
    const page = await mountNo9(t, {
      getSession: () => ++checks <= 2 ? orderSession('a') : pending.promise,
      searchOrders(query) {
        queries.push(query)
        const result = no11Page(query.page, queries.length === 1 ? 'a' : 'b')
        if (queries.length > 1) result.data.items[0].order_code = 'DON-B'
        return result
      },
      getCsrfToken: async () => ({ data: { csrf_token: 'new-token' } }),
      async deleteOrder(id, { sessionMarker }) {
        deletes++
        assert.equal(sessionMarker, 'a'.repeat(32))
        throw new ApiError('http', { status: 409, code: 409, errors: { reason: 'session_changed' } })
      },
    }, '#orders', createWindowStub(), false, true)
    page.win.confirm = () => true
    const input = findNode(page.root, n => n.props?.placeholder === 'Tên sản phẩm')
    input.value = 'lọc của A'
    input.props['onUpdate:modelValue'](input.value)
    if (action === 'Tìm kiếm') {
      await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
    } else {
      await findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(action)).props.onClick()
    }
    await settleNo9()
    assert.equal(checks, 3)
    assert.doesNotMatch(page.html(), /DH10|DON-B|app-workspace|order-totals/)
    pending.resolve(orderSession('b'))
    await settleNo9()
    assert.match(page.html(), /DON-B/)
    assert.equal(queries.at(-1).page, 1)
    assert.equal(queries.at(-1).product, '')
    assert.equal(deletes, action === 'Xóa' ? 1 : 0)
  })
}

for (const changed of [false, true]) {
  test('No11 bỏ 403 cũ đến trước kết quả kiểm phiên ' + (changed ? 'mới' : 'hiện tại'), async t => {
    const old = Promise.withResolvers()
    const check = Promise.withResolvers()
    let reads = 0
    let checking
    let previous
    const page = await mountNo9(t, {
      getSession: ({ signal }) => {
        if (!reads) return orderSession('a')
        checking = signal
        return check.promise
      },
      searchOrders: ({ signal }) => {
        if (++reads > 1) return no11Page(1, changed ? 'b' : 'a')
        previous = signal
        return old.promise
      },
    }, '#orders', createWindowStub(), false, true)
    const pending = page.events.focus()
    await settleNo9()
    old.reject(new ApiError('http', { status: 403, code: 403, errors: { reason: 'session_required' } }))
    await settleNo9()
    assert.equal(checking.aborted, false)
    assert.equal(previous.aborted, true)
    assert.doesNotMatch(page.html(), /login-form|order-totals/)
    check.resolve(orderSession(changed ? 'b' : 'a'))
    await pending
    await settleNo9()
    assert.equal(reads, 2)
    assert.match(page.html(), /DH10/)
  })
}

for (const mode of ['same', 'changed', 'offline', 'expired']) {
  test('No11 xác minh phiên trước DELETE khi CSRF đến muộn: ' + mode, async t => {
    const check = Promise.withResolvers()
    const csrf = Promise.withResolvers()
    let checks = 0
    let deletes = 0
    const page = await mountNo9(t, {
      getSession: () => ++checks === 3 ? check.promise : orderSession(checks > 3 && mode === 'changed' ? 'b' : 'a'),
      searchOrders: () => no11Page(1, checks > 2 && mode === 'changed' ? 'b' : 'a'),
      getCsrfToken: () => csrf.promise,
      deleteOrder: async id => {
        assert.equal(id, 11)
        deletes++
        return { code: 200, status: 200, data: null }
      },
    }, '#orders', createWindowStub(), false, true)
    page.win.confirm = () => true
    const button = text => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(text))
    const action = button('Xóa').props.onClick()
    const verifying = page.events.visibilitychange()
    await settleNo9()
    csrf.resolve({ data: { csrf_token: 'test' } })
    await settleNo9()
    assert.equal(deletes, 0)
    if (mode === 'offline') check.reject(new ApiError('network', { message: 'Offline' }))
    else if (mode === 'expired') check.reject(new ApiError('http', { status: 401, message: 'Hết phiên' }))
    else check.resolve(orderSession(mode === 'same' ? 'a' : 'b'))
    await verifying
    await settleNo9()
    if (mode === 'offline') {
      assert.equal(deletes, 0)
      await button('Thử lại').props.onClick()
    }
    await action
    await settleNo9()
    assert.equal(deletes, ['same', 'offline'].includes(mode) ? 1 : 0)
    if (mode === 'expired') assert.match(page.html(), /login-form/)
  })
}

test('No11 GET dùng HTTP 403 khi code trong JSON là 401', async t => {
  const page = await mountNo9(t, {
    getSession: () => orderSession('a'),
    searchOrders() {
      throw new ApiError('http', { status: 403, code: 401, errors: { reason: 'session_required' } })
    },
  }, '#orders', createWindowStub(), false, true)
  assert.match(page.html(), /class="login-form"/)
  assert.doesNotMatch(page.html(), /Thử lại|app-workspace/)
})

for (const mode of ['same', 'changed', 'offline', 'expired']) {
  test('No11 invalid_csrf ẩn dữ liệu tới khi kiểm tra lại phiên: ' + mode, async t => {
    const check = Promise.withResolvers()
    const csrf = Promise.withResolvers()
    let checks = 0
    let deletes = 0
    const queries = []
    const page = await mountNo9(t, {
      getSession: () => ++checks <= 3 ? orderSession('a') : checks === 4 ? check.promise : orderSession('b'),
      searchOrders(query) {
        queries.push(query)
        const result = no11Page(query.page, checks <= 3 ? 'a' : 'b')
        if (checks > 3) result.data.items[0].order_code = 'DON-B'
        return result
      },
      getCsrfToken: () => csrf.promise,
      async deleteOrder() {
        deletes++
        throw new ApiError('http', { status: 403, code: 403, errors: { reason: 'invalid_csrf' } })
      },
    }, '#orders', createWindowStub(), false, true)
    const button = text => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(text))
    const input = () => findNode(page.root, n => n.props?.placeholder === 'Tên sản phẩm')
    input().value = 'Trà'
    input().props['onUpdate:modelValue']('Trà')
    await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
    await settleNo9()
    page.win.confirm = () => true
    const deleting = button('Xóa').props.onClick()
    csrf.resolve({ data: { csrf_token: 'old' } })
    await deleting
    await settleNo9()
    assert.equal(checks, 4)
    assert.match(page.html(), /Đang kiểm tra phiên/)
    assert.doesNotMatch(page.html(), /DH10|order-totals|search-form|Mã xác thực/)
    if (mode === 'offline') check.reject(new ApiError('network', { message: 'offline' }))
    else if (mode === 'expired') check.reject(new ApiError('http', { status: 401, message: 'Hết phiên' }))
    else check.resolve(orderSession(mode === 'same' ? 'a' : 'b'))
    await settleNo9()
    if (mode === 'offline') {
      assert.doesNotMatch(page.html(), /DH10|order-totals|search-form/)
      await button('Thử lại').props.onClick()
      await settleNo9()
    }
    if (mode === 'same') {
      assert.match(page.html(), /Mã xác thực đã hết hạn/)
      assert.match(page.html(), /DH10/)
      assert.equal(input().value, 'Trà')
      assert.equal(queries.length, 2)
    } else if (mode === 'expired') {
      assert.match(page.html(), /login-form/)
      assert.doesNotMatch(page.html(), /DH10|order-totals/)
    } else {
      assert.match(page.html(), /DON-B/)
      assert.doesNotMatch(page.html(), /DH10|Mã xác thực/)
      assert.equal(queries.at(-1).product, '')
    }
    assert.equal(deletes, 1)
  })
}

for (const [label, marker] of [
  ['thiếu', undefined], ['ngắn', 'bad'], ['không phải hex', 'g'.repeat(32)], ['sai kiểu', ['a'.repeat(32)]],
]) {
  test('No11 không tự đồng bộ khi marker danh sách ' + label, async t => {
    let checks = 0
    let reads = 0
    const page = await mountNo9(t, {
      getSession: () => { checks++; return orderSession('a') },
      searchOrders() {
        const result = no11Page()
        if (++reads === 1) result.data.session_marker = marker
        return result
      },
    }, '#orders', createWindowStub(), false, true)
    assert.deepEqual([checks, reads], [1, 1])
    assert.doesNotMatch(page.html(), /DH10|order-totals/)
    const retry = findNode(page.root, n => n.type === 'button' && serializeNode(n).includes('Thử lại'))
    await retry.props.onClick()
    await settleNo9()
    assert.deepEqual([checks, reads], [3, 2])
    assert.match(page.html(), /DH10/)
  })
}

test('No11 dừng sau một lần đồng bộ khi marker liên tục lệch, thử lại rồi vẫn nhận đổi phiên mới', async t => {
  let checks = 0
  let reads = 0
  let owner = 'a'
  let stale = true
  const page = await mountNo9(t, {
    getSession() {
      checks++
      return orderSession(owner)
    },
    searchOrders() {
      // Bound the mock even if a regression causes repeated remounts.
      if (++reads > 6) throw new Error('Too many automatic reads')
      return no11Page(1, stale ? 'b' : owner)
    },
  }, '#orders', createWindowStub(), false, true)
  await settleNo9()
  assert.deepEqual([checks, reads], [2, 2])
  assert.doesNotMatch(page.html(), /DH10|order-totals|Đang tải/)
  stale = false
  const retry = findNode(page.root, n => n.type === 'button' && serializeNode(n).includes('Thử lại'))
  await retry.props.onClick()
  await settleNo9()
  assert.match(page.html(), /DH10/)
  assert.equal(reads, 3)
  const beforeSwitch = checks
  owner = 'c'
  await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
  await settleNo9()
  assert.deepEqual([checks, reads], [beforeSwitch + 2, 5])
  assert.match(page.html(), /DH10/)
})

test('No11 không hiển thị đơn khi cả hai API trả cùng marker sai định dạng', async t => {
  let valid = false
  const page = await mountNo9(t, {
    getSession: () => orderSession(valid ? 'a' : 'z'),
    searchOrders: () => no11Page(1, valid ? 'a' : 'z'),
  }, '#orders', createWindowStub(), false, true)
  assert.doesNotMatch(page.html(), /DH10|order-totals/)
  valid = true
  const retry = findNode(page.root, n => n.type === 'button' && serializeNode(n).includes('Thử lại'))
  await retry.props.onClick()
  await settleNo9()
  assert.match(page.html(), /DH10/)
})

// Hold a completed A response across a silent cookie change, without storage/focus.
for (const mode of ['changed', 'offline', 'expired', 'admin', 'malformed']) {
  test('No11 xác minh lại sau GET trang 2 đến muộn: ' + mode, async t => {
    const delayed = Promise.withResolvers()
    const verify = Promise.withResolvers()
    let owner = 'a'
    const pages = []
    const page = await mountNo9(t, {
      getSession: () => owner === 'pending' ? verify.promise : orderSession(owner),
      searchOrders(query) {
        pages.push(query.page)
        if (query.page === 2) return delayed.promise
        const result = no11Page(1, owner)
        if (owner === 'b') result.data.items[0].order_code = 'DON-B'
        return result
      },
    }, '#orders', createWindowStub(), false, true)
    const button = text => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(text))
    const action = button('Sau').props.onClick()
    owner = 'pending'
    delayed.resolve(no11Page(2, 'a'))
    await settleNo9()
    assert.doesNotMatch(page.html(), /DH20|order-totals|Xóa/)
    owner = 'b'
    if (mode === 'offline') verify.reject(new ApiError('network', { message: 'offline' }))
    else if (mode === 'expired') verify.reject(new ApiError('http', { status: 401, code: 401 }))
    else if (mode === 'admin') verify.resolve({ data: { role: 'admin', session_marker: 'b'.repeat(32) } })
    else verify.resolve(orderSession(mode === 'malformed' ? 'z' : owner))
    await action
    await settleNo9()
    if (mode === 'expired' || mode === 'admin') {
      assert.match(page.html(), /login-form/)
      assert.doesNotMatch(page.html(), /order-totals|Xóa/)
      assert.deepEqual(pages, [1, 2])
      return
    }
    if (mode !== 'changed') {
      assert.doesNotMatch(page.html(), /search-form|order-totals|DH20|Xóa/)
      await button('Thử lại').props.onClick()
      await settleNo9()
    }
    assert.match(page.html(), /DON-B/)
    assert.doesNotMatch(page.html(), /DH20/)
    assert.deepEqual(pages, [1, 2, 1])
  })
}

for (const mode of ['changed', 'offline', 'same', 'invalid-token', 'whitespace']) {
  test('No11 ẩn bảng khi không lấy được CSRF trước DELETE: ' + mode, async t => {
    const verify = Promise.withResolvers()
    let owner = 'a'
    let deletes = 0
    const page = await mountNo9(t, {
      getSession: () => owner === 'pending' ? verify.promise : orderSession(owner),
      searchOrders() {
        const result = no11Page(1, owner)
        if (owner === 'b') result.data.items[0].order_code = 'DON-B'
        return result
      },
      getCsrfToken() {
        if (mode === 'invalid-token') return { data: {} }
        if (mode === 'whitespace') return { data: { csrf_token: '  \t ' } }
        throw new ApiError('network', { message: 'offline' })
      },
      deleteOrder() { deletes++ },
    }, '#orders', createWindowStub(), false, true)
    page.win.confirm = () => true
    const button = text => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(text))
    owner = 'pending'
    await button('Xóa').props.onClick()
    await settleNo9()
    assert.doesNotMatch(page.html(), /DH10|order-totals|search-form|Xóa/)
    owner = mode === 'same' ? 'a' : 'b'
    if (mode === 'offline') {
      verify.reject(new ApiError('network', { message: 'offline' }))
      await settleNo9()
      assert.doesNotMatch(page.html(), /DH10|order-totals|search-form/)
      await button('Thử lại').props.onClick()
    } else verify.resolve(orderSession(owner))
    await settleNo9()
    assert.equal(deletes, 0)
    if (mode === 'same') {
      assert.match(page.html(), /DH10/)
      assert.match(page.html(), /Chưa thể xóa/)
    } else {
      assert.match(page.html(), /DON-B/)
      assert.doesNotMatch(page.html(), /DH10|Chưa thể xóa/)
    }
  })
}

test('No11 bỏ xác minh 401 đến muộn khi tìm kiếm mới đã hoàn tất', async t => {
  const previous = Promise.withResolvers()
  let pending = false
  let staleSignal
  const page = await mountNo9(t, {
    getSession({ signal }) {
      if (!pending) return orderSession('a')
      staleSignal = signal
      return previous.promise
    },
    searchOrders: ({ page }) => no11Page(page),
  }, '#orders', createWindowStub(), false, true)
  pending = true
  const next = findNode(page.root, n => n.type === 'button' && serializeNode(n).includes('Sau'))
  const old = next.props.onClick()
  await settleNo9()
  assert.doesNotMatch(page.html(), /DH20|order-totals/)
  pending = false
  await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(staleSignal.aborted, true)
  previous.reject(new ApiError('http', { status: 401, code: 401 }))
  await old
  await settleNo9()
  assert.match(page.html(), /DH10/)
  assert.doesNotMatch(page.html(), /DH20|login-form/)
})

for (const action of ['search', 'delete', 'lost-receipt']) {
  test('No11 ẩn dữ liệu cũ khi GET lỗi và phiên đổi sau ' + action, async t => {
    const check = Promise.withResolvers()
    const reload = Promise.withResolvers()
    let owner = 'a'
    let deletes = 0
    const queries = []
    const page = await mountNo9(t, {
      getSession: () => owner === 'pending' ? check.promise : orderSession(owner),
      searchOrders({ page, product }) {
        queries.push([page, product])
        if (owner === 'pending') return reload.promise
        const result = no11Page(page, owner)
        if (owner === 'b') result.data.items[0].order_code = 'DON-B'
        return result
      },
      getCsrfToken: () => ({ data: { csrf_token: 'token' } }),
      deleteOrder() {
        deletes++
        if (action === 'lost-receipt') throw new ApiError('network', {})
        return { status: 200, code: 200, data: null }
      },
    }, '#orders', createWindowStub(), false, true)
    const input = findNode(page.root, n => n.props?.placeholder === 'Tên sản phẩm')
    input.value = 'Trà'
    input.props['onUpdate:modelValue'](input.value)
    const search = () => findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
    await search()
    page.win.confirm = () => true
    owner = 'pending'
    const pending = action === 'search' ? search()
      : findNode(page.root, n => n.type === 'button' && serializeNode(n).includes('Xóa')).props.onClick()
    await settleNo9()
    assert.doesNotMatch(page.html(), /DH10|order-totals/)
    reload.reject(new ApiError('network', {}))
    await pending
    await settleNo9()
    assert.doesNotMatch(page.html(), /DH10|search-form|order-totals|Xóa/)
    assert.match(page.html(), /Đang kiểm tra phiên/)
    owner = 'b'
    check.resolve(orderSession(owner))
    await settleNo9()
    assert.match(page.html(), /DON-B/)
    assert.doesNotMatch(page.html(), /DH10|Đã xóa|Chưa xác nhận/)
    assert.deepEqual(queries.at(-1), [1, ''])
    assert.equal(deletes, action === 'search' ? 0 : 1)
  })
}

test('No11 kiểm phiên sau GET bị ngắt, thử lại cùng phiên giữ trang và lọc đã áp dụng', async t => {
  let offline = false
  const queries = []
  const page = await mountNo9(t, {
    getSession() {
      if (offline) throw new ApiError('network', {})
      return orderSession('a')
    },
    searchOrders({ page, product }) {
      queries.push([page, product])
      return no11Page(page)
    },
  }, '#orders', createWindowStub(), false, true)
  const button = text => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(text))
  const input = findNode(page.root, n => n.props?.placeholder === 'Tên sản phẩm')
  input.value = 'Trà'
  input.props['onUpdate:modelValue'](input.value)
  await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
  input.value = 'Nháp'
  input.props['onUpdate:modelValue'](input.value)
  offline = true
  await button('Sau').props.onClick()
  await settleNo9()
  assert.doesNotMatch(page.html(), /DH20|search-form|order-totals/)
  offline = false
  await button('Thử lại').props.onClick()
  await settleNo9()
  assert.deepEqual(queries, [[1, ''], [1, 'Trà'], [2, 'Trà'], [2, 'Trà']])
  assert.match(page.html(), /DH20/)
})

for (const trigger of ['focus', 'storage', 'expired']) {
  test('No11 xóa email và mật khẩu khi quay lại đăng nhập qua ' + trigger, async t => {
    let session = null
    let submitted
    let logouts = 0
    const page = await mountNo9(t, {
      getSession() {
        if (!session) throw new ApiError('http', { status: 401, code: 401 })
        return session
      },
      login(credentials) {
        submitted = credentials
        session = orderSession('a')
        return session
      },
      searchOrders: () => no11Page(),
      logout() { logouts++ },
    }, '#home', createWindowStub(), false, true)
    const field = id => findNode(page.root, n => n.props?.id === id)
    const credentials = { identifier: 'user-a@example.test', password: 'test-only' }
    for (const [key, value] of Object.entries(credentials)) {
      field(key).value = value
      field(key).props['onUpdate:modelValue'](value)
    }
    await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
    await settleNo9()
    assert.deepEqual(submitted, credentials)
    page.win.location.hash = '#orders'
    await page.events.hashchange()
    await settleNo9()
    assert.match(page.html(), /DH10/)
    session = trigger === 'expired' ? null : { data: { role: 'admin', login_id: 'admin' } }
    if (trigger === 'storage') await page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'new' })
    else await page.events.focus()
    await settleNo9()
    assert.match(page.html(), /login-form/)
    assert.doesNotMatch(page.html(), /DH10|order-totals/)
    assert.equal(field('identifier').value, '')
    assert.equal(field('password').value, '')
    assert.equal(logouts, 0)
  })
}

for (const mode of ['same', 'changed', 'still-offline', 'list-fails-again']) {
  test('No11 mất cả GET đơn và kiểm phiên, bấm Thử lại một lần: ' + mode, async t => {
    let owner = 'a'
    let offline = false
    let failList = false
    const queries = []
    const page = await mountNo9(t, {
      getSession() {
        if (offline) throw new ApiError('network', {})
        return orderSession(owner)
      },
      searchOrders({ page, product }) {
        queries.push([page, product])
        if (queries.length > 5) throw new ApiError('http', { status: 403, code: 403 })
        if (offline || failList) throw new ApiError('network', {})
        const result = no11Page(page, owner)
        if (owner === 'b') result.data.items[0].order_code = 'DON-B'
        return result
      },
    }, '#orders', createWindowStub(), false, true)
    const button = text => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(text))
    const input = findNode(page.root, n => n.props?.placeholder === 'Tên sản phẩm')
    input.value = 'Trà'
    input.props['onUpdate:modelValue'](input.value)
    await findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
    offline = true
    await button('Sau').props.onClick()
    await settleNo9()
    assert.match(page.html(), /Chưa thể kiểm tra phiên/)
    assert.doesNotMatch(page.html(), /DH10|search-form|order-totals/)
    assert.deepEqual(queries, [[1, ''], [1, 'Trà'], [2, 'Trà']])
    if (mode === 'still-offline') {
      await button('Thử lại').props.onClick()
      await settleNo9()
      assert.equal(queries.length, 3)
      assert.doesNotMatch(page.html(), /search-form|order-totals/)
    }
    offline = false
    if (mode === 'changed') owner = 'b'
    failList = mode === 'list-fails-again'
    await button('Thử lại').props.onClick()
    await settleNo9()
    assert.equal(queries.length, 4)
    if (mode === 'changed') {
      assert.deepEqual(queries.at(-1), [1, ''])
      assert.match(page.html(), /DON-B/)
    } else {
      assert.deepEqual(queries.at(-1), [2, 'Trà'])
      assert.match(page.html(), failList ? /Không tải được danh sách/ : /DH20/)
    }
  })
}

async function mountNo11(t, api) {
  const component = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/OrderList.vue', import.meta.url)), 'no11', {
      vue: await import('vue'), apiModule: { api: { getSession: () => orderSession('a'), ...api } }, orderModule: await import('../src/services/order.js'),
    })
  const app = createHeadlessApp(component, { sessionMarker: 'a'.repeat(32) })
  const root = makeRootContainer()
  const { doc, win } = createWindowStub()
  globalThis.document = doc
  globalThis.window = win
  t.after(() => {
    app.unmount()
    delete globalThis.document
    delete globalThis.window
  })
  app.mount(root)
  await settleNo9()
  const get = fn => findNode(root, fn).props
  return {
    html: () => serializeNode(root),
    click: text => get(n => n.type === 'button' && serializeNode(n).includes(text)).onClick(),
    submit: () => get(n => n.type === 'form').onSubmit({ preventDefault() {} }),
    keyword(text) {
      const input = findNode(root, n => n.props?.placeholder === 'Tên sản phẩm')
      input.value = text
      input.props['onUpdate:modelValue'](text)
    },
  }
}

test('No11 dùng mã khách khi tên cũ chỉ có BOM, giữ bảng, tổng và xác nhận xóa', async t => {
  const response = no11Page()
  response.data.items[0].customer_name = ' \uFEFF\u00A0'
  const view = await mountNo11(t, { searchOrders: () => response })
  assert.match(view.html(), /href="#customer\?id=88"[^>]*>KH00100<\/a>/)
  assert.match(view.html(), /DH19/)
  assert.match(view.html(), /1\.100\.000 đ/)
  let prompt
  window.confirm = message => { prompt = message; return false }
  await view.click('Xóa')
  assert.equal(prompt, 'Bạn có chắc chắn muốn xóa đơn hàng DH10 – KH00100?')
})

test('No11 vẫn từ chối dòng sai kiểu tên, mã khách hoặc trạng thái thanh toán', async t => {
  const invalid = [{ customer_name: null }, { customer_code: ' ' }, { payment_status: '1' }, { payment_status: 5 }]
  let attempt = 0
  const view = await mountNo11(t, { searchOrders() {
    const response = no11Page()
    Object.assign(response.data.items[0], invalid[attempt++])
    return response
  } })
  for (const _ of invalid) {
    assert.match(view.html(), /Không tải được/)
    await view.click('Thử lại')
    await settleNo9()
  }
  assert.match(view.html(), /DH10/)
})

test('No11 giữ đơn cũ có tên sản phẩm chỉ gồm BOM và tab, các dòng khác và tổng', async t => {
  const response = no11Page()
  response.data.items[0].product_name = '\uFEFF\t\uFEFF'
  const view = await mountNo11(t, { searchOrders: () => response })
  assert.match(view.html(), /Chưa có tên sản phẩm/)
  assert.match(view.html(), /#orders\/edit\?id=11/)
  assert.match(view.html(), /Cà phê/)
  assert.match(view.html(), /1\.100\.000 đ/)
})

test('No11 từ chối tên sản phẩm sai kiểu, cho thử lại với tên hợp lệ', async t => {
  const response = no11Page()
  response.data.items[0].product_name = null
  const view = await mountNo11(t, { searchOrders: () => response })
  assert.match(view.html(), /Không tải được/)
  response.data.items[0].product_name = 'Trà sen'
  await view.click('Thử lại')
  await settleNo9()
  assert.match(view.html(), /Trà sen/)
})

test('No11 giữ bộ lọc đã tìm khi chuyển trang, thử lại và giữ tổng của 11 dòng', async t => {
  const calls = []
  const view = await mountNo11(t, { async searchOrders({ page, product }) {
    calls.push([page, product])
    if (calls.length === 3) throw new ApiError('network', {})
    return no11Page(page)
  } })
  view.keyword(' Trà ')
  await view.submit()
  view.keyword('Chưa áp dụng')
  await view.click('Sau')
  await settleNo9()
  assert.doesNotMatch(view.html(), /1\.100\.000|DH10|Không tìm thấy/)
  await view.click('Thử lại')
  await settleNo9()
  assert.deepEqual(calls, [[1, ''], [1, 'Trà'], [2, 'Trà'], [2, 'Trà']])
  assert.match(view.html(), /1\.100\.000 đ/)
  assert.match(view.html(), /Trang 2 \/ 2/)
  assert.match(view.html(), />11<\/td>/)
})

test('No11 bỏ qua thành công, lỗi quyền và finally của hai GET bị thay thế', async t => {
  const reads = []
  const view = await mountNo11(t, { searchOrders({ signal }) {
    const request = Promise.withResolvers()
    reads.push({ ...request, signal })
    return request.promise
  } })
  view.submit()
  view.submit()
  reads[0].resolve(no11Page())
  reads[1].reject(new ApiError('http', { status: 403, code: 403, errors: { reason: 'wrong_role' } }))
  await settleNo9()
  assert.ok(reads[0].signal.aborted && reads[1].signal.aborted)
  assert.match(view.html(), /Đang tải đơn hàng/)
  assert.doesNotMatch(view.html(), /DH10/)
  reads[2].resolve(no11Page())
  await settleNo9()
  assert.match(view.html(), /DH10/)
})

test('No11 phân biệt HTML 403, lỗi trường 422 và phản hồi thiếu dữ liệu, giữ chính xác đồng', async t => {
  let i = 0
  const view = await mountNo11(t, { async searchOrders() {
    if (++i === 1) throw new ApiError('invalid-response', { status: 403 })
    if (i === 2) throw new ApiError('http', { status: 422, code: 422, errors: { product: 'Sai sản phẩm' } })
    const { data } = no11Page()
    if (i === 3) delete data.items[0].customer_id
    if (i === 4) data.totals.paid = 0
    if (i === 5) data.items.pop()
    if (i === 6) {
      data.total = 10000
      data.totals.revenue = data.totals.outstanding = '9007199254740993'
    }
    return { data }
  } })
  for (let step = 1; step <= 5; step++) {
    assert.match(view.html(), step === 2 ? /Sai sản phẩm/ : /Không tải được/)
    assert.doesNotMatch(view.html(), /DH10|Không tìm thấy/)
    await view.click('Thử lại')
    await settleNo9()
  }
  assert.match(view.html(), /9\.007\.199\.254\.740\.993 đ/)
})

test('No11 hủy xác nhận, chặn xóa lặp, CSRF sai giữ danh sách', async t => {
  let tokens = 0
  const pending = Promise.withResolvers()
  let deletes = 0
  const view = await mountNo11(t, {
    searchOrders: () => no11Page(),
    getCsrfToken() { tokens++; return pending.promise },
    async deleteOrder(id, options) {
      deletes++
      assert.equal(id, 11)
      assert.equal(options.csrfToken, 'test')
      throw new ApiError('http', { code: 403, status: 403, errors: { reason: 'invalid_csrf' } })
    },
  })
  window.confirm = () => false
  await view.click('Xóa')
  assert.equal(tokens, 0)
  window.confirm = () => true
  view.click('Xóa')
  view.click('Xóa')
  pending.resolve({ data: { csrf_token: 'test' } })
  await settleNo9()
  assert.deepEqual([tokens, deletes], [1, 1])
  assert.match(view.html(), /Mã xác thực/)
  assert.match(view.html(), /DH10/)
})

test('No11 trong Home User xóa danh sách và về đăng nhập khi tìm lại bị 403', async () => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const order = {
    id: 2, order_code: 'DH000002', customer_id: 1, customer_code: 'KH00001', customer_name: 'Nguyễn Văn An',
    order_date: '2026-01-02', product_name: 'Trà sen', quantity: 3, unit_price: '80000',
    total_amount: '240000', payment_status: 2, paid_amount: '90000',
  }
  let expired = false
  const api = {
    async getSession() {
      return orderSession('a')
    },
    async searchOrders() {
      if (expired) {
        throw new apiModule.ApiError('http', {
          status: 403, code: 403, errors: { reason: 'session_required' },
        })
      }
      return { data: { session_marker: 'a'.repeat(32), items: [order], total: 1, page: 1, per_page: 10,
        totals: { revenue: '240000', paid: '90000', outstanding: '150000' } } }
    },
  }
  const orderModule = await import('../src/services/order.js')
  const deps = { vue, apiModule: { ...apiModule, api }, routesModule, orderModule }
  const OrderList = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/OrderList.vue', import.meta.url)), 'no11-list', deps
  )
  const stub = defineComponent({ render: () => h('div') })
  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)), 'no11-home',
    { ...deps, AppHeader: stub, CustomerList: stub, CustomerActivities: stub, OrderList }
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
      CustomerActivities: stubComp,
      OrderList: stubComp,
      apiModule: {
        ...apiModule,
        api: mockApi,
      },
      routesModule,
    }
  )

  for (const hash of ['#home', '#customers', '#orders', '#customer?id=1', '#activity-new?customer_id=1']) {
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

test('No1 tab khác đăng xuất khi đang ở #forgot-password làm mới form quên mật khẩu và xóa thông tin đăng nhập cũ', async (t) => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const stub = defineComponent({ render: () => h('div') })

  let sessionReads = 0
  let forgotMounted = 0
  let forgotUnmounted = 0
  let emitBackToLogin = null

  const ForgotPasswordFormStub = defineComponent({
    name: 'ForgotPasswordForm',
    emits: ['back-to-login'],
    setup(_props, { emit }) {
      forgotMounted += 1
      emitBackToLogin = () => emit('back-to-login')
      vue.onBeforeUnmount(() => {
        forgotUnmounted += 1
      })
      return () => h('div', { id: 'forgot-stub' }, 'Quên mật khẩu')
    },
  })

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'no1-forgot-storage-logout',
    {
      vue,
      routesModule,
      AppHeader: stub,
      CustomerList: stub,
      OrderList: stub,
      ForgotPasswordForm: ForgotPasswordFormStub,
      apiModule: {
        ...apiModule,
        api: {
          async getSession() {
            sessionReads += 1
            throw new apiModule.ApiError('http', { status: 401, message: 'Chưa đăng nhập.' })
          },
        },
      },
    }
  )

  const listeners = {}
  const docListeners = {}
  const win = {
    location: { pathname: '/', search: '', hash: '' },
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

  // 1. Nhập thông tin đăng nhập rồi chuyển sang #forgot-password
  appState.form.identifier = 'user@example.test'
  appState.form.password = 'secret123'
  appState.openForgotPassword()
  await flush()
  assert.equal(appState.currentRoute.value, 'forgot-password')
  assert.equal(win.location.hash, '#forgot-password')
  assert.equal(forgotMounted, 1)
  assert.equal(forgotUnmounted, 0)

  // 2. Tab khác đăng xuất -> storage event remount form quên mật khẩu và xóa form đăng nhập cũ
  listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'logout_other_tab' })
  await flush()
  assert.equal(sessionReads, 2)
  assert.equal(forgotUnmounted, 1)
  assert.equal(forgotMounted, 2)
  assert.equal(appState.form.identifier, '')
  assert.equal(appState.form.password, '')
  assert.equal(appState.bannerMessage.value, '')

  // 3. Quay về Đăng nhập -> không còn thông tin đăng nhập hay mật khẩu cũ
  emitBackToLogin()
  await flush()
  assert.equal(win.location.hash, '')
  assert.notEqual(appState.currentRoute.value, 'forgot-password')
  assert.equal(appState.form.identifier, '')
  assert.equal(appState.form.password, '')
  assert.match(serializeNode(rootEl), /Đăng nhập/)
  assert.doesNotMatch(serializeNode(rootEl), /secret123/)
})

test('No4 #activate không bị đóng khi phiên cũ trả 401 hoặc focus/storage xảy ra lúc kích hoạt đến muộn', async (t) => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const activateFlowModule = await import('../src/services/activateFlow.js')
  const stub = defineComponent({ render: () => h('div') })

  let sessionCalls = 0
  let sessionMode = 'user'
  let deferredSession = null
  let deferredActivate = null
  let activateMounted = 0
  let activateUnmounted = 0
  let lastActivateState = null
  let emitGoLogin = null

  const ActivateProbe = defineComponent({
    name: 'ActivateAccount',
    props: { token: { type: String, default: null } },
    emits: ['go-login', 'go-register'],
    setup(props, { emit }) {
      activateMounted += 1
      emitGoLogin = () => emit('go-login')
      const state = vue.reactive(activateFlowModule.createInitialActivateState())
      lastActivateState = state
      const flow = activateFlowModule.createActivateFlow({ apiClient: apiStub, state })
      vue.onMounted(() => flow.activate(props.token))
      vue.onBeforeUnmount(() => {
        activateUnmounted += 1
        flow.dispose()
      })
      return () => h('section', { id: 'activate-probe', 'data-status': state.status }, state.message)
    },
  })

  const apiStub = {
    async getSession({ signal } = {}) {
      sessionCalls += 1
      if (sessionMode === 'user') {
        return { data: { role: 'user', name: 'User A', login_id: 'usera', avatar_url: '' } }
      }
      if (sessionMode === 'deferred401') {
        return new Promise((_resolve, reject) => {
          deferredSession = () => reject(new apiModule.ApiError('http', { status: 401, message: 'Hết phiên.' }))
          signal?.addEventListener('abort', () => {
            const err = new Error('Aborted')
            err.name = 'AbortError'
            reject(err)
          })
        })
      }
      throw new apiModule.ApiError('http', { status: 401, message: 'Chưa đăng nhập.' })
    },
    async activateAccount(token, { signal } = {}) {
      return new Promise((resolve, reject) => {
        deferredActivate = { token, resolve, reject }
        signal?.addEventListener('abort', () => {
          const err = new Error('Aborted')
          err.name = 'AbortError'
          reject(err)
        })
      })
    },
  }

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'no4-activate-session-isolation',
    {
      vue,
      routesModule,
      AppHeader: stub,
      CustomerList: stub,
      OrderList: stub,
      ActivateAccount: ActivateProbe,
      apiModule: { ...apiModule, api: apiStub },
    }
  )

  const listeners = {}
  const docListeners = {}
  const win = {
    location: { pathname: '/', search: '', hash: '#customers' },
    history: {
      replaceState(_state, _title, nextUrl = '') {
        const hashIdx = String(nextUrl).indexOf('#')
        win.location.hash = hashIdx >= 0 ? String(nextUrl).slice(hashIdx) : ''
      },
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener(name, fn) { listeners[name] = fn },
    removeEventListener(name, fn) { if (listeners[name] === fn) delete listeners[name] },
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener(name, fn) { docListeners[name] = fn },
    removeEventListener(name, fn) { if (docListeners[name] === fn) delete docListeners[name] },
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

  // 1. Đang đăng nhập User A ở #customers
  app.mount(rootEl)
  await flush()
  assert.equal(appState.currentAccount.value?.role, 'user')
  const callsAfterMount = sessionCalls

  // 2. Bắt đầu syncActiveSession khi focus (request phiên cũ đang bay, sẽ trả 401)
  sessionMode = 'deferred401'
  listeners.focus()
  await Promise.resolve()
  assert.equal(sessionCalls, callsAfterMount + 1)
  const rejectInFlight401 = deferredSession

  // 3. Chuyển sang #activate?token=tok_late trước khi 401 trả về
  win.location.hash = '#activate?token=tok_late'
  await listeners.hashchange()
  await flush()
  assert.equal(appState.currentRoute.value, 'activate')
  assert.equal(win.location.hash, '#activate?token=tok_late')
  assert.equal(activateMounted, 1)
  assert.equal(activateUnmounted, 0)
  assert.equal(lastActivateState.status, 'loading')

  // 4. 401 muộn quay về + focus + visibilitychange + storage khi đang ở #activate
  const callsBeforeEvents = sessionCalls
  rejectInFlight401()
  sessionMode = '401'
  listeners.focus()
  docListeners.visibilitychange()
  await listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'logout_other_tab' })
  await flush()
  assert.equal(sessionCalls, callsBeforeEvents)
  assert.equal(appState.currentRoute.value, 'activate')
  assert.equal(win.location.hash, '#activate?token=tok_late')
  assert.equal(activateUnmounted, 0)

  // 5. Phản hồi kích hoạt đến muộn vẫn hiển thị đầy đủ trên màn #activate
  deferredActivate.resolve({
    success: true,
    status: 200,
    code: 200,
    message: activateFlowModule.ACTIVATE_MESSAGES.success,
    data: { status: 'activated' },
    errors: {},
  })
  await flush()
  assert.equal(lastActivateState.status, 'success')
  assert.equal(appState.currentRoute.value, 'activate')
  assert.match(serializeNode(rootEl), /Kích hoạt tài khoản thành công/)

  // 6. Rời #activate bằng nút Đăng nhập -> kiểm phiên mới -> nhận 401 -> về form Đăng nhập
  emitGoLogin()
  await flush()
  assert.equal(sessionCalls, callsBeforeEvents + 1)
  assert.equal(appState.checkingSession.value, false)
  assert.equal(appState.currentAccount.value, null)
  assert.equal(win.location.hash, '')
  assert.match(serializeNode(rootEl), /Đăng nhập/)
})

test('No4 mở trực tiếp #activate khi phiên cũ đã 401 không gọi getSession và nút Đăng nhập hoạt động ngay', async (t) => {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const stub = defineComponent({ render: () => h('div') })
  let sessionCalls = 0
  let emitGoLogin = null

  const ActivateStub = defineComponent({
    name: 'ActivateAccount',
    props: { token: { type: String, default: null } },
    emits: ['go-login', 'go-register'],
    setup(props, { emit }) {
      emitGoLogin = () => emit('go-login')
      return () => h('div', { id: 'activate-direct' }, props.token || 'missing')
    },
  })

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    'no4-activate-direct-open',
    {
      vue,
      routesModule,
      AppHeader: stub,
      CustomerList: stub,
      OrderList: stub,
      ActivateAccount: ActivateStub,
      apiModule: {
        ...apiModule,
        api: {
          async getSession() {
            sessionCalls += 1
            throw new apiModule.ApiError('http', { status: 401, message: 'Chưa đăng nhập.' })
          },
        },
      },
    }
  )

  const listeners = {}
  const docListeners = {}
  const win = {
    location: { pathname: '/', search: '', hash: '#activate?token=abc123' },
    history: {
      replaceState(_state, _title, nextUrl = '') {
        const hashIdx = String(nextUrl).indexOf('#')
        win.location.hash = hashIdx >= 0 ? String(nextUrl).slice(hashIdx) : ''
      },
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener(name, fn) { listeners[name] = fn },
    removeEventListener(name, fn) { if (listeners[name] === fn) delete listeners[name] },
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener(name, fn) { docListeners[name] = fn },
    removeEventListener(name, fn) { if (docListeners[name] === fn) delete docListeners[name] },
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
  assert.equal(sessionCalls, 0)
  assert.equal(appState.checkingSession.value, false)
  assert.equal(appState.currentRoute.value, 'activate')
  assert.match(serializeNode(rootEl), /abc123/)

  listeners.focus()
  docListeners.visibilitychange()
  await listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'change_1' })
  await flush()
  assert.equal(sessionCalls, 0)
  assert.equal(win.location.hash, '#activate?token=abc123')

  emitGoLogin()
  await flush()
  assert.equal(sessionCalls, 1)
  assert.equal(appState.checkingSession.value, false)
  assert.equal(win.location.hash, '')
  assert.match(serializeNode(rootEl), /Đăng nhập/)
})

async function setupNo4DeferredAuthHarness(t, { initialHash, initialSessionMode, id }) {
  const vue = await import('vue')
  const apiModule = await import('../src/services/api.js')
  const routesModule = await import('../src/services/routes.js')
  const activateFlowModule = await import('../src/services/activateFlow.js')
  const stub = defineComponent({ render: () => h('div') })

  let sessionCalls = 0
  let sessionMode = initialSessionMode
  let deferredLogin = null
  let deferredLogout = null
  let deferredActivate = null
  let activateMounted = 0
  let activateUnmounted = 0
  let lastActivateState = null
  let emitGoLogin = null
  let emitGoRegister = null

  const ActivateProbe = defineComponent({
    name: 'ActivateAccount',
    props: { token: { type: String, default: null } },
    emits: ['go-login', 'go-register'],
    setup(props, { emit }) {
      activateMounted += 1
      emitGoLogin = () => emit('go-login')
      emitGoRegister = () => emit('go-register')
      const state = vue.reactive(activateFlowModule.createInitialActivateState())
      lastActivateState = state
      const flow = activateFlowModule.createActivateFlow({ apiClient: apiStub, state })
      vue.onMounted(() => flow.activate(props.token))
      vue.onBeforeUnmount(() => {
        activateUnmounted += 1
        flow.dispose()
      })
      return () => h('section', { id: 'activate-deferred-probe', 'data-status': state.status }, state.message)
    },
  })

  const apiStub = {
    async getSession() {
      sessionCalls += 1
      if (sessionMode instanceof Promise) return sessionMode
      if (sessionMode === 'user') {
        return { data: { role: 'user', name: 'User A', login_id: 'usera', avatar_url: '' } }
      }
      throw new apiModule.ApiError('http', { status: 401, message: 'Chưa đăng nhập.' })
    },
    async login() {
      return new Promise((resolve, reject) => {
        deferredLogin = { resolve, reject }
      })
    },
    async logout() {
      return new Promise((resolve, reject) => {
        deferredLogout = { resolve, reject }
      })
    },
    async activateAccount(token, { signal } = {}) {
      return new Promise((resolve, reject) => {
        deferredActivate = { token, resolve, reject }
        signal?.addEventListener('abort', () => {
          const err = new Error('Aborted')
          err.name = 'AbortError'
          reject(err)
        })
      })
    },
  }

  const App = await loadSfcComponent(
    fileURLToPath(new URL('../src/App.vue', import.meta.url)),
    id,
    {
      vue,
      routesModule,
      AppHeader: stub,
      CustomerList: stub,
      OrderList: stub,
      OrderCreate: defineComponent({ render: () => h('div', 'Order form') }),
      CustomerForm: defineComponent({ render: () => h('div', 'Customer form') }),
      ActivateAccount: ActivateProbe,
      apiModule: { ...apiModule, api: apiStub },
    }
  )

  const listeners = {}
  const docListeners = {}
  const tabSyncWrites = []
  const sessionStorageMap = new Map()
  const win = {
    location: { pathname: '/', search: '', hash: initialHash },
    history: {
      replaceState(_state, _title, nextUrl = '') {
        const hashIdx = String(nextUrl).indexOf('#')
        win.location.hash = hashIdx >= 0 ? String(nextUrl).slice(hashIdx) : ''
      },
    },
    localStorage: {
      getItem: () => null,
      setItem(key, val) { tabSyncWrites.push([key, val]) },
      removeItem() {},
    },
    sessionStorage: {
      getItem: (key) => sessionStorageMap.get(key) ?? null,
      setItem: (key, val) => { sessionStorageMap.set(key, String(val)) },
      removeItem: (key) => { sessionStorageMap.delete(key) },
    },
    addEventListener(name, fn) { listeners[name] = fn },
    removeEventListener(name, fn) { if (listeners[name] === fn) delete listeners[name] },
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener(name, fn) { docListeners[name] = fn },
    removeEventListener(name, fn) { if (docListeners[name] === fn) delete docListeners[name] },
  }
  const hadDocument = 'Document' in globalThis
  const prevDocument = globalThis.Document
  const hadShadowRoot = 'ShadowRoot' in globalThis
  const prevShadowRoot = globalThis.ShadowRoot
  if (typeof globalThis.Document === 'undefined') globalThis.Document = class Document {}
  if (typeof globalThis.ShadowRoot === 'undefined') globalThis.ShadowRoot = class ShadowRoot {}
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
    if (!hadDocument) delete globalThis.Document
    else globalThis.Document = prevDocument
    if (!hadShadowRoot) delete globalThis.ShadowRoot
    else globalThis.ShadowRoot = prevShadowRoot
  })
  const flush = async () => {
    await Promise.resolve()
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
  }
  const resolveActivateSuccess = () => {
    deferredActivate.resolve({
      success: true,
      status: 200,
      code: 200,
      message: activateFlowModule.ACTIVATE_MESSAGES.success,
      data: { status: 'activated' },
      errors: {},
    })
  }

  app.mount(rootEl)
  await flush()

  return {
    apiModule,
    routesModule,
    win,
    listeners,
    rootEl,
    appState,
    tabSyncWrites,
    sessionStorageMap,
    flush,
    resolveActivateSuccess,
    get sessionCalls() { return sessionCalls },
    setSessionMode(mode) { sessionMode = mode },
    get deferredLogin() { return deferredLogin },
    get deferredLogout() { return deferredLogout },
    get activateMounted() { return activateMounted },
    get activateUnmounted() { return activateUnmounted },
    get lastActivateState() { return lastActivateState },
    goLogin() { return emitGoLogin() },
    goRegister() { return emitGoRegister() },
  }
}

test('No4 #activate không bị unmount khi api.login() đến muộn và kiểm phiên khi rời màn', async (t) => {
  const ctx = await setupNo4DeferredAuthHarness(t, {
    initialHash: '',
    initialSessionMode: '401',
    id: 'no4-deferred-login',
  })
  ctx.appState.form.identifier = 'usera'
  ctx.appState.form.password = 'Secret123!'
  const loginPromise = ctx.appState.handleLogin()
  await Promise.resolve()
  assert.ok(ctx.deferredLogin)

  ctx.win.location.hash = '#activate?token=tok_login'
  await ctx.listeners.hashchange()
  await ctx.flush()
  assert.equal(ctx.appState.currentRoute.value, 'activate')
  assert.equal(ctx.activateMounted, 1)
  assert.equal(ctx.activateUnmounted, 0)
  const callsBeforeResolve = ctx.sessionCalls

  ctx.deferredLogin.resolve({
    data: { role: 'user', name: 'User A', login_id: 'usera', avatar_url: '' },
  })
  await loginPromise
  await ctx.flush()
  assert.equal(ctx.appState.currentRoute.value, 'activate')
  assert.equal(ctx.win.location.hash, '#activate?token=tok_login')
  assert.equal(ctx.activateUnmounted, 0)
  assert.equal(ctx.appState.currentAccount.value?.role, 'user')
  assert.equal(ctx.appState.form.password, '')
  assert.equal(ctx.appState.submitting.value, false)
  assert.equal(ctx.sessionCalls, callsBeforeResolve)
  assert.equal(ctx.tabSyncWrites.length, 1)

  ctx.resolveActivateSuccess()
  await ctx.flush()
  assert.equal(ctx.lastActivateState.status, 'success')
  assert.equal(ctx.appState.currentRoute.value, 'activate')
  assert.match(serializeNode(ctx.rootEl), /Kích hoạt tài khoản thành công/)

  ctx.setSessionMode('user')
  ctx.goLogin()
  await ctx.flush()
  assert.equal(ctx.sessionCalls, callsBeforeResolve + 1)
  assert.equal(ctx.appState.currentRoute.value, 'home')
  assert.equal(ctx.win.location.hash, '')
  assert.equal(ctx.appState.currentAccount.value?.role, 'user')
})

for (const route of ['orders/new', 'orders/edit', 'customers/new']) {
  const hash = route === 'orders/edit' ? '#orders/edit?id=42' : `#${route}`
  test(`No4 quay lại ${route} sau khi ngắt kiểm phiên vẫn mở được form`, async (t) => {
    const ctx = await setupNo4DeferredAuthHarness(t, {
      initialHash: hash,
      initialSessionMode: 'user',
      id: `no4-return-${route}`,
    })
    const stale = Promise.withResolvers()
    ctx.setSessionMode(stale.promise)
    const pending = ctx.listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'change' })
    await ctx.flush()
    assert.equal(ctx.appState.formSessionState.value, 'checking')

    ctx.win.location.hash = '#activate?token=tok_interrupt'
    await ctx.listeners.hashchange()
    await ctx.flush()
    stale.resolve({ data: { role: 'user', name: 'Previous' } })
    await pending

    ctx.setSessionMode('user')
    ctx.win.location.hash = hash
    await ctx.listeners.hashchange()
    await ctx.flush()
    assert.equal(ctx.appState.currentAccount.value?.name, 'User A')
    assert.equal(ctx.appState.currentRoute.value, route)
    if (route === 'orders/edit') assert.equal(ctx.appState.orderId.value, 42)
    assert.equal(ctx.appState.formSessionState.value, 'ready')
    assert.match(serializeNode(ctx.rootEl), route.startsWith('orders/') ? /Order form/ : /Customer form/)
  })
}

test('No13 cập nhật tên trên thông báo đồng bộ khi đổi tên trong cùng phiên', async (t) => {
  const ctx = await setupNo4DeferredAuthHarness(t, {
    initialHash: '#orders/edit?id=42',
    initialSessionMode: 'user',
    id: 'order-sync-banner-rename',
  })
  const account = { role: 'user', login_id: 'userb', name: 'User B', session_marker: 'session-b' }
  ctx.setSessionMode(Promise.resolve({ data: account }))
  await ctx.listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'login-b' })
  await ctx.flush()
  assert.match(serializeNode(ctx.rootEl), /đồng bộ sang tài khoản User B/)

  ctx.setSessionMode(Promise.resolve({ data: { ...account, name: 'Bình' } }))
  await ctx.listeners.focus()
  await ctx.flush()
  const html = serializeNode(ctx.rootEl)
  assert.match(html, /đồng bộ sang tài khoản Bình/)
  assert.doesNotMatch(html, /User B/)
  assert.match(html, /order-id="42">Order form/)
})

test('No4 quay lại orders/edit sau khi đổi phiên không hiện tên tài khoản cũ', async (t) => {
  const hash = '#orders/edit?id=42'
  const ctx = await setupNo4DeferredAuthHarness(t, {
    initialHash: hash,
    initialSessionMode: 'user',
    id: 'no4-return-order-sync-banner',
  })
  async function switchAccount(name) {
    ctx.setSessionMode(Promise.resolve({ data: { role: 'user', name, session_marker: name } }))
    await ctx.listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: name })
    await ctx.flush()
  }

  await switchAccount('User B')
  assert.match(serializeNode(ctx.rootEl), /đồng bộ sang tài khoản User B/)
  ctx.win.location.hash = '#activate?token=tok_switch'
  await ctx.listeners.hashchange()
  await ctx.flush()
  await switchAccount('User C')

  ctx.win.location.hash = hash
  await ctx.listeners.hashchange()
  await ctx.flush()
  assert.equal(ctx.appState.currentAccount.value?.name, 'User C')
  assert.equal(ctx.appState.orderId.value, 42)
  assert.match(serializeNode(ctx.rootEl), /Order form/)
  assert.doesNotMatch(serializeNode(ctx.rootEl), /User B/)
})

for (const exit of ['goLogin', 'goRegister']) {
  test(`No4 ${exit}: đăng xuất ở tab khác khi rời #activate vô hiệu hóa phiên cũ`, async (t) => {
    const ctx = await setupNo4DeferredAuthHarness(t, {
      initialHash: '#activate?token=tok_exit',
      initialSessionMode: '401',
      id: `no4-tab-logout-${exit}`,
    })
    const stale = Promise.withResolvers()
    ctx.setSessionMode(stale.promise)
    ctx[exit]()
    await ctx.flush()
    assert.equal(ctx.appState.checkingSession.value, true)

    ctx.setSessionMode('401')
    await ctx.listeners.storage({ key: 'crm_t2_session_sync_ts', newValue: 'logout' })
    stale.resolve({ data: { role: 'user', name: 'Previous' } })
    await ctx.flush()
    assert.equal(ctx.appState.currentAccount.value, null)
    assert.equal(ctx.appState.checkingSession.value, false)
    assert.equal(ctx.appState.currentRoute.value, exit === 'goLogin' ? 'home' : 'register')
  })

  test(`No4 ${exit}: 401 cũ khi rời #activate không xóa phiên vừa đăng nhập`, async (t) => {
    const ctx = await setupNo4DeferredAuthHarness(t, {
      initialHash: '',
      initialSessionMode: '401',
      id: `no4-stale-session-${exit}`,
    })
    const login = ctx.appState.handleLogin()
    ctx.win.location.hash = '#activate?token=tok_exit'
    await ctx.listeners.hashchange()
    await ctx.flush()

    const stale = Promise.withResolvers()
    const calls = ctx.sessionCalls
    ctx.setSessionMode(stale.promise)
    ctx[exit]()
    await ctx.flush()
    assert.equal(ctx.sessionCalls, calls + 1)
    assert.equal(ctx.appState.checkingSession.value, true)

    ctx.setSessionMode('user')
    ctx.deferredLogin.resolve({ data: { role: 'user', name: 'User A', avatar_url: '' } })
    await login
    await ctx.flush()
    assert.equal(ctx.appState.currentAccount.value?.name, 'User A')

    // Simulate a response already in flight even if the old request was aborted.
    stale.reject(new ctx.apiModule.ApiError('http', { status: 401, message: 'Hết phiên.' }))
    await ctx.flush()
    assert.equal(ctx.appState.currentAccount.value?.name, 'User A')
    assert.equal(ctx.appState.checkingSession.value, false)
    assert.equal(ctx.appState.currentRoute.value, 'home')
  })
}

for (const scenario of ['ok', '401', '500']) {
  test(`No4 #activate không bị unmount khi api.logout() (${scenario}) đến muộn và kiểm phiên khi rời màn`, async (t) => {
    const ctx = await setupNo4DeferredAuthHarness(t, {
      initialHash: '#customers',
      initialSessionMode: 'user',
      id: `no4-deferred-logout-${scenario}`,
    })
    assert.equal(ctx.appState.currentAccount.value?.role, 'user')
    const logoutPromise = ctx.appState.handleLogout()
    await Promise.resolve()
    assert.ok(ctx.deferredLogout)

    const token = `tok_logout_${scenario}`
    ctx.win.location.hash = `#activate?token=${token}`
    await ctx.listeners.hashchange()
    await ctx.flush()
    assert.equal(ctx.appState.currentRoute.value, 'activate')
    assert.equal(ctx.activateUnmounted, 0)
    const callsBeforeResolve = ctx.sessionCalls

    if (scenario === 'ok') {
      ctx.deferredLogout.resolve({})
    } else if (scenario === '401') {
      ctx.deferredLogout.reject(new ctx.apiModule.ApiError('http', { status: 401, message: 'Hết phiên.' }))
    } else {
      ctx.deferredLogout.reject(new ctx.apiModule.ApiError('http', { status: 500, message: 'Lỗi máy chủ.' }))
    }
    await logoutPromise
    await ctx.flush()
    assert.equal(ctx.appState.currentRoute.value, 'activate')
    assert.equal(ctx.win.location.hash, `#activate?token=${token}`)
    assert.equal(ctx.activateUnmounted, 0)
    assert.equal(ctx.appState.loggingOut.value, false)
    assert.equal(ctx.sessionCalls, callsBeforeResolve)
    if (scenario === '500') {
      assert.equal(ctx.sessionStorageMap.get('crm_pending_logout'), '1')
      assert.equal(ctx.appState.bannerMessage.value, '')
    } else {
      assert.equal(ctx.appState.currentAccount.value, null)
      assert.equal(ctx.sessionStorageMap.get('crm_pending_logout'), undefined)
      assert.equal(ctx.tabSyncWrites.length, 1)
    }

    ctx.resolveActivateSuccess()
    await ctx.flush()
    assert.equal(ctx.lastActivateState.status, 'success')
    assert.equal(ctx.appState.currentRoute.value, 'activate')
    assert.match(serializeNode(ctx.rootEl), /Kích hoạt tài khoản thành công/)

    ctx.setSessionMode('401')
    if (scenario === 'ok') {
      ctx.goRegister()
      await ctx.flush()
      assert.equal(ctx.sessionCalls, callsBeforeResolve + 1)
      assert.equal(ctx.appState.currentRoute.value, 'register')
      assert.equal(ctx.win.location.hash, '#register')
    } else {
      ctx.goLogin()
      await ctx.flush()
      assert.equal(ctx.sessionCalls, callsBeforeResolve + 1)
      assert.equal(ctx.appState.currentRoute.value, 'home')
      assert.equal(ctx.win.location.hash, '')
      assert.match(serializeNode(ctx.rootEl), /Đăng nhập/)
    }
    assert.equal(ctx.appState.currentAccount.value, null)
  })
}

test('No4 #activate không bị unmount khi logout do sai vai trò đến muộn và kiểm phiên khi rời màn', async (t) => {
  const ctx = await setupNo4DeferredAuthHarness(t, {
    initialHash: '#customers',
    initialSessionMode: 'user',
    id: 'no4-deferred-wrong-role-logout',
  })
  const forbiddenRoute = Object.keys(ctx.routesModule.ROUTE_ACCESS).find(
    (route) => !ctx.routesModule.canRoleAccessRoute('user', route)
  )
  assert.ok(forbiddenRoute)

  const navPromise = ctx.appState.navigateTo(forbiddenRoute)
  await ctx.flush()
  assert.ok(ctx.deferredLogout)

  ctx.win.location.hash = '#activate?token=tok_wrong_role'
  await ctx.listeners.hashchange()
  await ctx.flush()
  assert.equal(ctx.appState.currentRoute.value, 'activate')
  assert.equal(ctx.activateUnmounted, 0)
  const callsBeforeResolve = ctx.sessionCalls

  ctx.deferredLogout.resolve({})
  await navPromise
  await ctx.flush()
  assert.equal(ctx.appState.currentRoute.value, 'activate')
  assert.equal(ctx.win.location.hash, '#activate?token=tok_wrong_role')
  assert.equal(ctx.activateUnmounted, 0)
  assert.equal(ctx.appState.currentAccount.value, null)
  assert.equal(ctx.appState.loggingOut.value, false)
  assert.equal(ctx.sessionCalls, callsBeforeResolve)
  assert.equal(ctx.tabSyncWrites.length, 1)

  ctx.resolveActivateSuccess()
  await ctx.flush()
  assert.equal(ctx.lastActivateState.status, 'success')
  assert.match(serializeNode(ctx.rootEl), /Kích hoạt tài khoản thành công/)

  ctx.setSessionMode('401')
  ctx.goLogin()
  await ctx.flush()
  assert.equal(ctx.sessionCalls, callsBeforeResolve + 1)
  assert.equal(ctx.appState.currentAccount.value, null)
  assert.equal(ctx.win.location.hash, '')
  assert.match(serializeNode(ctx.rootEl), /Đăng nhập/)
})

test('No2 F5 mất mạng cho thử lại và hủy GET cũ khi Admin đổi sang User', async t => {
  const list = Promise.withResolvers()
  const session = Promise.withResolvers()
  let calls = 0
  let listSignal
  const page = await mountNo9(t, {
    getSession: async () => {
      calls++
      if (calls === 1) throw new ApiError('network', { message: 'Offline' })
      if (calls === 2) return { data: { role: 'admin', login_id: 'test' } }
      return session.promise
    },
    searchUsers: ({ signal }) => {
      listSignal = signal
      return list.promise
    },
  }, '#users')
  assert.doesNotMatch(page.html(), /class="login-form"/)
  const retry = findNode(page.root, node => node.type === 'button' && serializeNode(node).includes('Thử lại'))
  await retry.props.onClick()
  await settleNo9()
  assert.match(page.html(), /Quản lý user/)
  const changed = page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'user' })
  await settleNo9()
  assert.equal(listSignal.aborted, true)
  const row = { id: 1, name: 'OldAdminRow', email: 'old@example.test', status: 1, reset_requested: 0, created: '2026' }
  list.resolve({ data: { items: [row], total: 1, page: 1, per_page: 10 } })
  await settleNo9()
  assert.doesNotMatch(page.html(), /OldAdminRow/)
  session.resolve(userSession)
  await changed
  assert.equal(calls, 3)
  assert.doesNotMatch(page.html(), /OldAdminRow|Quản lý user/)
})

for (const event of ['focus', 'visibilitychange']) {
  test('No2 ' + event + ' không có storage ẩn dữ liệu cũ và cho thử lại khi mất mạng', async t => {
    const session = Promise.withResolvers()
    const list = Promise.withResolvers()
    const admin = { data: { role: 'admin', login_id: 'test' } }
    const row = { id: 1, name: 'OldAdminRow', email: 'old@example.test', status: 1, reset_requested: 0, created: '2026' }
    const data = { items: [row], total: 1, page: 1, per_page: 10 }
    let calls = 0
    let listSignal
    const page = await mountNo9(t, {
      getSession: () => [admin, session.promise, userSession][calls++],
      searchUsers: ({ signal }) => {
        listSignal = signal
        return event === 'focus' ? list.promise : { data }
      },
    }, '#users')
    if (event === 'visibilitychange') assert.match(page.html(), /OldAdminRow/)
    const checking = page.events[event]()
    await settleNo9()
    if (event === 'focus') assert.equal(listSignal.aborted, true)
    list.resolve({ data })
    await settleNo9()
    assert.doesNotMatch(page.html(), /OldAdminRow|Quản lý user/)
    session.reject(new ApiError('network', { message: 'Offline' }))
    await checking
    await settleNo9()
    assert.doesNotMatch(page.html(), /OldAdminRow|Quản lý user/)
    const retry = findNode(page.root, node => node.type === 'button' && serializeNode(node).includes('Thử lại'))
    await retry.props.onClick()
    await settleNo9()
    assert.equal(calls, 3)
    assert.doesNotMatch(page.html(), /OldAdminRow|Quản lý user|Thử lại/)
  })
}

for (const mode of ['success', 'offline', 'error', 'new login', 'expired']) {
  test('No2 quay lại tab khi chờ reset: ' + mode, async t => {
    // Vue's v-model checks the element root when a text input changes.
    for (const name of ['Document', 'ShadowRoot']) {
      if (!(name in globalThis)) {
        globalThis[name] = class {}
        t.after(() => { delete globalThis[name] })
      }
    }
    const check = Promise.withResolvers()
    const mutation = Promise.withResolvers()
    const account = { role: 'admin', login_id: 'same', last_login: '2026-12-27 10:00', session_marker: 'a'.repeat(32) }
    const row = { id: 1, name: 'Demo', email: 'demo@example.test', status: 1, reset_requested: 1, created: '2026' }
    const searches = []
    let calls = 0
    let posts = 0
    let signal
    const page = await mountNo9(t, {
      getSession: async () => ++calls === 2 ? check.promise : { data: account },
      searchUsers: async ({ page, perPage, q }) => {
        searches.push([page, perPage, q])
        return { data: { items: [row], total: 50, page, per_page: perPage } }
      },
      getCsrfToken: async () => ({ data: { csrf_token: 'test' } }),
      mutateUser: (_, opts) => {
        posts++
        signal = opts.signal
        return mutation.promise
      },
    }, '#users')
    page.win.confirm = () => true
    const button = label => findNode(page.root, n => n.type === 'button' && serializeNode(n).includes(label))
    const input = findNode(page.root, n => n.props?.id === 'user-keyword')
    input.props['onUpdate:modelValue']('demo')
    findNode(page.root, n => n.type === 'form').props.onSubmit({ preventDefault() {} })
    await settleNo9()
    findNode(page.root, n => n.type === 'select' && n.props.onChange).props.onChange({ target: { value: '20' } })
    await settleNo9()
    button('Sau').props.onClick()
    await settleNo9()
    assert.deepEqual(searches.at(-1), [2, 20, 'demo'])
    button('Reset mật khẩu cho').props.onClick()
    await settleNo9()
    const checking = page.events.focus()
    await settleNo9()
    assert.doesNotMatch(page.html(), /demo@example|Quản lý user/)
    assert.equal(signal.aborted, false)
    if (mode === 'error') mutation.reject(new ApiError('http', { status: 502, message: 'Gửi thư thất bại' }))
    else if (mode !== 'success') mutation.resolve({ message: 'Reset thành công' })
    await settleNo9()
    assert.doesNotMatch(page.html(), /Reset thành công|Gửi thư thất bại/)
    if (mode === 'offline') check.reject(new ApiError('network', { message: 'Offline' }))
    else if (mode === 'expired') check.reject(new ApiError('http', { status: 401, message: 'Hết phiên' }))
    else check.resolve({ data: mode === 'new login' ? { ...account, session_marker: 'b'.repeat(32) } : account })
    await checking
    await settleNo9()
    if (mode === 'offline') {
      await button('Thử lại').props.onClick()
      await settleNo9()
    }
    if (mode === 'success') {
      mutation.resolve({ message: 'Reset thành công' })
      await settleNo9()
    }
    assert.equal(posts, 1)
    if (mode === 'expired') {
      assert.match(page.html(), /Đăng nhập/)
      assert.doesNotMatch(page.html(), /Reset thành công|demo@example/)
    } else if (mode === 'new login') {
      assert.deepEqual(searches.at(-1), [1, 10, undefined])
      assert.doesNotMatch(page.html(), /Reset thành công/)
    } else {
      assert.deepEqual(searches.at(-1), [2, 20, 'demo'])
      assert.match(page.html(), /Trang 2 \/ 3/)
      assert.match(page.html(), mode === 'error' ? /Gửi thư thất bại/ : /Reset thành công/)
    }
  })
}

for (const sameSession of [true, false]) {
  test('No2 chờ xác minh phiên trước khi gửi POST sau CSRF: ' + (sameSession ? 'giữ phiên' : 'đổi phiên'), async t => {
    const csrf = Promise.withResolvers()
    const check = Promise.withResolvers()
    const admin = { data: { role: 'admin', login_id: 'test', session_marker: 'a'.repeat(32) } }
    const row = { id: 1, name: 'Demo', email: 'demo@example.test', status: 1, reset_requested: 1, created: '2026' }
    let calls = 0
    let posts = 0
    const page = await mountNo9(t, {
      getSession: () => ++calls === 1 ? admin : check.promise,
      searchUsers: async () => ({ data: { items: [row], total: 1, page: 1, per_page: 10 } }),
      getCsrfToken: () => csrf.promise,
      mutateUser: async () => {
        posts++
        return { message: 'Reset thành công' }
      },
    }, '#users')
    page.win.confirm = () => true
    const reset = findNode(page.root, n => n.props?.class === 'reset-button')
    const action = reset.props.onClick()
    const checking = page.events.visibilitychange()
    await settleNo9()
    csrf.resolve({ data: { csrf_token: 'test' } })
    await settleNo9()
    assert.equal(posts, 0)
    check.resolve(sameSession ? admin : userSession)
    await checking
    await action
    await settleNo9()
    assert.equal(posts, sameSession ? 1 : 0)
    if (!sameSession) assert.doesNotMatch(page.html(), /Quản lý user|demo@example/)
  })
}

test('No5 ẩn hồ sơ ngay khi tab khác đổi phiên, bỏ qua lỗi của lần lưu cũ', async t => {
  const session = reportSession('a')
  let pending, rejectSave
  const page = await mountNo9(t, {
    getSession: () => pending || Promise.resolve(session),
    getProfile: async ({ sessionMarker }) => ({
      data: { name: 'An', email: sessionMarker[0] + '@example.test', avatar_url: null, session_marker: sessionMarker },
    }),
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: () => new Promise((_, reject) => { rejectSave = reject }),
  }, '#profile')
  assert.match(page.html(), /a@example.test/)
  const form = findNode(page.root, node => node.type === 'form')
  form.props.onSubmit({ preventDefault() {} })
  await settleNo9()
  let resolve
  pending = new Promise(done => { resolve = done })
  const check = page.events.storage({ key: 'crm_t2_session_sync_ts', newValue: 'changed' })
  await settleNo9()
  assert.doesNotMatch(page.html(), /a@example.test/)
  resolve(reportSession('b'))
  await check
  rejectSave(new Error('offline'))
  await settleNo9()
  assert.match(page.html(), /b@example.test/)
  assert.doesNotMatch(page.html(), /a@example.test|Không thể nhận dữ liệu/)
})

function installProfileDom(t) {
  for (const key of ['Document', 'ShadowRoot']) {
    if (!(key in globalThis)) {
      globalThis[key] = class {}
      t.after(() => { delete globalThis[key] })
    }
  }
}

test('No5 hết hạn kiểm tra khi focus, ẩn dữ liệu đến lúc Thử lại và giữ nháp cùng phiên', async t => {
  installProfileDom(t)
  let deadline
  t.mock.method(AbortSignal, 'timeout', duration => {
    assert.ok(duration > 0 && duration <= 15000)
    deadline = new AbortController()
    return deadline.signal
  })
  const session = reportSession('a')
  const profile = { ...session.data, email: 'a@example.test', avatar_url: null }
  let stalled = false
  const page = await mountNo9(t, {
    getSession: ({ signal }) => stalled
      ? new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))
      : Promise.resolve({ data: { ...profile } }),
    getProfile: async () => ({ data: profile }),
  }, '#profile')
  const input = () => findNode(page.root, node => node.props?.id === 'profile-name')
  input().props['onUpdate:modelValue']('Nháp')
  await settleNo9()
  stalled = true
  const checking = page.events.focus()
  await settleNo9()
  assert.doesNotMatch(page.html(), /a@example.test/)
  deadline.abort(new DOMException('Timeout', 'TimeoutError'))
  await checking
  await settleNo9()
  assert.doesNotMatch(page.html(), /a@example.test/)
  stalled = false
  await findNode(page.root, node => node.type === 'button' && node.children[0]?.text === 'Thử lại').props.onClick()
  await settleNo9()
  assert.match(page.html(), /a@example.test/)
  assert.equal(input().value, 'Nháp')
})

test('No5 Back vào hồ sơ hủy kiểm tra Home chưa xong, bỏ qua phản hồi cũ', async t => {
  const old = Promise.withResolvers()
  let calls = 0
  let homeSignal
  const page = await mountNo9(t, {
    getSession: ({ signal }) => {
      if (++calls === 2) {
        homeSignal = signal
        return old.promise
      }
      return Promise.resolve(reportSession('a'))
    },
  }, '#profile')
  page.win.location.hash = '#home'
  const home = page.events.hashchange()
  await settleNo9()
  page.win.location.hash = '#profile'
  await page.events.hashchange()
  await settleNo9()
  assert.equal(homeSignal.aborted, true)
  assert.equal(calls, 3)
  assert.match(page.html(), /Hồ sơ cá nhân/)
  old.resolve({ data: { role: 'admin', login_id: 'test' } })
  await home
  await settleNo9()
  assert.match(page.html(), /Hồ sơ cá nhân/)
})

for (const password of [false, true]) {
  test('No5 báo gián đoạn khi focus lúc lấy CSRF cho ' + (password ? 'mật khẩu' : 'hồ sơ'), async t => {
    installProfileDom(t)
    const csrf = Promise.withResolvers()
    let writes = 0
    const profile = { ...reportSession('a').data, avatar_url: null, email: 'a@example.test' }
    const page = await mountNo9(t, {
      getSession: async () => ({ data: profile }),
      getProfile: async () => ({ data: profile }),
      getCsrfToken: () => csrf.promise,
      changeProfilePassword: () => { writes++ },
      updateProfile: () => { writes++ },
    }, '#profile')
    const field = findNode(page.root, n => n.props?.id === (password ? 'current-password' : 'profile-name'))
    field.props['onUpdate:modelValue']('Nháp')
    field.parentNode.props.onSubmit({ preventDefault() {} })
    await settleNo9()
    await page.events.focus()
    csrf.resolve({ data: { csrf_token: 'csrf' } })
    await settleNo9()
    assert.equal(writes, 0)
    assert.match(page.html(), /chưa được gửi/i)
    assert.equal(field.value, 'Nháp')
  })
}

test('No5 nhận tên hợp lệ từ tab khác thì bỏ lỗi tên cũ và trạng thái aria-invalid', async t => {
  installProfileDom(t)
  const profile = { ...reportSession('a').data, avatar_url: null, email: 'a@example.test' }
  const page = await mountNo9(t, {
    getSession: async () => ({ data: { ...profile } }),
    getProfile: async () => ({ data: { ...profile } }),
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async () => { throw new ApiError('http', {
      status: 422, message: 'Vui lòng kiểm tra dữ liệu.', errors: { name: 'Không nhập quá 50 ký tự.' },
    }) },
  }, '#profile')
  const input = findNode(page.root, n => n.props?.id === 'profile-name')
  input.props['onUpdate:modelValue']('Đ'.repeat(51))
  input.parentNode.props.onSubmit({ preventDefault() {} })
  await settleNo9()
  assert.match(page.html(), /Không nhập quá/)
  input.props['onUpdate:modelValue'](profile.name)
  profile.name = 'Tên mới'
  await page.events.focus()
  await settleNo9()
  assert.equal(input.value, profile.name)
  assert.equal(input.props['aria-invalid'], false)
  assert.doesNotMatch(page.html(), /Không nhập quá|Vui lòng kiểm tra dữ liệu/)
})

test('No5 F08 phản hồi phiên cùng tài khoản đến trễ không ghi đè tên và ảnh vừa lưu', async t => {
  installProfileDom(t)
  const old = { ...reportSession('a').data, avatar_url: null, email: 'a@example.test' }
  const saved = { ...old, name: 'Tên mới', avatar_url: '/web/avatar/new.png' }
  const delayed = Promise.withResolvers()
  let requests = 0
  let postedId
  let confirmed = 0
  const page = await mountNo9(t, {
    getSession: async () => ++requests === 1 ? { data: { ...old } } : delayed.promise,
    getProfile: async ({ saveId }) => {
      if (!postedId) return { data: old }
      assert.equal(saveId, postedId)
      confirmed++
      return { data: { ...saved, session_checked: true, save_confirmed: true }, message: 'Đã cập nhật hồ sơ.' }
    },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async ({ saveId }) => {
      postedId = saveId
      return { data: saved, message: 'Đã cập nhật hồ sơ.' }
    },
  }, '#profile')
  const header = () => findNode(page.root, n => n.props?.account)?.props.account
  page.win.location.hash = '#profile?id=2'
  const checking = page.events.hashchange()
  await settleNo9()
  assert.equal(requests, 2)
  const input = findNode(page.root, n => n.props?.id === 'profile-name')
  input.props['onUpdate:modelValue'](saved.name)
  input.parentNode.props.onSubmit({ preventDefault() {} })
  await settleNo9()
  assert.equal(header().name, saved.name)
  delayed.resolve({ data: { ...old, last_login: '2026-12-31 16:00' } })
  await checking
  await settleNo9()
  assert.equal(header().name, saved.name)
  assert.equal(header().avatar_url, saved.avatar_url)
  assert.equal(header().last_login, '2026-12-31 16:00')
  assert.equal(input.value, saved.name)
  assert.equal(confirmed, 1)
  assert.match(page.html(), /Đã cập nhật hồ sơ\./)
})

for (const draft of ['', 'Nháp chưa lưu']) {
  test('No5 F12 tên cũ vô hình, đổi ở tab khác ' + (draft ? 'giữ nháp thật' : 'đồng bộ ô chưa sửa'), async t => {
    installProfileDom(t)
    const account = { ...reportSession('a').data, name: '\uFEFF', avatar_url: null, email: 'a@example.test' }
    const page = await mountNo9(t, {
      getSession: async () => ({ data: { ...account } }),
      getProfile: async () => ({ data: { ...account } }),
    }, '#profile')
    const input = findNode(page.root, n => n.props?.id === 'profile-name')
    assert.equal(input.value, '')
    if (draft) input.props['onUpdate:modelValue'](draft)
    account.name = 'Tên đã sửa'
    await page.events.focus()
    await settleNo9()
    assert.equal(input.value, draft || account.name)
    if (draft) {
      assert.match(page.html(), /cập nhật ở nơi khác/)
    } else {
      assert.equal(input.props['aria-invalid'], false)
      assert.doesNotMatch(page.html(), /Tải lại hồ sơ|Hãy nhập tên/)
    }
  })
}

test('No5 F13 gián đoạn GET đối chiếu khi focus giữ hướng dẫn, cho thử lại mà không tự ghi', async t => {
  installProfileDom(t)
  const account = { ...reportSession('a').data, avatar_url: null, email: 'a@example.test' }
  const delayed = Promise.withResolvers()
  let writes = 0
  let attempts = 0
  const page = await mountNo9(t, {
    getSession: async () => ({ data: { ...account } }),
    getProfile: async ({ saveId }) => {
      if (!saveId) return { data: account }
      if (++attempts === 1) return delayed.promise
      return { data: { ...account, save_confirmed: false } }
    },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: async () => { writes++; throw new Error('offline') },
  }, '#profile')
  const input = findNode(page.root, n => n.props?.id === 'profile-name')
  const retry = () => findNode(page.root, n => n.type === 'button' && n.children[0]?.text === 'Tải lại hồ sơ')
  input.props['onUpdate:modelValue']('Tên nháp')
  input.parentNode.props.onSubmit({ preventDefault() {} })
  await settleNo9()
  retry().props.onClick()
  await settleNo9()
  assert.equal(attempts, 1)
  await page.events.focus()
  delayed.resolve({ data: { ...account, save_confirmed: true } })
  await settleNo9()
  assert.match(page.html(), /Chưa xác nhận được kết quả lưu/)
  assert.ok(input.props.disabled)
  await retry().props.onClick()
  await settleNo9()
  assert.equal(input.value, 'Tên nháp')
  assert.ok(!input.props.disabled)
  assert.equal(attempts, 2)
  assert.equal(writes, 1)
})

for (const dirty of [false, true]) {
  test('No5 F16 đổi tham số cùng trang đồng bộ ảnh và ' + (dirty ? 'giữ nháp xung đột' : 'tên chưa sửa'), async t => {
    installProfileDom(t)
    const account = { ...reportSession('a').data, avatar_url: null, email: 'a@example.test' }
    const page = await mountNo9(t, {
      getSession: async () => ({ data: { ...account } }),
      getProfile: async () => ({ data: { ...account } }),
    }, '#profile')
    const input = findNode(page.root, n => n.props?.id === 'profile-name')
    if (dirty) input.props['onUpdate:modelValue']('Tên nháp')
    account.name = 'Tên từ nơi khác'
    account.avatar_url = '/web/avatar/latest.png'
    page.win.location.hash = '#profile?id=2'
    await page.events.hashchange()
    await settleNo9()
    assert.equal(input.value, dirty ? 'Tên nháp' : account.name)
    assert.match(page.html(), /latest\.png/)
    if (dirty) {
      assert.match(page.html(), /cập nhật ở nơi khác/)
    } else {
      assert.doesNotMatch(page.html(), /Tải lại hồ sơ/)
    }
  })
}

for (const [scenario, writing, superseded] of [
  ['GET cũ', false, false],
  ['POST bị thay thế', true, true],
  ['POST mới hơn phiên', true, false],
]) {
  test('No5 F14 ' + scenario + ' chỉ đọc lại khi phản hồi chồng nhau, không ghi lần hai', async t => {
    installProfileDom(t)
    const previous = { ...reportSession('a').data, email: 'a@example.test', avatar_url: null }
    const other = { ...previous, name: 'Phiên mới', avatar_url: '/web/avatar/second.png' }
    const mine = { ...previous, name: 'Tên gửi', avatar_url: '/web/avatar/first.png' }
    const delayed = Promise.withResolvers()
    let session = previous
    let reads = 0
    let writes = 0
    let sentId
    const page = await mountNo9(t, {
      getSession: async () => ({ data: { ...session } }),
      getProfile: async ({ saveId }) => {
        if (++reads === 1) return writing ? { data: previous } : delayed.promise
        assert.equal(saveId, sentId)
        if (!writing) return { data: other }
        return superseded
          ? { data: { ...other, save_confirmed: false, save_superseded: true } }
          : { data: { ...mine, save_confirmed: true }, message: 'Đã cập nhật hồ sơ.' }
      },
      getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
      updateProfile: ({ saveId }) => {
        writes++
        sentId = saveId
        return delayed.promise
      },
    }, '#profile')
    const input = () => findNode(page.root, n => n.props?.id === 'profile-name')
    const header = () => findNode(page.root, n => n.props?.account).props.account
    if (writing) {
      input().props['onUpdate:modelValue'](mine.name)
      input().parentNode.props.onSubmit({ preventDefault() {} })
      await settleNo9()
      assert.ok(sentId)
    }
    session = other
    page.win.location.hash = '#profile?id=2'
    await page.events.hashchange()
    await settleNo9()
    assert.equal(header().name, other.name)
    delayed.resolve({ data: writing ? mine : previous, message: 'Đã cập nhật hồ sơ.' })
    await settleNo9()
    const latest = writing && !superseded ? mine : other
    assert.equal(header().name, latest.name)
    assert.equal(header().avatar_url, latest.avatar_url)
    assert.equal(reads, 2)
    assert.equal(writes, Number(writing))
    assert.equal(input().value, superseded ? mine.name : latest.name)
    if (superseded) assert.match(page.html(), /ở nơi khác/)
    assert.equal(page.html().includes('Đã cập nhật hồ sơ.'), writing && !superseded)
  })
}

test('No5 F14 phiên thay đổi liên tiếp chỉ đọc bù một lần, sau đó chờ người dùng thử lại', async t => {
  installProfileDom(t)
  const account = { ...reportSession('a').data, email: 'a@example.test', avatar_url: null }
  const first = Promise.withResolvers()
  const second = Promise.withResolvers()
  let reads = 0
  const page = await mountNo9(t, {
    getSession: async () => ({ data: { ...account } }),
    getProfile: async () => {
      reads++
      if (reads === 1) return first.promise
      if (reads === 2) return second.promise
      return { data: { ...account } }
    },
  }, '#profile')
  async function advance(next, request) {
    const snapshot = { ...account }
    account.name = next
    page.win.location.hash = '#profile?id=' + reads
    await page.events.hashchange()
    await settleNo9()
    request.resolve({ data: snapshot })
    await settleNo9()
  }
  await advance('Tên hai', first)
  await advance('Tên cuối', second)
  assert.equal(reads, 2)
  assert.equal(findNode(page.root, n => n.props?.account).props.account.name, 'Tên cuối')
  assert.doesNotMatch(page.html(), /id="profile-name"/)
  await findNode(page.root, n => n.type === 'button' && n.children[0]?.text === 'Thử lại').props.onClick()
  await settleNo9()
  assert.equal(reads, 3)
  assert.equal(findNode(page.root, n => n.props?.id === 'profile-name').value, 'Tên cuối')
})

for (const unavailable of [false, true]) {
  test('No5 F18 POST trả trước phiên mới, ' + (unavailable ? 'đọc lỗi thì thử lại' : 'giữ nháp khi bị thay thế'), async t => {
    installProfileDom(t)
    const old = { ...reportSession('a').data, email: 'a@example.test', avatar_url: null }
    const mine = { ...old, name: 'Tên đã gửi', avatar_url: '/web/avatar/a.png' }
    const latest = { ...old, name: 'Phiên khác', avatar_url: '/web/avatar/b.png' }
    const post = Promise.withResolvers()
    const session = Promise.withResolvers()
    let sessions = 0
    let writes = 0
    let checks = 0
    let receipt
    const page = await mountNo9(t, {
      getSession: async () => ++sessions === 1 ? { data: { ...old } } : session.promise,
      getProfile: async ({ saveId }) => {
        if (!saveId) return { data: old }
        assert.equal(saveId, receipt)
        if (++checks === 1 && unavailable) throw new Error('offline')
        return { data: { ...latest, session_checked: true, save_confirmed: false, save_superseded: true } }
      },
      getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
      updateProfile: async ({ saveId }) => {
        writes++
        receipt = saveId
        return post.promise
      },
    }, '#profile')
    const input = findNode(page.root, n => n.props?.id === 'profile-name')
    const header = () => findNode(page.root, n => n.props?.account).props.account
    input.props['onUpdate:modelValue'](mine.name)
    input.parentNode.props.onSubmit({ preventDefault() {} })
    await settleNo9()
    assert.ok(receipt)
    page.win.location.hash = '#profile?id=18'
    const checking = page.events.hashchange()
    await settleNo9()
    assert.equal(sessions, 2)
    post.resolve({ data: mine, message: 'Đã cập nhật hồ sơ.' })
    await settleNo9()
    assert.doesNotMatch(page.html(), /Đã cập nhật hồ sơ\./)
    session.resolve({ data: { ...latest } })
    await checking
    await settleNo9()
    if (unavailable) {
      assert.match(page.html(), /Chưa xác nhận/)
      assert.ok(input.props.disabled)
      await findNode(page.root, n => n.type === 'button' && n.children[0]?.text === 'Tải lại hồ sơ').props.onClick()
      await settleNo9()
    }
    assert.equal(header().name, latest.name)
    assert.equal(header().avatar_url, latest.avatar_url)
    assert.equal(input.value, mine.name)
    assert.match(page.html(), /đã lưu nhưng/)
    assert.doesNotMatch(page.html(), /Đã cập nhật hồ sơ\./)
    assert.equal(checks, unavailable ? 2 : 1)
    assert.equal(writes, 1)
  })
}

test('No5 F20 lần kiểm phiên mới trong GET đối chiếu không được mất khi GET trả trước', async t => {
  installProfileDom(t)
  const old = { ...reportSession('a').data, email: 'a@example.test', avatar_url: null }
  const mine = { ...old, name: 'Tên đã gửi', avatar_url: '/web/avatar/a.png' }
  const latest = { ...old, name: 'Tên cuối', avatar_url: '/web/avatar/b.png' }
  const post = Promise.withResolvers()
  const proof = Promise.withResolvers()
  const late = Promise.withResolvers()
  let sessions = 0, reads = 0, writes = 0, receipt
  const page = await mountNo9(t, {
    getSession: async () => ++sessions < 3 ? { data: { ...old } } : late.promise,
    getProfile: async ({ saveId }) => {
      if (++reads === 1) return { data: old }
      assert.equal(saveId, receipt)
      if (reads === 2) return proof.promise
      return { data: { ...latest, save_confirmed: false, save_superseded: true } }
    },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: ({ saveId }) => {
      writes++
      receipt = saveId
      return post.promise
    },
  }, '#profile')
  const input = findNode(page.root, n => n.props?.id === 'profile-name')
  const header = () => findNode(page.root, n => n.props?.account).props.account
  input.props['onUpdate:modelValue'](mine.name)
  input.parentNode.props.onSubmit({ preventDefault() {} })
  await settleNo9()
  page.win.location.hash = '#profile?id=20'
  await page.events.hashchange()
  post.resolve({ data: mine })
  await settleNo9()
  assert.equal(reads, 2)
  page.win.location.hash = '#profile?id=21'
  const checking = page.events.hashchange()
  await settleNo9()
  assert.equal(sessions, 3)
  proof.resolve({ data: { ...mine, save_confirmed: true }, message: 'Đã cập nhật hồ sơ.' })
  await settleNo9()
  assert.doesNotMatch(page.html(), /Đã cập nhật hồ sơ\./)
  late.resolve({ data: latest })
  await checking
  await settleNo9()
  assert.equal(header().name, latest.name)
  assert.equal(header().avatar_url, latest.avatar_url)
  assert.equal(input.value, mine.name)
  assert.equal(reads, 2)
  assert.match(page.html(), /Chưa xác nhận/)
  await findNode(page.root, n => n.type === 'button' && n.children[0]?.text === 'Tải lại hồ sơ').props.onClick()
  await settleNo9()
  assert.match(page.html(), /đã lưu nhưng/)
  assert.equal(reads, 3)
  assert.equal(writes, 1)
})

test('No5 F22 GET xác nhận trước khi PHP xử lý kiểm tra phiên không được báo thành công', async t => {
  installProfileDom(t)
  const old = { ...reportSession('a').data, email: 'a@example.test', avatar_url: null }
  const mine = { ...old, name: 'Bản A', avatar_url: '/web/avatar/a.png' }
  const latest = { ...old, name: 'Bản B', avatar_url: '/web/avatar/b.png' }
  const post = Promise.withResolvers()
  const late = Promise.withResolvers()
  let checks = 0, writes = 0, sessionId, proofId
  const page = await mountNo9(t, {
    getSession: async ({ profileCheck }) => {
      if (++checks === 1) return { data: old }
      sessionId = profileCheck
      return late.promise
    },
    getProfile: async ({ saveId, profileCheck }) => {
      if (!saveId) return { data: old }
      proofId = profileCheck
      return { data: { ...mine, save_confirmed: true, session_checked: false }, message: 'Đã cập nhật hồ sơ.' }
    },
    getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
    updateProfile: () => { writes++; return post.promise },
  }, '#profile')
  const input = findNode(page.root, n => n.props?.id === 'profile-name')
  input.props['onUpdate:modelValue'](mine.name)
  input.parentNode.props.onSubmit({ preventDefault() {} })
  await settleNo9()
  page.win.location.hash = '#profile?id=22'
  const checking = page.events.hashchange()
  await settleNo9()
  post.resolve({ data: mine })
  await settleNo9()
  assert.doesNotMatch(page.html(), /Đã cập nhật hồ sơ\./)
  assert.ok(sessionId)
  assert.equal(proofId, sessionId)
  late.resolve({ data: latest })
  await checking
  await settleNo9()
  const header = findNode(page.root, n => n.props?.account).props.account
  assert.equal(header.name, latest.name)
  assert.equal(header.avatar_url, latest.avatar_url)
  assert.equal(input.value, mine.name)
  assert.match(page.html(), /Chưa xác nhận/)
  assert.equal(writes, 1)
})

for (const withPhoto of [false, true]) {
  test('No5 F23 sau 409 giữ nháp tên và ' + (withPhoto ? 'ảnh đã chọn' : 'đồng bộ ảnh chưa sửa'), async t => {
    installProfileDom(t)
    const account = { ...reportSession('a').data, email: 'a@example.test', avatar_url: '/web/avatar/old.png' }
    const page = await mountNo9(t, {
      getSession: async () => ({ data: { ...account } }),
      getProfile: async () => ({ data: { ...account } }),
      getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
      updateProfile: async () => { throw new ApiError('http', {
        status: 409, message: 'Xung đột', errors: { reason: 'profile_conflict' },
      }) },
    }, '#profile')
    const input = findNode(page.root, n => n.props?.id === 'profile-name')
    const file = findNode(page.root, n => n.props?.id === 'profile-avatar')
    const picture = () => findNode(page.root, n => n.props?.alt === 'Ảnh đại diện hiện tại').props.src
    input.props['onUpdate:modelValue']('Nháp')
    if (withPhoto) file.props.onChange({ target: { files: [new Blob(['photo'])] } })
    await settleNo9()
    const before = picture()
    input.parentNode.props.onSubmit({ preventDefault() {} })
    await settleNo9()
    assert.match(page.html(), /Tải lại hồ sơ/)
    account.name = 'Tên khác'
    account.avatar_url = '/web/avatar/remote.png'
    page.win.location.hash = '#profile?id=23'
    await page.events.hashchange()
    await settleNo9()
    assert.equal(input.value, 'Nháp')
    if (withPhoto) {
      assert.equal(picture(), before)
      file.props.onChange({ target: { files: [] } })
      await settleNo9()
    }
    assert.match(picture(), /remote\.png$/)
    assert.ok(findNode(input.parentNode, n => n.type === 'button').props.disabled)
  })
}

for (const edit of ['name', 'photo']) {
  test('No5 F24/F26 giữ ' + edit + ' và cập nhật trường còn lại khi GET đối chiếu lỗi', async t => {
    installProfileDom(t)
    const account = { ...reportSession('a').data, email: 'a@example.test', avatar_url: '/web/avatar/old.png' }
    const read = Promise.withResolvers()
    let writes = 0
    let id
    const page = await mountNo9(t, {
      getSession: async () => ({ data: { ...account } }),
      getProfile: async ({ saveId }) => {
        if (!id) return { data: { ...account } }
        assert.equal(saveId, id)
        return read.promise
      },
      getCsrfToken: async () => ({ data: { csrf_token: 'csrf' } }),
      updateProfile: async ({ saveId }) => {
        id = saveId
        writes++
        throw new Error('lost')
      },
    }, '#profile')
    const input = findNode(page.root, n => n.props?.id === 'profile-name')
    const file = findNode(page.root, n => n.props?.id === 'profile-avatar')
    const picture = () => findNode(page.root, n => n.props?.alt === 'Ảnh đại diện hiện tại').props.src
    if (edit === 'name') input.props['onUpdate:modelValue']('Nháp')
    else file.props.onChange({ target: { files: [new Blob(['photo'])] } })
    await settleNo9()
    const selected = picture()
    input.parentNode.props.onSubmit({ preventDefault() {} })
    await settleNo9()
    assert.ok(id)
    const retry = () => findNode(page.root, n => n.type === 'button' && n.children[0]?.text === 'Tải lại hồ sơ')
    retry().props.onClick()
    await settleNo9()
    account.name = 'Tên mới'
    account.avatar_url = '/web/avatar/verified.png'
    page.win.location.hash = '#profile?id=26'
    await page.events.hashchange()
    await settleNo9()
    const checkDisplay = () => {
      assert.equal(input.value, edit === 'name' ? 'Nháp' : account.name)
      if (edit === 'photo') assert.equal(picture(), selected)
      else assert.match(picture(), /verified\.png$/)
    }
    checkDisplay()
    read.reject(new Error('offline'))
    await settleNo9()
    checkDisplay()
    assert.ok(input.props.disabled && file.props.disabled)
    assert.ok(!retry().props.disabled)
    assert.equal(writes, 1)
  })
}

async function mountEmbeddedActivities(t, api) {
  const events = []
  const ActivityForm = defineComponent({
    props: ['serverTime', 'defaultTime', 'requestedAt', 'saving', 'canSave', 'errors'],
    emits: ['save', 'cancel'],
    setup(props, { emit }) {
      return () => h('div', { class: 'stub-form', 'data-time': props.defaultTime, 'data-can-save': String(props.canSave) }, [
        h('button', { type: 'button', class: 'stub-save', disabled: props.saving || !props.canSave,
          onClick: () => emit('save', { activity_type: 1, activity_at: props.defaultTime, content: 'Gọi thử', next_contact_at: null }) }, 'Lưu'),
        h('button', { type: 'button', class: 'stub-cancel', disabled: props.saving, onClick: () => emit('cancel') }, 'Hủy'),
        h('small', { class: 'stub-err' }, props.errors?.content ?? ''),
      ])
    },
  })
  const component = await loadSfcComponent(
    fileURLToPath(new URL('../src/components/CustomerActivities.vue', import.meta.url)), 'popup-unit',
    { vue: await import('vue'), apiModule: { api }, activity: await import('../src/services/activity.js'), ActivityForm }
  )
  globalThis.window = { confirm: () => true, location: { hash: '#customer?id=1' } }
  const root = makeRootContainer()
  const app = createHeadlessApp(component, {
    customer_id: 1, embedded: true, showCards: false,
    onInvalidated: data => events.push(['invalidated', data]),
    onSynced: data => events.push(['synced', data]),
    onAccessDenied: msg => events.push(['access-denied', msg]),
    onNotFound: () => events.push(['not-found']),
  })
  t.after(() => { app.unmount(); delete globalThis.window })
  app.mount(root)
  await settleNo9()
  return { root, events }
}

test('No9 popup mở bằng clock_only có CSRF, đóng bằng Hủy/×/backdrop/Escape và không đóng khi đang lưu', async t => {
  const calls = []
  let postDeferred
  const api = {
    request: async (_, { method = 'GET', query, csrfToken }) => {
      calls.push({ method, query, csrfToken })
      if (query?.clock_only) return { data: { server_time: '2026-01-01 12:34:56' } }
      if (method === 'POST') {
        postDeferred = Promise.withResolvers()
        return postDeferred.promise
      }
      return { data: { ...historyData, csrf_token: 'tok-1' } }
    },
  }
  const { root, events } = await mountEmbeddedActivities(t, api)
  const trigger = () => findNode(root, n => n.type === 'button' && serializeNode(n).includes('Thêm chăm sóc'))
  const dialog = () => findNode(root, n => n.props?.role === 'dialog')
  const backdrop = () => findNode(root, n => n.props?.class === 'modal-backdrop')

  // Open popup -> calls clock_only with CSRF, keeps hash unchanged
  trigger().props.onClick()
  await settleNo9()
  assert.equal(globalThis.window.location.hash, '#customer?id=1')
  assert.ok(dialog())
  assert.equal(calls.at(-1).query.clock_only, 1)
  assert.equal(calls.at(-1).csrfToken, 'tok-1')
  assert.equal(findNode(root, n => n.props?.class === 'stub-form').props['data-time'], '2026-01-01 12:34:56')

  // Close by Hủy
  findNode(root, n => n.props?.class === 'stub-cancel').props.onClick()
  await settleNo9()
  assert.equal(dialog(), null)

  // Open and close by ×
  trigger().props.onClick()
  await settleNo9()
  findNode(root, n => n.props?.['aria-label'] === 'Đóng').props.onClick()
  await settleNo9()
  assert.equal(dialog(), null)

  // Open and verify drag-from-inside-to-backdrop does NOT close, then real backdrop click DOES close
  trigger().props.onClick()
  await settleNo9()
  backdrop().props.onClick({ target: backdrop(), currentTarget: backdrop() })
  await settleNo9()
  assert.ok(dialog(), 'backdrop click without mousedown on backdrop must not close')
  backdrop().props.onMousedown({ target: backdrop(), currentTarget: backdrop() })
  backdrop().props.onClick({ target: backdrop(), currentTarget: backdrop() })
  await settleNo9()
  assert.equal(dialog(), null)

  // Open and close by Escape
  trigger().props.onClick()
  await settleNo9()
  backdrop().props.onKeydown({ key: 'Escape', preventDefault() {} })
  await settleNo9()
  assert.equal(dialog(), null)

  // Open, start POST -> busy locks close (Escape, ×, backdrop)
  trigger().props.onClick()
  await settleNo9()
  findNode(root, n => n.props?.class === 'stub-save').props.onClick()
  await settleNo9()
  backdrop().props.onKeydown({ key: 'Escape', preventDefault() {} })
  backdrop().props.onMousedown({ target: backdrop(), currentTarget: backdrop() })
  backdrop().props.onClick({ target: backdrop(), currentTarget: backdrop() })
  findNode(root, n => n.props?.['aria-label'] === 'Đóng').props.onClick()
  await settleNo9()
  assert.ok(dialog(), 'cannot close while saving')

  // Resolve POST -> closes popup, invalidates, reloads via GET, emits synced
  postDeferred.resolve({ data: null })
  await settleNo9()
  assert.equal(dialog(), null)
  assert.equal(globalThis.window.location.hash, '#customer?id=1')
  assert.ok(events.some(([name]) => name === 'invalidated'))
  assert.equal(events.at(-1)[0], 'synced')
})

test('No9 popup xử lý M3: POST 200 rồi GET 503 báo đã lưu và chỉ thử GET; POST mất mạng cho Kiểm tra lịch sử', async t => {
  let step = 0
  const calls = []
  const api = {
    request: async (_, { method = 'GET', query }) => {
      calls.push(query?.clock_only ? 'CLOCK' : method)
      if (query?.clock_only) return { data: { server_time: '2026-01-01 12:34:56' } }
      if (method === 'POST') {
        step++
        if (step === 1) return { data: null } // POST 200, next GET will 503
        throw new ApiError('network', { message: 'offline' })
      }
      if (step === 1 && calls.filter(c => c === 'GET').length === 2) {
        throw new ApiError('http', { status: 503, message: 'Service Unavailable' })
      }
      return { data: { ...historyData, csrf_token: 'tok-2', items: step ? [{ id: 9, activity_type: 1, activity_at: historyData.server_time, content: 'Gọi thử', next_contact_at: null }] : [] } }
    },
  }
  const { root } = await mountEmbeddedActivities(t, api)
  const trigger = () => findNode(root, n => n.type === 'button' && serializeNode(n).includes('Thêm chăm sóc'))

  // M3 case 1: POST 200 -> GET 503
  trigger().props.onClick()
  await settleNo9()
  findNode(root, n => n.props?.class === 'stub-save').props.onClick()
  await settleNo9()
  assert.equal(findNode(root, n => n.props?.role === 'dialog'), null)
  assert.match(serializeNode(root), /Đã lưu lần chăm sóc nhưng chưa thể tải lại lịch sử/)
  findNode(root, n => n.type === 'button' && serializeNode(n).includes('Thử lại')).props.onClick()
  await settleNo9()
  assert.deepEqual(calls, ['GET', 'CLOCK', 'POST', 'GET', 'GET'])
  assert.match(serializeNode(root), /Gọi thử/)

  // M3 case 2: POST network error -> popup stays open, "Kiểm tra lịch sử" closes & runs GET only
  trigger().props.onClick()
  await settleNo9()
  findNode(root, n => n.props?.class === 'stub-save').props.onClick()
  await settleNo9()
  assert.ok(findNode(root, n => n.props?.role === 'dialog'))
  assert.match(serializeNode(root), /Chưa xác nhận được kết quả lưu/)
  findNode(root, n => n.type === 'button' && serializeNode(n).includes('Kiểm tra lịch sử')).props.onClick()
  await settleNo9()
  assert.equal(findNode(root, n => n.props?.role === 'dialog'), null)
  assert.deepEqual(calls, ['GET', 'CLOCK', 'POST', 'GET', 'GET', 'CLOCK', 'POST', 'GET'])
})

test('No9 popup giữ nháp khi 422 và 403 invalid_csrf, đóng khi 403 session_required', async t => {
  let postAttempt = 0
  const calls = []
  const api = {
    request: async (_, { method = 'GET', query }) => {
      calls.push(query?.clock_only ? 'CLOCK' : method)
      if (query?.clock_only) return { data: { server_time: '2026-01-01 12:34:56' } }
      if (method === 'POST') {
        postAttempt++
        if (postAttempt === 1) throw new ApiError('http', { status: 422, message: 'Bad', errors: { content: 'Hãy nhập nội dung.' } })
        if (postAttempt === 2) throw new ApiError('http', { status: 403, message: 'Reload', errors: { reason: 'invalid_csrf' } })
        throw new ApiError('http', { status: 403, message: 'Vui lòng đăng nhập lại.', errors: { reason: 'session_required' } })
      }
      return { data: { ...historyData, csrf_token: 'tok-' + calls.length } }
    },
  }
  const { root, events } = await mountEmbeddedActivities(t, api)
  findNode(root, n => n.type === 'button' && serializeNode(n).includes('Thêm chăm sóc')).props.onClick()
  await settleNo9()

  // 422 keeps popup open and shows field error
  findNode(root, n => n.props?.class === 'stub-save').props.onClick()
  await settleNo9()
  assert.ok(findNode(root, n => n.props?.role === 'dialog'))
  assert.match(serializeNode(findNode(root, n => n.props?.class === 'stub-err')), /Hãy nhập nội dung\./)

  // 403 invalid_csrf keeps popup open, renews token via GET, warns "Chưa lưu."
  findNode(root, n => n.props?.class === 'stub-save').props.onClick()
  await settleNo9()
  assert.ok(findNode(root, n => n.props?.role === 'dialog'))
  assert.match(serializeNode(root), /Chưa lưu\./)
  assert.equal(findNode(root, n => n.props?.class === 'stub-form').props['data-can-save'], 'true')

  // 403 session_required closes popup and emits access-denied
  findNode(root, n => n.props?.class === 'stub-save').props.onClick()
  await settleNo9()
  assert.equal(findNode(root, n => n.props?.role === 'dialog'), null)
  assert.deepEqual(events.at(-1), ['access-denied', 'Vui lòng đăng nhập lại.'])
})
