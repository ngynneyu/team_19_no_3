export const ACTIVATE_MESSAGES = Object.freeze({
  loading: 'Đang kích hoạt tài khoản...',
  success: 'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.',
  invalid: 'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.',
  expired: 'Liên kết kích hoạt đã hết hạn. Vui lòng đăng ký lại.',
  retryError: 'Không thể kết nối máy chủ để kích hoạt tài khoản. Vui lòng thử lại.',
})

export function createInitialActivateState() {
  return {
    status: 'idle',
    message: '',
    canRetry: false,
  }
}

export function isConfirmedActivationResponse(response) {
  if (!response || typeof response !== 'object') return false
  if (response.success !== true) return false
  if (response.status !== 200) return false
  if ('code' in response && response.code !== undefined && response.code !== 200) return false
  return response.data?.status === 'activated'
}

export function isValidActivationHttpError(error, expectedStatus) {
  if (!error || typeof error !== 'object') return false
  if (error.kind !== undefined && error.kind !== 'http') return false
  if (error.status !== expectedStatus) return false
  if ('code' in error && error.code !== undefined && error.code !== expectedStatus) return false
  if ('success' in error && error.success !== undefined && error.success !== false) return false
  if (expectedStatus === 422) {
    return (
      error.message === ACTIVATE_MESSAGES.invalid &&
      error.errors?.token === ACTIVATE_MESSAGES.invalid
    )
  }
  if (expectedStatus === 404) {
    return error.message === ACTIVATE_MESSAGES.invalid
  }
  if (expectedStatus === 410) {
    return (
      error.message === ACTIVATE_MESSAGES.expired &&
      error.errors?.token === ACTIVATE_MESSAGES.expired
    )
  }
  return false
}

export function createActivateFlow({ apiClient, state }) {
  let disposed = false
  let requestSeq = 0
  let activeController = null

  function abortActive() {
    if (activeController) {
      activeController.abort()
      activeController = null
    }
  }

  async function activate(token) {
    if (disposed) return
    abortActive()
    const currentSeq = ++requestSeq
    const controller = new AbortController()
    activeController = controller

    state.status = 'loading'
    state.message = ACTIVATE_MESSAGES.loading
    state.canRetry = false

    try {
      const response = await apiClient.activateAccount(token, { signal: controller.signal })
      if (disposed || currentSeq !== requestSeq || controller.signal.aborted) return
      if (isConfirmedActivationResponse(response)) {
        state.status = 'success'
        state.message =
          typeof response.message === 'string' && response.message.trim() !== ''
            ? response.message
            : ACTIVATE_MESSAGES.success
        state.canRetry = false
        return
      }
      state.status = 'error'
      state.message = ACTIVATE_MESSAGES.retryError
      state.canRetry = true
    } catch (error) {
      if (disposed || currentSeq !== requestSeq || controller.signal.aborted || error?.name === 'AbortError') {
        return
      }
      if (isValidActivationHttpError(error, 422) || isValidActivationHttpError(error, 404)) {
        state.status = 'invalid'
        state.message = ACTIVATE_MESSAGES.invalid
        state.canRetry = false
      } else if (isValidActivationHttpError(error, 410)) {
        state.status = 'expired'
        state.message = ACTIVATE_MESSAGES.expired
        state.canRetry = false
      } else {
        state.status = 'error'
        state.message = ACTIVATE_MESSAGES.retryError
        state.canRetry = true
      }
    } finally {
      if (activeController === controller) {
        activeController = null
      }
    }
  }

  function dispose() {
    disposed = true
    requestSeq += 1
    abortActive()
  }

  return {
    activate,
    dispose,
  }
}
