import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { ApiError, createApiClient } from '../src/services/api.js'
import { orderErrorStatus, orderFilterErrors, validOrderPage } from '../src/services/order.js'

function envelope(overrides = {}) {
  return { success: true, code: 200, message: 'OK', data: null, errors: {}, ...overrides }
}

function respond(payload, status = 200) {
  return Response.json(envelope(payload), { status })
}

test('Home chỉ gửi cookie phiên và signal, không nhận chủ, mốc ngày hoặc giới hạn từ Vue', async () => {
  const { signal } = new AbortController()
  const client = createApiClient({
    fetcher(url, request) {
      assert.equal(url.pathname, '/app/controller/reminders.php')
      assert.equal(url.search, '')
      assert.equal(request.method, 'GET')
      assert.equal(request.body, undefined)
      assert.equal(request.credentials, 'include')
      assert.equal(request.signal, signal)
      return respond({ data: { debt: '9990998990009001' } })
    },
  })
  const result = await client.getReminders({ signal, user_id: 2, today: '2027-01-01', limit: 20 })
  assert.equal(result.data.debt, '9990998990009001')
})

test('No9 gọi chi tiết với ID và cookie phiên từ client chung', async () => {
  const client = createApiClient({
    fetcher(url, request) {
      assert.equal(url.pathname, '/app/controller/customer-detail.php')
      assert.deepEqual([...url.searchParams], [['id', '25']])
      assert.equal(request.method, 'GET')
      assert.equal(request.credentials, 'include')
      return respond({ data: { customer: { id: 25 } } })
    },
  })
  assert.equal((await client.getCustomerDetail(25, { user_id: 1 })).data.customer.id, 25)
})

for (const status of [403, 404, 409, 422]) {
  test(`No12/No13 chỉ xử lý HTTP ${status} khi đọc được lỗi JSON đúng mã`, async () => {
    const failures = [
      [new Response('<h1>Unavailable</h1>', { status }), 'invalid-response', null],
      [new Response(new ReadableStream({
        start(stream) { stream.error(new TypeError('Connection lost')) },
      }), { status }), 'network', null],
      [respond({ success: false, code: 500 }, status), 'http', null],
      [respond({ success: false, code: status }, status), 'http', status],
    ]
    for (const [response, kind, expected] of failures) {
      const api = createApiClient({ fetcher: () => response })
      await assert.rejects(api.submitOrderForm({ action: 'validate', fields: {}, orderId: 1 }), error => {
        assert.equal(error.kind, kind)
        assert.equal(error.status, status)
        assert.equal(orderErrorStatus(error), expected)
        return true
      })
    }
  })
}

test('No6 gửi đủ bộ lọc phân trang và chỉ gửi ID khách khi xóa', async () => {
  const calls = []
  const client = createApiClient({
    fetcher(url, request) {
      calls.push({ url, ...request })
      return respond({})
    },
  })
  await client.searchCustomers({ q: 'Nguyễn', types: [1, 2], createdFrom: '2026-12-01',
    createdTo: '2026-12-31', needsCare: true, page: 2, perPage: 20, user_id: 9 })
  await client.deleteCustomer(4, { csrfToken: 'fixture', user_id: 9 })
  assert.deepEqual([...calls[0].url.searchParams], [
    ['q', 'Nguyễn'], ['types[]', '1'], ['types[]', '2'], ['created_from', '2026-12-01'],
    ['created_to', '2026-12-31'], ['needs_care', '1'], ['page', '2'], ['per_page', '20'],
  ])
  assert.equal(calls[1].url.pathname, '/app/controller/customers.php')
  assert.equal(calls[1].method, 'DELETE')
  assert.equal(calls[1].credentials, 'include')
  assert.equal(calls[1].headers.get('X-CSRF-Token'), 'fixture')
  assert.deepEqual(JSON.parse(calls[1].body), { id: 4 })
})

test('No8 tải, xác nhận và cập nhật theo ID, dùng cookie và CSRF, bỏ qua chủ từ form', async () => {
  const requests = []
  const fields = { code: 'KH01', name: 'Nguyễn An', customer_type: 1, email: 'test@example.test', user_id: 99, id: 98 }
  const client = createApiClient({
    fetcher(url, request) {
      assert.equal(url.pathname, '/app/controller/customer-edit.php')
      assert.deepEqual([...url.searchParams], [['id', '4']])
      assert.equal(request.credentials, 'include')
      requests.push([request.method, request.headers.get('X-CSRF-Token'), request.body && JSON.parse(request.body)])
      return respond()
    },
  })
  await client.openCustomerForm({ customerId: 4 })
  const options = { customerId: 4, formId: 'form-id', fields, csrfToken: 'csrf-token' }
  await client.submitCustomerForm({ ...options, action: 'validate' })
  await client.submitCustomerForm({ ...options, action: 'update' })
  const body = { code: 'KH01', name: 'Nguyễn An', customer_type: 1, email: 'test@example.test', form_id: 'form-id' }
  assert.deepEqual(requests, [
    ['GET', null, undefined],
    ['POST', 'csrf-token', body],
    ['PUT', 'csrf-token', body],
  ])
})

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
  const data = { items: [], total: 0, page: 1, per_page: 10, totals: { revenue: '0', paid: '0', outstanding: '0' } }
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

test('No11 gửi mảng trạng thái, hai ngày, phân trang và chỉ xóa theo ID với CSRF', async () => {
  const { signal } = new AbortController()
  const calls = []
  const client = createApiClient({ fetcher(url, options) {
    assert.equal(url.pathname, '/app/controller/orders.php')
    assert.equal(options.credentials, 'include')
    assert.equal(options.signal, signal)
    calls.push([options.method, [...url.searchParams], options.body, options.headers.get('X-CSRF-Token')])
    return respond({})
  } })
  await client.searchOrders({ payment_status: [1, 2], order_date_from: '2026-02-01', order_date_to: '2026-02-28',
    page: 2, per_page: 20, signal, user_id: 9 })
  await client.deleteOrder(12, { signal, csrfToken: 'test', sessionMarker: 'original', user_id: 9 })
  assert.deepEqual(calls, [
    ['GET', [['payment_status[]', '1'], ['payment_status[]', '2'], ['order_date_from', '2026-02-01'],
      ['order_date_to', '2026-02-28'], ['page', '2'], ['per_page', '20']], undefined, null],
    ['DELETE', [], '{"id":12,"session_marker":"original"}', 'test'],
  ])
})

test('No11 kiểm tra ngày lịch, kiểu và thứ tự hai biên trên Vue', () => {
  const filters = { customer: 'ộ'.repeat(100), product: '', payment_status: ['1', '2'],
    order_date_from: '2028-02-29', order_date_to: '2028-02-29' }
  assert.deepEqual(orderFilterErrors(filters), {})
  for (const [key, values] of Object.entries({
    order_date_from: ['2026-02-29', '2026-1-01', ['2026-01-01']],
    order_date_to: ['2028-02-28', '2028-04-31'], customer: [false, 'ộ'.repeat(101)],
    payment_status: ['1', ['1', '5'], [['2']], [1], ['toString']],
  })) {
    for (const value of values) assert.ok(orderFilterErrors({ ...filters, [key]: value })[key])
  }
})

test('No11 không chấp nhận trang rỗng thiếu trường, sai số trang hoặc sai tiền', () => {
  const request = { page: 3, per_page: 10 }
  const data = { items: [], total: 0, page: 1, per_page: 10, totals: { revenue: '0', paid: '0', outstanding: '0' } }
  assert.ok(validOrderPage(data, request))
  for (const change of [{ page: 3 }, { total: '0' }, { per_page: 20 }, { totals: null }, { total: 1 },
    { totals: { ...data.totals, paid: '-1' } }, { totals: { ...data.totals, outstanding: '1' } },
    { totals: { ...data.totals, revenue: '0.0' } }]) {
    assert.equal(validOrderPage({ ...data, ...change }, request), false)
  }
})

test('No7 mở form, gửi CSRF và chỉ gửi các trường đăng ký', async () => {
  const context = { csrf_token: 'test-only', form_id: 'form-test' }
  const client = createApiClient({
    fetcher(url, { method, headers, body, credentials }) {
      assert.equal(url.pathname, '/app/controller/customer-create.php')
      assert.equal(credentials, 'include')
      if (method === 'GET') return respond({ data: context })
      assert.equal(method, 'POST')
      assert.equal(headers.get('X-CSRF-Token'), context.csrf_token)
      assert.equal(headers.get('Content-Type'), 'application/json')
      assert.deepEqual(JSON.parse(body), { name: 'Khách mẫu', action: 'validate', form_id: context.form_id })
      return respond({ data: { name: 'Khách mẫu' } })
    },
  })
  assert.deepEqual((await client.openCustomerForm()).data, context)
  const { data } = await client.submitCustomerForm({
    action: 'validate',
    formId: context.form_id,
    csrfToken: context.csrf_token,
    fields: { name: 'Khách mẫu', id: 1, user_id: 2 },
  })
  assert.equal(data.name, 'Khách mẫu')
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

for (const [label, status, message] of [
  ['sai thông tin đăng nhập', 401, 'Tài khoản hoặc mật khẩu không đúng.'],
  ['User chưa kích hoạt', 403, 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.'],
  ['User bị khóa', 403, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.'],
]) {
  test(`No1 giữ HTTP ${status} và thông báo tại form khi ${label}`, async () => {
    const { login } = createApiClient({
      fetcher(url, { method }) {
        assert.equal(url.pathname, '/app/controller/login.php')
        assert.equal(method, 'POST')
        return respond({ success: false, code: status, message }, status)
      },
    })
    await assert.rejects(login({ identifier: 'fixture@example.test', password: 'fixture-only' }), {
      name: 'ApiError', kind: 'http', status, code: status, message, data: null, errors: {},
    })
  })
}

test('No1 đọc phiên thiếu hoặc hết hạn giữ HTTP 401 và lời nhắc đăng nhập lại', async () => {
  const message = 'Vui lòng đăng nhập lại.'
  const { getSession } = createApiClient({
    fetcher(url, { method }) {
      assert.equal(url.pathname, '/app/controller/session.php')
      assert.equal(method, 'GET')
      return respond({ success: false, code: 401, message }, 401)
    },
  })
  await assert.rejects(getSession(), {
    name: 'ApiError', kind: 'http', status: 401, code: 401, message, data: null, errors: {},
  })
})

for (const [status, label] of [[403, 'sai quyền'], [500, 'lỗi máy chủ']]) {
  test(`phân biệt ${label} qua HTTP ${status}`, async () => {
    const { getSession } = createApiClient({
      fetcher: () => respond({ success: false, code: status, message: label }, status),
    })
    await assert.rejects(getSession(), { kind: 'http', status, code: status, message: label })
  })
}

for (const [feature, method, path] of [
  ['No6', 'searchCustomers', 'customers.php'],
  ['No11', 'searchOrders', 'orders.php'],
]) {
  for (const [reason, message] of [
    ['session_required', 'Vui lòng đăng nhập lại.'],
    ['wrong_role', 'Vui lòng đăng nhập bằng tài khoản User.'],
  ]) {
    test(`${feature} giữ HTTP 403 và lý do ${reason} cho màn hình đăng nhập`, async () => {
      const client = createApiClient({
        fetcher(url) {
          assert.equal(url.pathname, `/app/controller/${path}`)
          return respond({ success: false, code: 403, message, errors: { reason } }, 403)
        },
      })
      await assert.rejects(client[method](), {
        name: 'ApiError', kind: 'http', status: 403, code: 403, message, errors: { reason },
      })
    })
  }
}

test('giữ HTTP status khi máy chủ trả HTML hoặc JSON sai định dạng', async () => {
  const { getSession: html } = createApiClient({
    fetcher: () => new Response('<h1>Bad Gateway</h1>', { status: 502 }),
  })
  const { getSession: wrongJson } = createApiClient({
    fetcher: () => Response.json({ success: true, data: [] }),
  })
  await assert.rejects(html(), (error) => {
    assert.equal(error.kind, 'invalid-response')
    assert.equal(error.status, 502)
    assert.equal(error.code, null)
    assert.ok(error.cause instanceof SyntaxError)
    return true
  })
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

test('giữ HTTP status và cause khi kết nối bị ngắt sau header', { timeout: 5000 }, async (context) => {
  let serverSocket
  const server = createServer((request, response) => {
    serverSocket = request.socket
    response.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': 50 })
    response.write('{"success":')
  })
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
    server.closeAllConnections()
  }))
  const listening = once(server, 'listening')
  server.listen(0, 'localhost')
  await listening

  const { getSession } = createApiClient({
    baseUrl: `http://localhost:${server.address().port}/app/controller/`,
    async fetcher(url, options) {
      const response = await fetch(url, options)
      assert.equal(response.status, 200)
      serverSocket.destroy()
      return response
    },
  })
  await assert.rejects(getSession(), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.kind, 'network')
    assert.equal(error.status, 200)
    assert.equal(error.code, null)
    assert.ok(error.cause instanceof Error)
    return true
  })
})

test('truyền lại AbortError gốc khi hủy trong lúc đọc nội dung', async () => {
  const abort = new DOMException('Đã hủy đọc nội dung.', 'AbortError')
  const { getSession } = createApiClient({
    fetcher: () => new Response(new ReadableStream({
      start(stream) {
        stream.error(abort)
      },
    })),
  })
  await assert.rejects(getSession(), (error) => error === abort)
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

test('No12 gửi ID khách, lượt lưu và CSRF, bỏ chủ và tổng do trình duyệt cung cấp', async () => {
  const client = createApiClient({
    fetcher(url, { method, headers, body }) {
      assert.equal(url.pathname, '/app/controller/order-create.php')
      if (method === 'GET') assert.equal(url.search, '?customer_id=27')
      else {
        assert.equal(headers.get('X-CSRF-Token'), 'token')
        assert.deepEqual(JSON.parse(body), { action: 'create', form_id: 'form', customer_id: 27 })
      }
      return respond(envelope())
    },
  })
  await client.openOrderForm({ customerId: '27' })
  await client.submitOrderForm({
    action: 'create', formId: 'form', csrfToken: 'token',
    fields: { customer_id: 27, user_id: 2, total_amount: 1 },
  })
})
