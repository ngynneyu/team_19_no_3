import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, createApiClient } from '../src/services/api.js'

function envelope(overrides = {}) {
  return { success: true, code: 200, message: 'OK', data: null, errors: {}, ...overrides }
}

function respond(payload, status = 200) {
  return Response.json(envelope(payload), { status })
}

test('GET mã hóa tiếng Việt và ký tự đặc biệt, gửi cookie phiên, trả dữ liệu', async () => {
  const q = 'Nguyễn An & Cà phê+ #50% / ?'
  const data = { items: [{ code: 'KH01', name: 'Nguyễn An' }], total: 1 }
  const { searchCustomers } = createApiClient({
    baseUrl: '/crm/final-api/app/controller',
    fetcher(url, { method, headers, credentials, body }) {
      assert.equal(url.origin, 'http://localhost:5173')
      assert.equal(url.pathname, '/crm/final-api/app/controller/customers.php')
      assert.deepEqual([...url.searchParams], [['q', q]])
      assert.match(url.search, /%26/)
      assert.match(url.search, /%2B/)
      assert.equal(method, 'GET')
      assert.equal(credentials, 'include')
      assert.equal(headers.get('Accept'), 'application/json')
      assert.equal(headers.has('Content-Type'), false)
      assert.equal(body, undefined)
      return respond({ data })
    },
  })
  assert.deepEqual(await searchCustomers({ q, user_id: 10 }), { ...envelope({ data }), status: 200 })
})

test('tìm đơn theo hai ô hoặc bỏ qua ô không có giá trị, giữ danh sách rỗng', async () => {
  const queries = []
  const data = { items: [], total: 0 }
  const { searchOrders } = createApiClient({
    fetcher(url) {
      assert.equal(url.href.split('?')[0], 'http://localhost:8000/app/controller/orders.php')
      queries.push([...url.searchParams])
      return respond({ data })
    },
  })
  assert.deepEqual((await searchOrders({ customer: 'KH 01', product: 'Cà phê & trà', user_id: 9 })).data, data)
  assert.deepEqual((await searchOrders({ customer: null })).data, data)
  assert.deepEqual(queries, [[['customer', 'KH 01'], ['product', 'Cà phê & trà']], []])
})

test('POST JSON đăng nhập, GET phiên và POST đăng xuất theo hợp đồng', async () => {
  const calls = []
  const user = { role: 'user', name: 'Tài khoản thử' }
  const client = createApiClient({
    fetcher(url, { method, headers, body, credentials }) {
      assert.equal(credentials, 'include')
      assert.equal(url.search, '')
      calls.push([url.pathname, method, headers.get('Content-Type'), headers.get('X-CSRF-Token'), body])
      return respond({ data: method === 'POST' && body === undefined ? null : user })
    },
  })
  assert.deepEqual((await client.login({
    identifier: 'fixture@example.test', password: 'fixture-only', role: 'admin', user_id: 9,
  })).data, user)
  assert.deepEqual((await client.getSession()).data, user)
  assert.equal((await client.logout({ csrfToken: 'test-only' })).data, null)
  assert.deepEqual(calls, [
    ['/app/controller/login.php', 'POST', 'application/json', null, '{"identifier":"fixture@example.test","password":"fixture-only"}'],
    ['/app/controller/session.php', 'GET', null, null, undefined],
    ['/app/controller/logout.php', 'POST', null, 'test-only', undefined],
  ])
})

test('giữ lỗi theo trường từ PHP và giữ riêng mã HTTP với code của phản hồi', async () => {
  const errors = { identifier: 'Hãy nhập định danh.', password: 'Mật khẩu quá ngắn.' }
  const { login } = createApiClient({
    fetcher: () => respond({ success: false, code: 422, message: 'Dữ liệu chưa hợp lệ.', errors }, 422),
  })
  await assert.rejects(login({ identifier: '', password: '' }), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.kind, 'http')
    assert.equal(error.success, false)
    assert.equal(error.status, 422)
    assert.equal(error.code, 422)
    assert.equal(error.message, 'Dữ liệu chưa hợp lệ.')
    assert.equal(error.data, null)
    assert.deepEqual(error.errors, errors)
    return true
  })

  const { getSession } = createApiClient({
    fetcher: () => respond({ success: true, code: 200 }, 500),
  })
  await assert.rejects(getSession(), { kind: 'http', status: 500, code: 200 })
})

for (const [status, label] of [[401, 'phiên hết hạn'], [403, 'sai quyền'], [500, 'lỗi máy chủ']]) {
  test(`phân biệt ${label} qua HTTP ${status}`, async () => {
    const { getSession } = createApiClient({
      fetcher: () => respond({ success: false, code: status, message: label }, status),
    })
    await assert.rejects(getSession(), { kind: 'http', status, code: status, message: label })
  })
}

test('giữ HTTP status khi máy chủ trả HTML hoặc JSON sai định dạng', async () => {
  const { getSession: html } = createApiClient({
    fetcher: () => new Response('<h1>Bad Gateway</h1>', { status: 502 }),
  })
  const { getSession: wrongJson } = createApiClient({
    fetcher: () => Response.json({ success: true, data: [] }),
  })
  await assert.rejects(html(), { kind: 'invalid-response', status: 502, code: null })
  await assert.rejects(wrongJson(), { kind: 'invalid-response', status: 200 })
})

test('phân biệt lỗi mạng và giữ nguyên thao tác hủy request', async () => {
  const networkError = new TypeError('Failed to fetch')
  const { getSession: offline } = createApiClient({ fetcher: () => Promise.reject(networkError) })
  await assert.rejects(offline(), { kind: 'network', status: null, cause: networkError })

  const controller = new AbortController()
  controller.abort()
  const { getSession } = createApiClient({
    fetcher(url, { signal }) {
      assert.equal(signal, controller.signal)
      signal.throwIfAborted()
    },
  })
  await assert.rejects(getSession({ signal: controller.signal }), { name: 'AbortError' })
})

test('HTTP 204 thành công và không đọc JSON', async () => {
  const { request } = createApiClient({ fetcher: () => new Response(null, { status: 204 }) })
  assert.deepEqual(await request('announcement.php', { method: 'OPTIONS' }), {
    ...envelope({ code: 204, message: '' }),
    status: 204,
  })
})

test('chặn cấu hình khác hostname và endpoint đi ra ngoài thư mục API', async () => {
  assert.throws(() => createApiClient({ baseUrl: 'http://127.0.0.1:8000/' }), TypeError)
  const { request } = createApiClient({ fetcher: () => assert.fail('Không được gửi request') })
  await assert.rejects(request('https://example.test/'), TypeError)
  await assert.rejects(request('../common/db.php'), TypeError)
})
