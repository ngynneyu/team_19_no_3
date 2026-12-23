import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, createApiClient } from '../src/services/api.js'
import {
  FORGOT_PASSWORD_SERVER_ERROR_MESSAGE,
  createForgotPasswordFlow,
  createInitialForgotPasswordState,
} from '../src/services/forgotPasswordFlow.js'

function envelope(overrides = {}) {
  return { success: true, code: 200, message: 'OK', data: null, errors: {}, ...overrides }
}

function respond(payload, status = 200) {
  return Response.json(envelope(payload), { status })
}

test('getCsrfToken và requestPasswordReset gửi cookie phiên, JSON và X-CSRF-Token đúng hợp đồng', async () => {
  const calls = []
  const uniformMessage = 'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.'
  const client = createApiClient({
    fetcher(url, { method, headers, body, credentials }) {
      assert.equal(credentials, 'include')
      calls.push([url.pathname, method, headers.get('Content-Type'), headers.get('X-CSRF-Token'), body])
      if (url.pathname.endsWith('/csrf.php')) {
        return respond({ data: { csrf_token: 'tok-123' } })
      }
      return respond({ message: uniformMessage, data: null })
    },
  })

  const csrf = await client.getCsrfToken()
  assert.equal(csrf.data.csrf_token, 'tok-123')
  const res = await client.requestPasswordReset({ email: 'user@example.test' }, { csrfToken: 'tok-123' })
  assert.equal(res.code, 200)
  assert.equal(res.message, uniformMessage)
  assert.equal(res.data, null)
  assert.deepEqual(calls, [
    ['/app/controller/csrf.php', 'GET', null, null, undefined],
    ['/app/controller/forgot_password.php', 'POST', 'application/json', 'tok-123', '{"email":"user@example.test"}'],
  ])
})

test('requestPasswordReset giữ HTTP 422 theo trường và HTTP 429 khi vượt giới hạn', async () => {
  const { requestPasswordReset: invalid } = createApiClient({
    fetcher: () => respond({
      success: false,
      code: 422,
      message: 'Vui lòng kiểm tra dữ liệu.',
      errors: { email: 'Email không đúng định dạng.' },
    }, 422),
  })
  await assert.rejects(invalid({ email: 'bad' }, { csrfToken: 'tok' }), (err) => {
    assert.ok(err instanceof ApiError)
    assert.equal(err.status, 422)
    assert.equal(err.errors.email, 'Email không đúng định dạng.')
    return true
  })

  const { requestPasswordReset: limited } = createApiClient({
    fetcher: () => respond({
      success: false,
      code: 429,
      message: 'Vui lòng thử lại sau.',
      errors: {},
    }, 429),
  })
  await assert.rejects(limited({ email: 'a@example.test' }, { csrfToken: 'tok' }), {
    name: 'ApiError',
    kind: 'http',
    status: 429,
    code: 429,
    message: 'Vui lòng thử lại sau.',
    data: null,
    errors: {},
  })
})

test('flow bắt đầu với form trống, gửi thành công thì xóa email và hiện thông báo chuẩn', async () => {
  const msg = 'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.'
  let csrfCalls = 0
  const flow = createForgotPasswordFlow({
    apiClient: {
      async getCsrfToken() {
        csrfCalls += 1
        return envelope({ data: { csrf_token: 'csrf-a' } })
      },
      async requestPasswordReset({ email }, { csrfToken }) {
        assert.equal(email, 'user@example.test')
        assert.equal(csrfToken, 'csrf-a')
        return envelope({ message: msg, data: null })
      },
    },
    state: createInitialForgotPasswordState(),
  })

  assert.equal(flow.state.email, '')
  assert.equal(flow.state.submitting, false)
  flow.state.email = 'user@example.test'
  const ok = await flow.submit()
  assert.equal(ok, true)
  assert.equal(csrfCalls, 1)
  assert.equal(flow.state.email, '')
  assert.equal(flow.state.bannerType, 'success')
  assert.equal(flow.state.bannerMessage, msg)
  assert.equal(flow.state.submitting, false)
  assert.equal(flow.state.canRetry, false)
})

test('flow giữ lỗi 422 và 429 không bật nút Thử lại, xóa CSRF khi gặp invalid_csrf', async () => {
  let csrfCalls = 0
  const flow = createForgotPasswordFlow({
    apiClient: {
      async getCsrfToken() {
        csrfCalls += 1
        return envelope({ data: { csrf_token: `csrf-${csrfCalls}` } })
      },
      async requestPasswordReset({ email }) {
        if (email === '') {
          throw new ApiError('http', {
            status: 422,
            code: 422,
            message: 'Vui lòng kiểm tra dữ liệu.',
            errors: { email: 'Hãy nhập email.' },
          })
        }
        if (email === 'limit@example.test') {
          throw new ApiError('http', {
            status: 429,
            code: 429,
            message: 'Vui lòng thử lại sau.',
            errors: {},
          })
        }
        throw new ApiError('http', {
          status: 403,
          code: 403,
          message: 'Phiên làm việc hoặc mã CSRF không hợp lệ. Vui lòng tải lại trang.',
          errors: { reason: 'invalid_csrf' },
        })
      },
    },
  })

  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.emailError, 'Hãy nhập email.')
  assert.equal(flow.state.canRetry, false)

  flow.state.email = 'limit@example.test'
  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.bannerMessage, 'Vui lòng thử lại sau.')
  assert.equal(flow.state.emailError, '')
  assert.equal(flow.state.canRetry, false)
  assert.equal(csrfCalls, 1)

  flow.state.email = 'rotate@example.test'
  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.canRetry, true)
  assert.equal(flow.getCsrfTokenValue(), '')
  assert.equal(flow.state.submitting, false)
})

test('flow xử lý lỗi mạng cho phép thử lại và không kẹt loading', async () => {
  let attempt = 0
  const flow = createForgotPasswordFlow({
    apiClient: {
      async getCsrfToken() {
        attempt += 1
        if (attempt === 1) {
          throw new ApiError('network', { status: null, message: 'Không thể nhận dữ liệu từ API. Vui lòng thử lại.' })
        }
        return envelope({ data: { csrf_token: 'csrf-ok' } })
      },
      async requestPasswordReset() {
        return envelope({ message: 'OK', data: null })
      },
    },
  })

  flow.state.email = 'retry@example.test'
  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.submitting, false)
  assert.equal(flow.state.canRetry, true)
  assert.equal(flow.state.email, 'retry@example.test')

  assert.equal(await flow.submit(), true)
  assert.equal(flow.state.submitting, false)
  assert.equal(flow.state.canRetry, false)
  assert.equal(flow.state.bannerType, 'success')
})

test('flow bỏ phản hồi cũ khi đổi phiên (resetSession) và khi rời màn hình (dispose)', async () => {
  let resolveOld
  const oldPromise = new Promise((resolve) => {
    resolveOld = resolve
  })
  const flow = createForgotPasswordFlow({
    apiClient: {
      async getCsrfToken() {
        return envelope({ data: { csrf_token: 'csrf-old' } })
      },
      requestPasswordReset() {
        return oldPromise
      },
    },
  })

  flow.state.email = 'old@example.test'
  const pending = flow.submit()
  await Promise.resolve()
  assert.equal(flow.state.submitting, true)

  flow.resetSession()
  assert.equal(flow.state.submitting, false)
  assert.equal(flow.state.email, '')
  assert.equal(flow.getCsrfTokenValue(), '')

  resolveOld(envelope({ message: 'LEAKED OLD RESPONSE', data: null }))
  assert.equal(await pending, false)
  assert.equal(flow.state.bannerMessage, '')
  assert.equal(flow.state.email, '')
  assert.equal(flow.state.submitting, false)
})

test('flow ẩn chi tiết lỗi 5xx, hiện thông báo chung tiếng Việt và giữ nút Thử lại', async () => {
  let attempt = 0
  const flow = createForgotPasswordFlow({
    apiClient: {
      async getCsrfToken() {
        return envelope({ data: { csrf_token: 'csrf-5xx' } })
      },
      async requestPasswordReset() {
        attempt += 1
        if (attempt === 1) {
          throw new ApiError('http', {
            status: 500,
            code: 500,
            message: 'SQLSTATE[HY000]: Check database and PHP logs',
            errors: {},
          })
        }
        if (attempt === 2) {
          throw new ApiError('http', {
            status: 503,
            code: 503,
            message: 'DB unavailable - inspect php_error.log',
            errors: {},
          })
        }
        return envelope({ message: 'Đã ghi nhận yêu cầu.', data: null })
      },
    },
  })

  flow.state.email = 'user@example.test'
  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.bannerType, 'error')
  assert.equal(flow.state.bannerMessage, FORGOT_PASSWORD_SERVER_ERROR_MESSAGE)
  assert.doesNotMatch(flow.state.bannerMessage, /SQLSTATE|database|PHP logs/i)
  assert.equal(flow.state.canRetry, true)
  assert.equal(flow.state.submitting, false)
  assert.equal(flow.state.email, 'user@example.test')

  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.bannerMessage, FORGOT_PASSWORD_SERVER_ERROR_MESSAGE)
  assert.doesNotMatch(flow.state.bannerMessage, /unavailable|php_error/i)
  assert.equal(flow.state.canRetry, true)
  assert.equal(flow.state.submitting, false)

  assert.equal(await flow.submit(), true)
  assert.equal(flow.state.bannerType, 'success')
  assert.equal(flow.state.canRetry, false)
  assert.equal(flow.state.email, '')
})

test('flow ẩn chi tiết lỗi 5xx từ csrf.php và cho phép thử lại', async () => {
  let csrfAttempt = 0
  const flow = createForgotPasswordFlow({
    apiClient: {
      async getCsrfToken() {
        csrfAttempt += 1
        if (csrfAttempt === 1) {
          throw new ApiError('http', { status: 502, code: 502, message: 'Check PHP logs', errors: {} })
        }
        return envelope({ data: { csrf_token: 'csrf-recovered' } })
      },
      async requestPasswordReset() {
        return envelope({ message: 'OK', data: null })
      },
    },
  })

  flow.state.email = 'csrf5xx@example.test'
  assert.equal(await flow.submit(), false)
  assert.equal(flow.state.bannerMessage, FORGOT_PASSWORD_SERVER_ERROR_MESSAGE)
  assert.doesNotMatch(flow.state.bannerMessage, /PHP logs/i)
  assert.equal(flow.state.canRetry, true)
  assert.equal(flow.state.submitting, false)

  assert.equal(await flow.submit(), true)
  assert.equal(flow.state.canRetry, false)
})
