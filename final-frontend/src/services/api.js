export class ApiError extends Error {
  constructor(kind, { status = null, code = null, message, data = null, errors = {} }, options) {
    super(message, options)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.success = false
    this.code = code
    this.data = data
    this.errors = errors
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isApiResponse(payload) {
  return isObject(payload)
    && typeof payload.success === 'boolean'
    && Number.isInteger(payload.code)
    && typeof payload.message === 'string'
    && Object.hasOwn(payload, 'data')
    && isObject(payload.errors)
}

export function createApiClient({
  baseUrl = import.meta.env?.VITE_API_BASE_URL,
  fetcher = globalThis.fetch.bind(globalThis),
} = {}) {
  const frontendUrl = new URL(globalThis.location?.href ?? 'http://localhost:5173/')
  const localApi = new URL('/app/controller/', frontendUrl)
  localApi.port = '8000'
  const root = new URL(baseUrl?.trim() || localApi, frontendUrl.origin)
  if (root.hostname !== frontendUrl.hostname || !['http:', 'https:'].includes(root.protocol)
    || root.username || root.password || root.search || root.hash) {
    throw new TypeError('Địa chỉ gốc API phải dùng HTTP(S), cùng hostname với Vue và chỉ chứa đường dẫn.')
  }
  if (!root.pathname.endsWith('/')) {
    root.pathname += '/'
  }

  async function request(endpoint, { method = 'GET', query = {}, json, formData, signal, csrfToken } = {}) {
    const url = new URL(endpoint, root)
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)
      || url.username || url.password) {
      throw new TypeError('Endpoint phải nằm trong địa chỉ gốc API.')
    }
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(`${key}[]`, item)
      } else if (value !== undefined && value !== null) {
        url.searchParams.set(key, value)
      }
    }

    const headers = new Headers({ Accept: 'application/json' })
    let body
    if (formData !== undefined) {
      if (json !== undefined) {
        throw new TypeError('Chỉ truyền một trong hai: json hoặc formData.')
      }
      body = formData
    } else if (json !== undefined) {
      headers.set('Content-Type', 'application/json')
      body = JSON.stringify(json)
    }
    if (csrfToken) {
      headers.set('X-CSRF-Token', csrfToken)
    }

    let response
    let content
    try {
      response = await fetcher(url, { method, headers, body, signal, credentials: 'include' })
      if (response.status !== 204) {
        content = await response.text()
      }
    } catch (cause) {
      if (signal?.aborted || cause?.name === 'AbortError') {
        throw cause
      }
      throw new ApiError('network', {
        status: response?.status,
        message: 'Không thể nhận dữ liệu từ API. Vui lòng thử lại.',
      }, { cause })
    }

    const status = response.status
    if (status === 204) {
      return { success: true, code: status, message: '', data: null, errors: {}, status }
    }

    const invalidResponse = { status, message: 'Máy chủ trả về phản hồi API không hợp lệ.' }
    let payload
    try {
      payload = JSON.parse(content)
    } catch (cause) {
      throw new ApiError('invalid-response', invalidResponse, { cause })
    }
    if (!isApiResponse(payload)) {
      throw new ApiError('invalid-response', invalidResponse)
    }
    if (!response.ok || !payload.success) {
      throw new ApiError('http', { ...payload, status })
    }
    return { ...payload, status }
  }

  return {
    request,
    getCsrfToken({ signal } = {}) {
      return request('csrf.php', { signal })
    },
    login({ identifier, password }, { signal, csrfToken } = {}) {
      return request('login.php', { method: 'POST', json: { identifier, password }, signal, csrfToken })
    },
    requestPasswordReset({ email }, { signal, csrfToken } = {}) {
      return request('forgot_password.php', { method: 'POST', json: { email }, signal, csrfToken })
    },
    getSession({ signal, profileCheck } = {}) {
      return request('session.php', { query: { profile_check: profileCheck }, signal })
    },
    getProfile({ sessionMarker, saveId, profileCheck, signal } = {}) {
      return request('profile.php', {
        query: { session_marker: sessionMarker, save_id: saveId, profile_check: profileCheck }, signal,
      })
    },
    updateProfile({ name, originalName, originalAvatarUrl, avatarFile, sessionMarker, saveId }, { signal, csrfToken } = {}) {
      const formData = new FormData()
      formData.set('name', name)
      formData.set('session_marker', sessionMarker)
      if (saveId) formData.set('save_id', saveId)
      if (originalName !== undefined) formData.set('original_name', originalName)
      // Multipart canonicalizes line breaks. Keep the exact snapshot for conflict detection.
      if (/[\r\n]/.test(originalName)) formData.set('original_name_json', JSON.stringify(originalName))
      if (avatarFile) {
        formData.set('avatar', avatarFile)
        if (originalAvatarUrl !== undefined) formData.set('original_avatar_url', originalAvatarUrl ?? '')
      }
      return request('profile.php', { method: 'POST', formData, signal, csrfToken })
    },
    changeProfilePassword({ currentPassword, newPassword, passwordConfirm, sessionMarker }, { signal, csrfToken } = {}) {
      return request('profile-password.php', {
        method: 'POST',
        json: { current_password: currentPassword, new_password: newPassword,
          password_confirm: passwordConfirm, session_marker: sessionMarker },
        signal,
        csrfToken,
      })
    },
    getReminders({ signal } = {}) {
      return request('reminders.php', { signal })
    },
    logout({ signal, csrfToken } = {}) {
      return request('logout.php', { method: 'POST', signal, csrfToken })
    },
    validateRegistration(formData, { signal, csrfToken } = {}) {
      return request('register.php', { method: 'POST', formData, signal, csrfToken })
    },
    submitRegistration(formData, { signal, csrfToken } = {}) {
      return request('register.php', { method: 'POST', formData, signal, csrfToken })
    },
    cancelRegistration(draftAvatarToken = '', { signal, csrfToken } = {}) {
      return request('register.php', {
        method: 'POST',
        json: { action: 'cancel', draft_avatar_token: draftAvatarToken },
        signal,
        csrfToken,
      })
    },
    searchCustomers({ q, types, createdFrom, createdTo, needsCare, page, perPage, signal } = {}) {
      return request('customers.php', {
        query: { q, types, created_from: createdFrom, created_to: createdTo, needs_care: needsCare ? 1 : undefined,
          page, per_page: perPage },
        signal,
      })
    },
    deleteCustomer(id, { csrfToken, signal } = {}) {
      return request('customers.php', { method: 'DELETE', json: { id }, csrfToken, signal })
    },
    getCustomerDetail(id, { signal } = {}) {
      return request('customer-detail.php', { query: { id }, signal })
    },
    getReport({ from, to, signal } = {}) {
      return request('report.php', { query: { from, to }, signal })
    },
    openCustomerForm({ customerId = null, signal } = {}) {
      return request(customerId === null ? 'customer-create.php' : 'customer-edit.php', {
        query: { id: customerId }, signal,
      })
    },
    submitCustomerForm({ customerId = null, action, formId, fields, csrfToken, signal }) {
      const { code, name, customer_type, email, phone, facebook_url, note } = fields
      const json = { code, name, customer_type, email, phone, facebook_url, note, form_id: formId }
      if (customerId === null) return request('customer-create.php', {
        method: 'POST', json: { ...json, action }, csrfToken, signal,
      })
      return request('customer-edit.php', {
        method: action === 'update' ? 'PUT' : 'POST',
        query: { id: customerId },
        json,
        csrfToken,
        signal,
      })
    },
    openOrderForm({ orderId, customerId, signal } = {}) {
      if (orderId !== undefined) return request('order-edit.php', { query: { id: orderId }, signal })
      return request('order-create.php', { query: { customer_id: customerId }, signal })
    },
    refreshOrderForm({ orderId, formId, signal }) {
      return request(orderId === undefined ? 'order-create.php' : 'order-edit.php', {
        query: { id: orderId, form_id: formId }, signal,
      })
    },
    submitOrderForm({ orderId, action, formId, fields, csrfToken, signal }) {
      const { customer_id, order_date, product_name, quantity, unit_price, payment_status, paid_amount, note } = fields
      return request(orderId === undefined ? 'order-create.php' : 'order-edit.php', {
        query: { id: orderId }, method: 'POST', csrfToken, signal,
        json: { action, form_id: formId, customer_id, order_date, product_name, quantity, unit_price,
          payment_status, paid_amount, note },
      })
    },
    activateAccount(token, { signal } = {}) {
      const query = token === null || token === undefined ? undefined : { token }
      return request('activate.php', { query, signal })
    },
    searchOrders({ customer, product, payment_status, order_date_from, order_date_to, page, per_page, signal } = {}) {
      return request('orders.php', {
        query: { customer, product, payment_status, order_date_from, order_date_to, page, per_page }, signal,
      })
    },
    deleteOrder(id, { csrfToken, signal, sessionMarker } = {}) {
      return request('orders.php', { method: 'DELETE', json: { id, session_marker: sessionMarker }, csrfToken, signal })
    },
    searchUsers({ q, status, resetRequested, page, perPage, signal } = {}) {
      return request('users.php', {
        query: {
          q,
          status: status === '' || status === undefined || status === null ? undefined : status,
          reset_requested: resetRequested ? 1 : undefined,
          page,
          per_page: perPage,
        },
        signal,
      })
    },
    mutateUser({ action, id }, { csrfToken, signal } = {}) {
      return request('users.php', {
        method: 'POST',
        json: { action, id },
        csrfToken,
        signal,
      })
    },
  }
}

export function resolveBackendAssetUrl(assetPath, {
  baseUrl = import.meta.env?.VITE_API_BASE_URL,
} = {}) {
  if (typeof assetPath !== 'string') return null
  const trimmed = assetPath.trim()
  if (!trimmed) return null
  if (/^(https?:)?\/\//i.test(trimmed) || trimmed.startsWith('data:image/')) {
    return trimmed
  }

  const frontendUrl = new URL(globalThis.location?.href ?? 'http://localhost:5173/')
  const localApi = new URL('/app/controller/', frontendUrl)
  localApi.port = '8000'
  const root = new URL(baseUrl?.trim() || localApi, frontendUrl.origin)
  const backendRootPath = root.pathname.replace(/\/app\/controller\/?$/, '/')
  const cleanRel = trimmed.replace(/^\/+/, '')
  return new URL(cleanRel, `${root.origin}${backendRootPath}`).href
}

export const api = createApiClient()
