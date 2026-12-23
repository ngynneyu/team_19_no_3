export const FORGOT_PASSWORD_ROUTE = 'forgot-password'
export const FORGOT_PASSWORD_SERVER_ERROR_MESSAGE = 'Máy chủ gặp lỗi. Vui lòng thử lại.'

export function createInitialForgotPasswordState() {
  return {
    email: '',
    emailError: '',
    bannerMessage: '',
    bannerType: 'info',
    submitting: false,
    canRetry: false,
  }
}

export function createForgotPasswordFlow({
  apiClient,
  state = createInitialForgotPasswordState(),
} = {}) {
  let csrfToken = ''
  let epoch = 0
  let activeController = null

  function cancelInFlight() {
    epoch += 1
    if (activeController) {
      activeController.abort()
      activeController = null
    }
  }

  function clearFeedback() {
    state.emailError = ''
    state.bannerMessage = ''
    state.bannerType = 'info'
    state.canRetry = false
  }

  function resetSession() {
    cancelInFlight()
    csrfToken = ''
    state.email = ''
    state.submitting = false
    clearFeedback()
  }

  function dispose() {
    cancelInFlight()
    state.submitting = false
  }

  async function ensureCsrfToken(signal) {
    if (csrfToken) {
      return csrfToken
    }
    const res = await apiClient.getCsrfToken({ signal })
    const token = typeof res?.data?.csrf_token === 'string' ? res.data.csrf_token : ''
    if (!token) {
      throw new TypeError('Máy chủ không trả về mã CSRF hợp lệ.')
    }
    csrfToken = token
    return token
  }

  async function submit() {
    if (state.submitting) {
      return false
    }
    cancelInFlight()
    clearFeedback()

    const reqEpoch = epoch
    const controller = new AbortController()
    activeController = controller
    state.submitting = true

    const emailToSend = state.email

    try {
      const token = await ensureCsrfToken(controller.signal)
      if (reqEpoch !== epoch || controller.signal.aborted) {
        return false
      }
      const res = await apiClient.requestPasswordReset(
        { email: emailToSend },
        { signal: controller.signal, csrfToken: token }
      )
      if (reqEpoch !== epoch || controller.signal.aborted) {
        return false
      }
      state.email = ''
      state.bannerType = 'success'
      state.bannerMessage = res.message
      state.canRetry = false
      return true
    } catch (error) {
      if (reqEpoch !== epoch || controller.signal.aborted || error?.name === 'AbortError') {
        return false
      }
      state.bannerType = 'error'
      if (error?.kind === 'http') {
        if (error.status >= 500) {
          state.bannerMessage = FORGOT_PASSWORD_SERVER_ERROR_MESSAGE
          state.canRetry = true
        } else {
          state.bannerMessage = error.message
          if (error.status === 422 && error.errors) {
            state.emailError = error.errors.email || ''
            state.canRetry = false
          } else if (error.status === 429) {
            state.canRetry = false
          } else if (error.status === 403 && error.errors?.reason === 'invalid_csrf') {
            csrfToken = ''
            state.canRetry = true
          } else {
            state.canRetry = false
          }
        }
      } else {
        state.bannerMessage = error?.message || 'Không thể nhận dữ liệu từ API. Vui lòng thử lại.'
        state.canRetry = true
      }
      return false
    } finally {
      if (activeController === controller) {
        activeController = null
      }
      if (reqEpoch === epoch) {
        state.submitting = false
      }
    }
  }

  return {
    state,
    submit,
    resetSession,
    dispose,
    getCsrfTokenValue: () => csrfToken,
  }
}
