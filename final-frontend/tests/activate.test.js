import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiClient } from '../src/services/api.js'
import {
  ACTIVATE_MESSAGES,
  createActivateFlow,
  createInitialActivateState,
} from '../src/services/activateFlow.js'

function mockResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const VALID_SUCCESS_RESPONSE = {
  success: true,
  status: 200,
  code: 200,
  message: ACTIVATE_MESSAGES.success,
  data: { status: 'activated' },
  errors: {},
}

test('No4 activateAccount gọi GET activate.php đúng tham số và giữ mã lỗi 422/404/410', async () => {
  const calls = []
  const client = createApiClient({
    baseUrl: 'http://localhost:8000/app/controller/',
    fetcher: async (url, init) => {
      calls.push({ url: String(url), method: init.method })
      if (calls.length === 1) {
        return mockResponse({
          success: true,
          code: 200,
          message: ACTIVATE_MESSAGES.success,
          data: { status: 'activated' },
          errors: {},
        }, 200)
      }
      if (calls.length === 2) {
        return mockResponse({
          success: false,
          code: 422,
          message: ACTIVATE_MESSAGES.invalid,
          data: null,
          errors: { token: ACTIVATE_MESSAGES.invalid },
        }, 422)
      }
      if (calls.length === 3) {
        return mockResponse({
          success: false,
          code: 410,
          message: ACTIVATE_MESSAGES.expired,
          data: null,
          errors: { token: ACTIVATE_MESSAGES.expired },
        }, 410)
      }
      return mockResponse({
        success: false,
        code: 404,
        message: ACTIVATE_MESSAGES.invalid,
        data: null,
        errors: {},
      }, 404)
    },
  })

  const ok = await client.activateAccount('abc123')
  assert.equal(ok.status, 200)
  assert.equal(calls[0].method, 'GET')
  assert.equal(calls[0].url, 'http://localhost:8000/app/controller/activate.php?token=abc123')

  await assert.rejects(() => client.activateAccount(null), (err) => err.status === 422 && Boolean(err.errors?.token))
  assert.equal(calls[1].url, 'http://localhost:8000/app/controller/activate.php')

  await assert.rejects(() => client.activateAccount('expired'), (err) => err.status === 410)
  await assert.rejects(() => client.activateAccount('missing'), (err) => err.status === 404)
})

test('No4 activateFlow xử lý success, invalid (422/404), expired (410)', async () => {
  const scenarios = [
    {
      name: 'success',
      impl: async () => ({ ...VALID_SUCCESS_RESPONSE }),
      expected: { status: 'success', message: ACTIVATE_MESSAGES.success, canRetry: false },
    },
    {
      name: '422 invalid',
      impl: async () => {
        throw {
          kind: 'http',
          status: 422,
          message: ACTIVATE_MESSAGES.invalid,
          errors: { token: ACTIVATE_MESSAGES.invalid },
        }
      },
      expected: { status: 'invalid', message: ACTIVATE_MESSAGES.invalid, canRetry: false },
    },
    {
      name: '404 invalid',
      impl: async () => {
        throw {
          kind: 'http',
          status: 404,
          message: ACTIVATE_MESSAGES.invalid,
          errors: {},
        }
      },
      expected: { status: 'invalid', message: ACTIVATE_MESSAGES.invalid, canRetry: false },
    },
    {
      name: '410 expired',
      impl: async () => {
        throw {
          kind: 'http',
          status: 410,
          message: ACTIVATE_MESSAGES.expired,
          errors: { token: ACTIVATE_MESSAGES.expired },
        }
      },
      expected: { status: 'expired', message: ACTIVATE_MESSAGES.expired, canRetry: false },
    },
  ]

  for (const s of scenarios) {
    const state = createInitialActivateState()
    const flow = createActivateFlow({ apiClient: { activateAccount: s.impl }, state })
    await flow.activate('tok')
    assert.deepEqual(state, s.expected, s.name)
  }
})

test('No4 activateFlow từ chối 200 thiếu xác nhận và lỗi 422/404/410 giả từ proxy', async () => {
  const fakeResponses = [
    ['missing data', { success: true, status: 200, code: 200, message: ACTIVATE_MESSAGES.success, data: null }],
    ['wrong data.status', { success: true, status: 200, code: 200, message: ACTIVATE_MESSAGES.success, data: { status: 'pending' } }],
    ['mismatched code', { success: true, status: 200, code: 500, message: ACTIVATE_MESSAGES.success, data: { status: 'activated' } }],
    ['wrong http status', { success: true, status: 201, code: 200, message: ACTIVATE_MESSAGES.success, data: { status: 'activated' } }],
  ]
  for (const [name, payload] of fakeResponses) {
    const state = createInitialActivateState()
    const flow = createActivateFlow({
      apiClient: { activateAccount: async () => payload },
      state,
    })
    await flow.activate('tok')
    assert.deepEqual(state, { status: 'error', message: ACTIVATE_MESSAGES.retryError, canRetry: true }, name)
  }

  const fakeErrors = [
    ['proxy 404 Not Found', { kind: 'http', status: 404, message: 'Not Found', errors: {} }],
    ['422 wrong message', { kind: 'http', status: 422, message: 'SQLSTATE leak', errors: { token: 'bad' } }],
    ['422 missing errors.token', { kind: 'http', status: 422, message: ACTIVATE_MESSAGES.invalid, errors: {} }],
    ['410 missing errors.token', { kind: 'http', status: 410, message: ACTIVATE_MESSAGES.expired, errors: {} }],
    ['non-http kind 404', { kind: 'network', status: 404, message: ACTIVATE_MESSAGES.invalid }],
  ]
  for (const [name, err] of fakeErrors) {
    const state = createInitialActivateState()
    const flow = createActivateFlow({
      apiClient: { activateAccount: async () => { throw err } },
      state,
    })
    await flow.activate('tok')
    assert.deepEqual(state, { status: 'error', message: ACTIVATE_MESSAGES.retryError, canRetry: true }, name)
  }

  // Full createApiClient integration for non-JSON HTML 404
  const html404Client = createApiClient({
    baseUrl: 'http://localhost:8000/app/controller/',
    fetcher: async () => new Response('<html>404 Not Found</html>', {
      status: 404,
      headers: { 'Content-Type': 'text/html' },
    }),
  })
  const htmlState = createInitialActivateState()
  const htmlFlow = createActivateFlow({ apiClient: html404Client, state: htmlState })
  await htmlFlow.activate('tok')
  assert.deepEqual(htmlState, { status: 'error', message: ACTIVATE_MESSAGES.retryError, canRetry: true })
})

test('No4 activateFlow ẩn chi tiết lỗi 5xx/mạng, bật Thử lại và retry thành công', async () => {
  let attempt = 0
  const state = createInitialActivateState()
  const flow = createActivateFlow({
    apiClient: {
      activateAccount: async () => {
        attempt += 1
        if (attempt === 1) throw { kind: 'http', status: 500, message: 'SQLSTATE[HY000] internal secret' }
        return { ...VALID_SUCCESS_RESPONSE }
      },
    },
    state,
  })

  await flow.activate('tok')
  assert.equal(state.status, 'error')
  assert.equal(state.canRetry, true)
  assert.equal(state.message, ACTIVATE_MESSAGES.retryError)
  assert.equal(state.message.includes('SQLSTATE'), false)

  await flow.activate('tok')
  assert.equal(state.status, 'success')
  assert.equal(state.canRetry, false)
})

test('No4 activateFlow bỏ phản hồi cũ khi đổi token hoặc dispose', async () => {
  const deferred = []
  const state = createInitialActivateState()
  const flow = createActivateFlow({
    apiClient: {
      activateAccount: (token, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => {
            const err = new Error('Aborted')
            err.name = 'AbortError'
            reject(err)
          })
          deferred.push({ token, resolve, reject })
        }),
    },
    state,
  })

  const first = flow.activate('token-a')
  assert.equal(state.status, 'loading')
  const second = flow.activate('token-b')
  deferred[0].resolve({ ...VALID_SUCCESS_RESPONSE, message: 'stale' })
  deferred[1].reject({
    kind: 'http',
    status: 410,
    message: ACTIVATE_MESSAGES.expired,
    errors: { token: ACTIVATE_MESSAGES.expired },
  })
  await Promise.allSettled([first, second])
  assert.equal(state.status, 'expired')

  // Fresh flow disposed while pending must ignore late resolution
  const state2 = createInitialActivateState()
  let resolveLate
  const flow2 = createActivateFlow({
    apiClient: {
      activateAccount: () => new Promise((r) => { resolveLate = r }),
    },
    state: state2,
  })
  const pending = flow2.activate('token-c')
  flow2.dispose()
  resolveLate({ ...VALID_SUCCESS_RESPONSE })
  await pending
  assert.equal(state2.status, 'loading')
})
