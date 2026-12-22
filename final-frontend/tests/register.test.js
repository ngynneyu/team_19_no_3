import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { ApiError, createApiClient } from '../src/services/api.js'
import { buildRegistrationFormData, createAvatarDraftTracker } from '../src/services/registerFlow.js'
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

test('No3 phản hồi xác nhận chậm cho ảnh A bị bỏ qua sau khi đổi sang ảnh B', async () => {
  const tracker = createAvatarDraftTracker()
  const fields = {
    email: 'race@example.test',
    password: 'Password1',
    password_confirm: 'Password1',
    name: 'Race User',
  }
  const fileA = new File(['aaa'], 'a.png', { type: 'image/png' })
  const fileB = new File(['bbb'], 'b.png', { type: 'image/png' })

  let resolveValidateA
  const slowValidateA = new Promise((resolve) => {
    resolveValidateA = resolve
  })

  // Gửi xác nhận ảnh A trước khi đổi sang ảnh B
  let currentFile = fileA
  const snapA = tracker.beginValidate(currentFile)

  // Đổi sang ảnh B trước khi phản hồi A quay về
  const staleBeforeResp = tracker.markChanged()
  assert.equal(staleBeforeResp, '')
  currentFile = fileB

  // Phản hồi chậm của A quay về với token-A
  resolveValidateA({
    avatar_draft_token: 'token-A',
    avatar_name: 'a.png',
    avatar_size: 3,
  })
  const respA = await slowValidateA
  const appliedA = tracker.applyValidateResponse(snapA, respA, currentFile)
  assert.equal(appliedA.accepted, false)
  assert.equal(appliedA.staleTokenToCancel, 'token-A')
  assert.deepEqual(tracker.getDraft(), { token: '', name: '', size: 0 })

  // Gửi register phải mang đúng file B, không được gửi token-A
  const fdAfterSwitch = buildRegistrationFormData({
    action: 'register',
    fields,
    selectedFile: currentFile,
    draftTracker: tracker,
    preferDraftToken: true,
  })
  assert.equal(fdAfterSwitch.get('draft_avatar_token'), null)
  assert.equal(fdAfterSwitch.get('avatar')?.name, 'b.png')

  // Xác nhận lại ảnh B -> nhận token-B và gửi đúng token-B
  const snapB = tracker.beginValidate(currentFile)
  const appliedB = tracker.applyValidateResponse(snapB, {
    avatar_draft_token: 'token-B',
    avatar_name: 'b.png',
    avatar_size: 3,
  }, currentFile)
  assert.equal(appliedB.accepted, true)
  const fdAfterB = buildRegistrationFormData({
    action: 'register',
    fields,
    selectedFile: currentFile,
    draftTracker: tracker,
    preferDraftToken: tracker.canUseDraftFor(currentFile),
  })
  assert.equal(fdAfterB.get('draft_avatar_token'), 'token-B')
  assert.equal(fdAfterB.get('avatar'), null)
})

test('No3 không dùng lại token ảnh A khi đổi sang ảnh B sau bước xác nhận', () => {
  const tracker = createAvatarDraftTracker()
  const fields = { email: 'a@example.test', password: 'Password1', password_confirm: 'Password1', name: 'An' }
  const fileA = new File(['aaa'], 'a.png', { type: 'image/png' })
  const fileB = new File(['bbb'], 'b.png', { type: 'image/png' })

  const snapA = tracker.beginValidate(fileA)
  tracker.applyValidateResponse(snapA, { avatar_draft_token: 'token-A', avatar_name: 'a.png', avatar_size: 3 }, fileA)
  assert.equal(tracker.canUseDraftFor(fileA), true)
  assert.equal(tracker.canUseDraftFor(fileB), false)

  assert.equal(tracker.markChanged(), 'token-A')
  const fd = buildRegistrationFormData({
    action: 'register',
    fields,
    selectedFile: fileB,
    draftTracker: tracker,
    preferDraftToken: true,
  })
  assert.equal(fd.get('draft_avatar_token'), null)
  assert.equal(fd.get('avatar')?.name, 'b.png')
})

test('No3 RegisterForm khóa toàn bộ input bước 1 khi đang gửi xác nhận', () => {
  const src = readFileSync(new URL('../src/components/RegisterForm.vue', import.meta.url), 'utf8')
  for (const id of ['reg-email', 'reg-password', 'reg-password-confirm', 'reg-name', 'reg-avatar']) {
    const match = src.match(new RegExp(`<input[\\s\\S]*?id="${id}"[\\s\\S]*?/>`, 'm'))
    assert.ok(match, `Tìm thấy input #${id}`)
    assert.match(match[0], /:disabled="submitting"/, `Input #${id} phải bị khóa khi submitting`)
  }
})

test('No3 api.js giữ nguyên lỗi 503 khi khóa xử lý email bận', async () => {
  const busyMsg = 'Yêu cầu đăng ký cho email này đang được xử lý, vui lòng thử lại sau ít phút.'
  const client503 = createApiClient({
    fetcher: () => respond({ success: false, code: 503, message: busyMsg, errors: {} }, 503),
  })
  await assert.rejects(client503.submitRegistration(new FormData(), { csrfToken: 't' }), (err) => {
    assert.ok(err instanceof ApiError)
    assert.equal(err.status, 503)
    assert.equal(err.message, busyMsg)
    assert.deepEqual(err.errors, {})
    return true
  })
})
