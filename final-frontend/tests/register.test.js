import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, createApiClient } from '../src/services/api.js'
import { PROTECTED_ROUTES } from '../src/services/routes.js'

function envelope(overrides = {}) {
  return { success: true, code: 200, message: 'OK', data: null, errors: {}, ...overrides }
}

function respond(payload, status = 200) {
  return Response.json(envelope(payload), { status })
}

test('No3 route #register là công khai, không nằm trong PROTECTED_ROUTES', () => {
  assert.equal(PROTECTED_ROUTES.has('register'), false)
  assert.equal(PROTECTED_ROUTES.has('profile'), true)
})

test('No3 GET csrf.php gửi cookie phiên và trả csrf_token', async () => {
  const { getCsrfToken } = createApiClient({
    fetcher(url, { method, credentials }) {
      assert.equal(url.pathname, '/app/controller/csrf.php')
      assert.equal(method, 'GET')
      assert.equal(credentials, 'include')
      return respond({ data: { csrf_token: 'tok-test-123' } })
    },
  })
  assert.equal((await getCsrfToken()).data.csrf_token, 'tok-test-123')
})

test('No3 validateRegistration gửi FormData, X-CSRF-Token và không ép Content-Type', async () => {
  const fd = new FormData()
  fd.append('action', 'validate')
  fd.append('email', 'new@example.test')

  const { validateRegistration } = createApiClient({
    fetcher(url, { method, headers, body, credentials }) {
      assert.equal(url.pathname, '/app/controller/register.php')
      assert.equal(method, 'POST')
      assert.equal(credentials, 'include')
      assert.equal(headers.get('X-CSRF-Token'), 'csrf-abc')
      assert.equal(headers.has('Content-Type'), false)
      assert.equal(body, fd)
      return respond({ data: { email: 'new@example.test', name: 'An', avatar_draft_token: 'd1' } })
    },
  })
  const res = await validateRegistration(fd, { csrfToken: 'csrf-abc' })
  assert.equal(res.data.avatar_draft_token, 'd1')
})

test('No3 giữ lỗi 422 theo trường và lỗi 502 khi gửi thư thất bại', async () => {
  const errors = {
    email: 'Email không đúng định dạng.',
    password: 'Mật khẩu phải có cả chữ và số.',
    avatar: 'Avatar không vượt quá 2MB.',
  }
  const client422 = createApiClient({
    fetcher: () => respond({ success: false, code: 422, message: 'Vui lòng kiểm tra dữ liệu.', errors }, 422),
  })
  await assert.rejects(client422.validateRegistration(new FormData(), { csrfToken: 't' }), (err) => {
    assert.ok(err instanceof ApiError)
    assert.equal(err.status, 422)
    assert.deepEqual(err.errors, errors)
    return true
  })

  const mailMsg = 'Không gửi được email kích hoạt, vui lòng thử lại sau.'
  const client502 = createApiClient({
    fetcher: () => respond({ success: false, code: 502, message: mailMsg }, 502),
  })
  await assert.rejects(client502.submitRegistration(new FormData(), { csrfToken: 't' }), {
    name: 'ApiError',
    kind: 'http',
    status: 502,
    code: 502,
    message: mailMsg,
  })
})

test('No3 cancelRegistration gửi JSON action=cancel kèm X-CSRF-Token', async () => {
  const { cancelRegistration } = createApiClient({
    fetcher(url, { method, headers, body, credentials }) {
      assert.equal(url.pathname, '/app/controller/register.php')
      assert.equal(method, 'POST')
      assert.equal(credentials, 'include')
      assert.equal(headers.get('Content-Type'), 'application/json')
      assert.equal(headers.get('X-CSRF-Token'), 'csrf-xyz')
      assert.deepEqual(JSON.parse(body), { action: 'cancel', draft_avatar_token: 'draft-1' })
      return respond({ message: 'Đã hủy tệp tạm.' })
    },
  })
  const res = await cancelRegistration('draft-1', { csrfToken: 'csrf-xyz' })
  assert.equal(res.status, 200)
})

test('api.js từ chối truyền đồng thời json và formData', async () => {
  const { request } = createApiClient({ fetcher: () => assert.fail('Không được gọi mạng') })
  await assert.rejects(
    request('register.php', { method: 'POST', json: { a: 1 }, formData: new FormData() }),
    TypeError
  )
})
