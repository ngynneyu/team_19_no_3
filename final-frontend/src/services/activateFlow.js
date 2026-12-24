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
      if (response?.success === true) {
        state.status = 'success'
        state.message = response.message || ACTIVATE_MESSAGES.success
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
      const httpStatus = error?.status
      if (httpStatus === 422 || httpStatus === 404) {
        state.status = 'invalid'
        state.message = error.message || ACTIVATE_MESSAGES.invalid
        state.canRetry = false
      } else if (httpStatus === 410) {
        state.status = 'expired'
        state.message = error.message || ACTIVATE_MESSAGES.expired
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
