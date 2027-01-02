<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import AppHeader from './components/AppHeader.vue'
import CustomerList from './components/CustomerList.vue'
import UserManagement from './components/UserManagement.vue'
import ActivateAccount from './components/ActivateAccount.vue'
import ForgotPasswordForm from './components/ForgotPasswordForm.vue'
import CustomerActivities from './components/CustomerActivities.vue'
import CustomerDetail from './components/CustomerDetail.vue'
import CustomerForm from './components/CustomerForm.vue'
import OrderCreate from './components/OrderCreate.vue'
import OrderList from './components/OrderList.vue'
import RegisterForm from './components/RegisterForm.vue'
import Report from './components/Report.vue'
import Reminders from './components/Reminders.vue'
import Profile from './components/Profile.vue'
import { ApiError, api } from './services/api.js'
import {
  PROTECTED_ROUTES,
  routeCustomerId,
  parseHashRoute,
  reminderPreset,
  canRoleAccessRoute,
  wrongRoleMessageFor,
} from './services/routes.js'

const form = reactive({
  identifier: '',
  password: '',
})

const fieldErrors = reactive({
  identifier: '',
  password: '',
})

const bannerMessage = ref('')
const customerMissing = ref(false)
const bannerType = ref('info')
const submitting = ref(false)
const loggingOut = ref(false)
const checkingSession = ref(true)
const activitySessionError = ref(false)
const currentAccount = ref(null)
const SESSION_SYNC_BANNER = Symbol('session-sync')
const bannerText = computed(() => {
  if (bannerMessage.value !== SESSION_SYNC_BANNER) return bannerMessage.value
  const account = currentAccount.value
  return account ? `Phiên làm việc đã được đồng bộ sang tài khoản ${account.name || account.login_id}.` : ''
})

function orderSelection({ params }) {
  const ids = params.getAll('customer_id')
  return ids.length > 1 ? '' : ids[0]
}

function activateToken({ route, params }) {
  if (route !== 'activate') return null
  if (!params.has('token')) return null
  const tokens = params.getAll('token')
  return tokens.length === 1 ? tokens[0] : ''
}

const initialRoute = parseHashRoute(window.location.hash)
const activationToken = ref(activateToken(initialRoute))
const orderCustomerId = ref(orderSelection(initialRoute))
const currentRoute = ref(initialRoute.route)
const listPreset = ref(reminderPreset(initialRoute))
const isOrderFormRoute = computed(() => ['orders/new', 'orders/edit'].includes(currentRoute.value))
const isOrderRoute = computed(() => currentRoute.value === 'orders' || isOrderFormRoute.value)
const isActivityRoute = computed(() => ['customer', 'activity-new'].includes(currentRoute.value))
const isEditRoute = computed(() => currentRoute.value === 'customers/edit')
const isReport = computed(() => currentRoute.value === 'reports')
const reportPeriod = ref(null)
const isListRoute = computed(() => ['customers', 'orders', 'users', 'reports'].includes(currentRoute.value))
const canRetrySession = computed(() => currentRoute.value === 'profile' || isEditRoute.value || isListRoute.value || isOrderFormRoute.value)
const isCustomerFormRoute = computed(() => isEditRoute.value || currentRoute.value === 'customers/new')
const initialActivityPending = ref(isActivityRoute.value)
const recordId = ref(routeCustomerId(initialRoute))
const orderId = computed(() => currentRoute.value === 'orders/edit' ? recordId.value : undefined)
const sessionVersion = ref(0)
const listResyncPending = ref(false)
const orderRetryVersion = ref(0)
const forgotSessionKey = ref(0)
const formSessionState = ref('ready')
const isProfile = computed(() => currentRoute.value === 'profile' && isUser.value)
const canPreserveSession = computed(() => isProfile.value || isOrderRoute.value || (currentRoute.value === 'users' && isAdmin.value))
const verifyingWorkspace = computed(() => canPreserveSession.value && formSessionState.value !== 'ready')
let formSessionCheck = 0
const TAB_SYNC_STORAGE_KEY = 'crm_t2_session_sync_ts'
const PENDING_LOGOUT_KEY = 'crm_pending_logout'
let logoutUnconfirmed = false
try {
  logoutUnconfirmed = window.sessionStorage?.getItem(PENDING_LOGOUT_KEY) === '1'
} catch {
  // Storage may be unavailable in private browsing.
}

function setLogoutPending(pending) {
  if (logoutUnconfirmed === pending) return
  logoutUnconfirmed = pending
  try {
    // Only the initiating tab needs to remember an unresolved logout across F5.
    if (pending) window.sessionStorage?.setItem(PENDING_LOGOUT_KEY, '1')
    else window.sessionStorage?.removeItem(PENDING_LOGOUT_KEY)
  } catch {
    // Keep the in-memory flag for focus and visibility checks.
  }
}

function notifyOtherTabsSessionChanged() {
  setLogoutPending(false)
  try {
    window.localStorage.setItem(TAB_SYNC_STORAGE_KEY, `${Date.now()}_${Math.random()}`)
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

const isAdmin = computed(() => currentAccount.value?.role === 'admin')
const isUser = computed(() => currentAccount.value?.role === 'user')

let profileRevision = 0
function updateProfileAccount(profile) {
  if (!currentAccount.value || !profile || typeof profile !== 'object') return
  if (!isProfile.value || checkingSession.value || verifyingWorkspace.value) return
  profileRevision++
  currentAccount.value.name = profile.name
  currentAccount.value.avatar_url = profile.avatar_url
}

function clearUrlHash() {
  activitySessionError.value = false
  initialActivityPending.value = false
  customerMissing.value = false
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  currentRoute.value = 'home'
}

let syncInFlight = null
const profileCheck = ref('')
let sessionEpoch = 0
let activeSessionAbortController = null
let checkingActivitySession = false
let localLoginReason = null
let needsSessionCheckAfterActivate = false
let sessionDirtyOnActivate = false

function confirmSessionExpired() {
  // Keep the No9 registration check, but a login after a verified 401 is a new session.
  if (localLoginReason) localLoginReason = 'expired'
  if (logoutUnconfirmed) notifyOtherTabsSessionChanged()
}

function invalidatePendingSessionChecks() {
  sessionEpoch += 1
  checkingActivitySession = false
  if (activeSessionAbortController) {
    activeSessionAbortController.abort()
    activeSessionAbortController = null
  }
  syncInFlight = null
  profileCheck.value = ''
}

// Back can leave No9 or its registration check before the role is known.
// Show login locally without ending the other tab's session.
function redirectIfLocalLoginRequired(role) {
  const starting = isActivityRoute.value && (!currentAccount.value || initialActivityPending.value)
  const leftDuringCheck = !isActivityRoute.value && checkingSession.value &&
    (checkingActivitySession || localLoginReason)
  if (!isOrderRoute.value && !isReport.value && !starting && !leftDuringCheck) return false
  if (canRoleAccessRoute(role, currentRoute.value)) return false
  handleAccessDenied(wrongRoleMessageFor(currentRoute.value), 'wrong_role')
  return true
}

function sessionSignal(controller) {
  return currentRoute.value === 'profile'
    ? AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    : controller.signal
}

async function syncActiveSession(forceAccountReset = false) {
  if (currentRoute.value === 'activate') return false
  if ((!currentAccount.value && !logoutUnconfirmed) || loggingOut.value || checkingSession.value) return
  if (syncInFlight) return syncInFlight

  const revision = profileRevision
  const epoch = sessionEpoch
  const controller = new AbortController()
  activeSessionAbortController = controller

  // Correlate overlapping reads by when PHP handles them, not browser start order.
  profileCheck.value = isProfile.value && !verifyingWorkspace.value
    ? crypto.getRandomValues(new Uint32Array(4)).join('-') : ''
  syncInFlight = (async () => {
    try {
      const { data } = await api.getSession({
        signal: sessionSignal(controller), profileCheck: profileCheck.value || undefined,
      })
      if (
        epoch !== sessionEpoch ||
        controller.signal.aborted ||
        loggingOut.value ||
        !data
      ) {
        return false
      }

      setLogoutPending(false)
      if (currentRoute.value === 'activate') return false
      // A late check after No9 has shown login must not reopen the old workspace.
      if (!currentAccount.value || redirectIfLocalLoginRequired(data.role)) return
      const prev = currentAccount.value
      // Display fields can change without a new login. Never unlock a marked
      // order session using a response that lacks the user marker.
      const markedUser = prev.role === 'user' && data.role === 'user' && prev.session_marker
      if (markedUser && !data.session_marker) return false
      const accountChanged =
        forceAccountReset ||
        prev.role !== data.role ||
        prev.login_id !== data.login_id ||
        prev.session_marker !== data.session_marker ||
        (!markedUser && (prev.name !== data.name ||
          prev.avatar_url !== data.avatar_url || prev.last_login !== data.last_login))

      // Profile re-reads conflicting fields before publishing during an active check.
      // Keep that read, but still apply identity changes and other session fields.
      currentAccount.value = markedUser && !accountChanged && revision !== profileRevision
        ? { ...data, name: prev.name, avatar_url: prev.avatar_url }
        : data

      if (accountChanged) {
        sessionVersion.value += 1
        bannerType.value = 'info'
        bannerMessage.value = SESSION_SYNC_BANNER

        if (!canRoleAccessRoute(data.role, currentRoute.value)) {
          currentRoute.value = 'home'
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + '#home'
          )
        }
      }
      return true
    } catch (error) {
      if (
        epoch !== sessionEpoch ||
        controller.signal.aborted ||
        loggingOut.value ||
        (!currentAccount.value && !logoutUnconfirmed) ||
        error?.name === 'AbortError'
      ) {
        return false
      }
      if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
        if (currentRoute.value === 'activate') {
          currentAccount.value = null
          needsSessionCheckAfterActivate = true
          sessionDirtyOnActivate = true
          forgotSessionKey.value += 1
          form.identifier = ''
          form.password = ''
          confirmSessionExpired()
          return false
        }
        redirectToLogin('Phiên đăng nhập đã thay đổi hoặc hết hạn ở tab khác. Vui lòng đăng nhập lại.', 'error')
        confirmSessionExpired()
      }
      return false
    } finally {
      if (activeSessionAbortController === controller) {
        activeSessionAbortController = null
      }
      if (epoch === sessionEpoch) {
        syncInFlight = null
        profileCheck.value = ''
      }
    }
  })()

  return syncInFlight
}

async function navigateTo(route) {
  await syncActiveSession()
  if (currentRoute.value === 'activate' || !currentAccount.value || loggingOut.value) return
  if (!canRoleAccessRoute(currentAccount.value.role, route)) {
    await handleWrongRoleNavigation(route)
    return
  }
  window.location.hash = `#${route}`
  currentRoute.value = route
}

function redirectToLogin(message, type = 'error') {
  if (isActivityRoute.value || checkingActivitySession || activitySessionError.value) {
    // Only a local redirect must ignore a late Admin response. After logout, accept a new login.
    localLoginReason = loggingOut.value || logoutUnconfirmed ? null : 'local'
  }
  invalidatePendingSessionChecks()
  formSessionCheck += 1
  formSessionState.value = 'ready'
  checkingSession.value = false
  currentAccount.value = null
  form.identifier = ''
  reportPeriod.value = null
  form.password = ''
  clearUrlHash()
  bannerType.value = type
  bannerMessage.value = message
}

const canViewCurrentRoute = computed(() => {
  if (!currentAccount.value) return false
  return canRoleAccessRoute(currentAccount.value.role, currentRoute.value)
})

function finishLogout() {
  loggingOut.value = false
  if (!currentAccount.value) return
  if (currentRoute.value === 'activate') {
    needsSessionCheckAfterActivate = true
    sessionDirtyOnActivate = true
    return
  }

  // A lost response can leave No9 open in another tab. Only announce a confirmed expiry.
  if (checkingSession.value) {
    fetchCurrentSession(true)
  } else {
    syncActiveSession()
  }
}

function completeConfirmedLogout(message, type) {
  notifyOtherTabsSessionChanged()
  if (currentRoute.value === 'activate') {
    invalidatePendingSessionChecks()
    localLoginReason = null
    formSessionCheck += 1
    formSessionState.value = 'ready'
    checkingSession.value = false
    activitySessionError.value = false
    initialActivityPending.value = false
    customerMissing.value = false
    currentAccount.value = null
    sessionVersion.value += 1
    forgotSessionKey.value += 1
    form.identifier = ''
    form.password = ''
    needsSessionCheckAfterActivate = true
    sessionDirtyOnActivate = true
    return
  }
  redirectToLogin(message, type)
}

async function handleWrongRoleNavigation(route) {
  const message = wrongRoleMessageFor(route)
  loggingOut.value = true
  setLogoutPending(true)
  try {
    await api.logout()
    completeConfirmedLogout(message, 'error')
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      completeConfirmedLogout(message, 'error')
      return
    }
    if (currentRoute.value === 'activate') {
      needsSessionCheckAfterActivate = true
      sessionDirtyOnActivate = true
      return
    }
    bannerType.value = 'error'
    bannerMessage.value = `${message} Không thể kết nối máy chủ để đăng xuất phiên hiện tại, vui lòng kiểm tra mạng và thử lại.`
  } finally {
    finishLogout()
  }
}

function openForgotPassword() {
  clearErrors()
  window.location.hash = '#forgot-password'
  currentRoute.value = 'forgot-password'
}

function openRegisterFromActivate() {
  const checkSession = needsSessionCheckAfterActivate || currentRoute.value === 'activate'
  const sessionChanged = sessionDirtyOnActivate || logoutUnconfirmed
  needsSessionCheckAfterActivate = false
  sessionDirtyOnActivate = false
  clearErrors()
  window.location.hash = '#register'
  currentRoute.value = 'register'
  if (checkSession) {
    fetchCurrentSession(sessionChanged)
  }
}

function backToLogin() {
  const checkSession = needsSessionCheckAfterActivate || currentRoute.value === 'activate'
  const sessionChanged = sessionDirtyOnActivate || logoutUnconfirmed
  needsSessionCheckAfterActivate = false
  sessionDirtyOnActivate = false
  clearErrors()
  clearUrlHash()
  if (checkSession) {
    fetchCurrentSession(sessionChanged)
  }
}

function enforceRouteAccess(route) {
  if (!currentAccount.value) {
    if (route !== 'home' && PROTECTED_ROUTES.has(route)) {
      redirectToLogin('Vui lòng đăng nhập để tiếp tục.', 'error')
    }
    return
  }

  if (route === 'forgot-password') {
    clearUrlHash()
    return
  }

  if (route === 'register') {
    if (currentAccount.value.role === 'user') {
      currentRoute.value = 'profile'
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search + '#profile'
      )
      return
    }
    currentRoute.value = 'home'
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search + '#home'
    )
    bannerType.value = 'info'
    bannerMessage.value = 'Không thể đăng ký khi đang đăng nhập Admin.'
    return
  }

  if (!canRoleAccessRoute(currentAccount.value.role, route)) {
    if (redirectIfLocalLoginRequired(currentAccount.value.role)) return
    handleWrongRoleNavigation(route)
  } else if (isEditRoute.value && recordId.value === null) {
    customerNotFound()
  }
}

async function updateRoute() {
  const prevRoute = currentRoute.value
  const parsed = parseHashRoute(window.location.hash)
  activationToken.value = activateToken(parsed)
  const id = routeCustomerId(parsed)
  const changed = parsed.route !== prevRoute || id !== recordId.value
  const nextCustomer = orderSelection(parsed)
  const leavingUnverifiedWorkspace = verifyingWorkspace.value &&
    (changed || nextCustomer !== orderCustomerId.value)
  orderCustomerId.value = nextCustomer
  const waitingForHistory = isActivityRoute.value && initialActivityPending.value && !checkingSession.value
  currentRoute.value = parsed.route
  if (!isReport.value) reportPeriod.value = null
  listPreset.value = reminderPreset(parsed)
  recordId.value = id
  customerMissing.value = false
  if (changed) {
    initialActivityPending.value = isActivityRoute.value
    listResyncPending.value = false
  }
  if (!currentAccount.value && prevRoute !== currentRoute.value) {
    clearErrors()
  }
  if (parsed.route === 'activate') {
    // The workspace banner can name an account that changes while activation is open.
    bannerMessage.value = ''
    needsSessionCheckAfterActivate = true
    invalidatePendingSessionChecks()
    // The interrupted form check must not mark a later visit as failed.
    formSessionCheck += 1
    formSessionState.value = 'ready'
    checkingSession.value = false
    activitySessionError.value = false
    return
  }
  if (needsSessionCheckAfterActivate) {
    const sessionChanged = sessionDirtyOnActivate || logoutUnconfirmed
    needsSessionCheckAfterActivate = false
    sessionDirtyOnActivate = false
    return fetchCurrentSession(sessionChanged)
  }
  // Verify the destination before showing a header or data from a different session.
  if (leavingUnverifiedWorkspace) {
    currentAccount.value = null
    bannerMessage.value = ''
    return fetchCurrentSession(true)
  }
  // Back from the retry screen still needs a verified session at its destination.
  if (activitySessionError.value || (!currentAccount.value && formSessionState.value === 'failed')) {
    return fetchCurrentSession(true)
  }
  if (localLoginReason && parsed.route === 'register' && !currentAccount.value) {
    return fetchCurrentSession()
  }
  // Also verify the destination before mounting it if Back interrupted the first No9 read.
  if (changed && (isActivityRoute.value || waitingForHistory) && currentAccount.value && !loggingOut.value) {
    checkingActivitySession = true
    return fetchCurrentSession(true)
  }
  // Back to No5 cannot inherit a check started on a route with no timeout.
  if (changed && parsed.route === 'profile' && checkingSession.value && !loggingOut.value) {
    return fetchCurrentSession(true)
  }
  // Verify the header identity before mounting a fresh Home snapshot on Back.
  if (changed && currentRoute.value === 'home' && isUser.value && !checkingSession.value && !loggingOut.value) {
    return fetchCurrentSession(true)
  }
  if (!checkingSession.value) {
    // A different tab may have changed the cookie without a storage or focus event.
    // Verify before mounting the destination, unless a session check already covers this navigation.
    if (prevRoute !== parsed.route && (parsed.route === 'orders' || parsed.route === 'profile' || isReport.value) && currentAccount.value && !loggingOut.value) {
      return fetchCurrentSession(true)
    }
    await syncActiveSession()
    if (!checkingSession.value) enforceRouteAccess(currentRoute.value)
  }
}

function customerNotFound() {
  initialActivityPending.value = false
  currentRoute.value = 'customers'
  listPreset.value = ''
  window.history.replaceState(null, '', '#customers')
  customerMissing.value = true
  bannerMessage.value = ''
}

function pauseListSession() {
  invalidatePendingSessionChecks()
  formSessionCheck += 1
  listResyncPending.value = false
  formSessionState.value = 'failed'
}

function showListSessionRetry() {
  currentAccount.value = null
  pauseListSession()
}

function handleListSessionChange() {
  // Checking the session remounts the active list or report, so the retry limit must live here.
  if (listResyncPending.value) return showListSessionRetry()
  listResyncPending.value = true
  return fetchCurrentSession(true)
}

function handleAccessDenied(message, reason) {
  // A role check or the order API can reject Admin before the storage event arrives.
  if ((isOrderRoute.value || isReport.value || currentRoute.value === 'home') && reason === 'wrong_role') localLoginReason = 'local'
  redirectToLogin(message || 'Vui lòng đăng nhập lại.', 'error')
}

function clearErrors() {
  fieldErrors.identifier = ''
  fieldErrors.password = ''
  bannerMessage.value = ''
}

function openLoginFromRegister() {
  clearErrors()
  clearUrlHash()
}

async function handleRegisterLoggedIn(message) {
  await fetchCurrentSession()
  if (currentRoute.value === 'activate') return
  if (!currentAccount.value && message) {
    bannerType.value = 'error'
    bannerMessage.value = message
  }
}

async function fetchCurrentSession(sessionChanged = false, staleMarker = null) {
  // Back can change the route before No9's session check finishes.
  const retryOnFailure = currentRoute.value === 'home' || canRetrySession.value || formSessionState.value !== 'ready'
  const checkingActivity = isActivityRoute.value || activitySessionError.value || checkingActivitySession
  invalidatePendingSessionChecks()
  checkingActivitySession = checkingActivity
  const epoch = sessionEpoch
  const controller = new AbortController()
  activeSessionAbortController = controller
  if (canRetrySession.value || !currentAccount.value) {
    formSessionCheck += 1
    formSessionState.value = 'ready'
  }
  checkingSession.value = true
  try {
    const { data } = await api.getSession({ signal: sessionSignal(controller) })
    if (epoch !== sessionEpoch || controller.signal.aborted || loggingOut.value) return
    if (currentRoute.value === 'activate') return
    if (isReport.value) {
      if (data?.role !== 'admin' && (data?.role !== 'user' || !/^[a-f0-9]{32}$/.test(data.session_marker))) {
        throw new Error('Invalid session')
      }
      if (reportPeriod.value?.marker !== data.session_marker) {
        reportPeriod.value = null
        sessionVersion.value += 1
      }
    }
    activitySessionError.value = false
    setLogoutPending(false)
    // If the two endpoints still disagree, wait for an explicit retry instead of remounting in a loop.
    if (staleMarker && data.role === 'user' && (!data.session_marker || data.session_marker === staleMarker)) {
      currentAccount.value = null
      formSessionState.value = 'failed'
      return
    }
    // Back cancelled registration. Keep No9's local login even if Admin arrives before the next Back.
    if (localLoginReason === 'local' && currentRoute.value === 'home' && data.role === 'admin') return
    if (redirectIfLocalLoginRequired(data.role)) return
    if (checkingActivity && data.role === 'user') {
      // This verified session supersedes any No7 or No12 form check cancelled when entering No9.
      formSessionCheck += 1
      formSessionState.value = 'ready'
    }
    if (localLoginReason) clearErrors()
    localLoginReason = null
    currentAccount.value = data
    // A session switch after the page has loaded still goes to the new account's Home.
    if ((sessionChanged || checkingActivity) && !canRoleAccessRoute(data.role, currentRoute.value)) {
      clearUrlHash()
      return
    }
    enforceRouteAccess(currentRoute.value)
  } catch (error) {
    if (epoch !== sessionEpoch || controller.signal.aborted || error?.name === 'AbortError') {
      return
    }
    if (currentRoute.value === 'activate') {
      currentAccount.value = null
      if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
        needsSessionCheckAfterActivate = true
        sessionDirtyOnActivate = true
        forgotSessionKey.value += 1
        form.identifier = ''
        form.password = ''
        confirmSessionExpired()
      }
      return
    }
    currentAccount.value = null
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      activitySessionError.value = false
      if (currentRoute.value !== 'home' && PROTECTED_ROUTES.has(currentRoute.value)) {
        redirectToLogin(error.message, 'error')
      }
      confirmSessionExpired()
    } else if ((checkingActivity || isActivityRoute.value) && !logoutUnconfirmed) {
      activitySessionError.value = true
      bannerMessage.value = ''
    } else if ((retryOnFailure || canRetrySession.value) && !logoutUnconfirmed) {
      formSessionState.value = 'failed'
    } else if (error instanceof ApiError) {
      bannerType.value = 'error'
      bannerMessage.value = error.message
    }
  } finally {
    if (activeSessionAbortController === controller) {
      activeSessionAbortController = null
    }
    if (epoch === sessionEpoch) {
      checkingActivitySession = false
      checkingSession.value = false
    }
  }
}

async function handleLogin() {
  invalidatePendingSessionChecks()
  clearErrors()
  submitting.value = true
  try {
    const { data } = await api.login({
      identifier: form.identifier,
      password: form.password,
    })
    // Leaving #activate may have started a guest session check during login.
    invalidatePendingSessionChecks()
    checkingSession.value = false
    currentAccount.value = data
    localLoginReason = null
    formSessionCheck += 1
    formSessionState.value = 'ready'
    sessionVersion.value += 1
    notifyOtherTabsSessionChanged()
    form.identifier = ''
    form.password = ''
    if (currentRoute.value === 'activate') {
      needsSessionCheckAfterActivate = true
      sessionDirtyOnActivate = true
      return
    }
    bannerType.value = 'success'
    bannerMessage.value = 'Đăng nhập thành công.'
    navigateTo('home')
  } catch (error) {
    if (currentRoute.value === 'activate') {
      return
    }
    if (!(error instanceof ApiError)) {
      bannerType.value = 'error'
      bannerMessage.value = 'Đã xảy ra lỗi không xác định.'
      return
    }
    bannerType.value = 'error'
    bannerMessage.value = error.message
    if (error.status === 422 && error.errors) {
      fieldErrors.identifier = error.errors.identifier || ''
      fieldErrors.password = error.errors.password || ''
    }
  } finally {
    submitting.value = false
  }
}

async function handleLogout() {
  invalidatePendingSessionChecks()
  loggingOut.value = true
  // F5 can interrupt the POST after PHP has already ended the session.
  setLogoutPending(true)
  // Hide No9 immediately. PHP may end the session even if the response is lost.
  if (isActivityRoute.value || isReport.value) {
    initialActivityPending.value = false
    checkingSession.value = true
  }
  clearErrors()
  try {
    await api.logout()
    completeConfirmedLogout('Đã đăng xuất.', 'info')
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      completeConfirmedLogout(error.message || 'Đã đăng xuất.', 'info')
      return
    }
    if (currentRoute.value === 'activate') {
      needsSessionCheckAfterActivate = true
      sessionDirtyOnActivate = true
      return
    }
    bannerType.value = 'error'
    bannerMessage.value = error instanceof ApiError
      ? `${error.message} Vui lòng thử đăng xuất lại.`
      : 'Không thể đăng xuất do lỗi kết nối. Vui lòng thử lại.'
  } finally {
    finishLogout()
  }
}

function onVisibilityOrFocus() {
  if (currentRoute.value === 'activate') return
  if (document.visibilityState !== 'visible') return
  const verifyWorkspace = (isReport.value && currentAccount.value) || (currentRoute.value === 'home' && isUser.value)
  if (verifyWorkspace && !checkingSession.value && !loggingOut.value) {
    return fetchCurrentSession(true)
  }
  // Recheck even when the tab missed the storage event. Hide cached content until verified.
  if (canPreserveSession.value && currentAccount.value && !checkingSession.value && !loggingOut.value) {
    return recheckFormSession()
  }
  return syncActiveSession()
}

function retryWorkspaceSession() {
  // Only an explicit retry should replay a failed list read after verification.
  if (currentRoute.value === 'orders') orderRetryVersion.value += 1
  return recheckFormSession()
}

async function recheckFormSession() {
  const check = ++formSessionCheck
  formSessionState.value = 'checking'
  invalidatePendingSessionChecks()
  const preserveByMarker = canPreserveSession.value && currentAccount.value?.session_marker
  const verified = await syncActiveSession(!preserveByMarker)
  if (check === formSessionCheck) {
    formSessionState.value = verified ? 'ready' : 'failed'
  }
}

let guestSyncInFlight = null
let guestSyncEpoch = -1

async function syncGuestSession() {
  if (currentRoute.value === 'activate') return
  if (currentAccount.value || loggingOut.value || checkingSession.value) return
  if (guestSyncInFlight && guestSyncEpoch === sessionEpoch) return guestSyncInFlight

  const epoch = sessionEpoch
  const controller = new AbortController()
  activeSessionAbortController = controller
  guestSyncEpoch = epoch

  const promise = (async () => {
    try {
      const { data } = await api.getSession({ signal: controller.signal })
      if (
        epoch !== sessionEpoch ||
        controller.signal.aborted ||
        loggingOut.value ||
        currentRoute.value === 'activate' ||
        currentAccount.value ||
        !data
      ) {
        return
      }
      // A delayed Admin notification must not reopen a protected screen, but a new User login is valid.
      if (localLoginReason === 'local' && data.role === 'admin' && currentRoute.value !== 'register') return
      clearErrors()
      localLoginReason = null
      currentAccount.value = data
      sessionVersion.value += 1
      enforceRouteAccess(currentRoute.value)
    } catch (error) {
      if (
        epoch !== sessionEpoch ||
        controller.signal.aborted ||
        loggingOut.value ||
        currentAccount.value ||
        error?.name === 'AbortError'
      ) {
        return
      }
      // Giữ nguyên màn khách / bản nháp #register khi 401 hoặc lỗi mạng tạm
      if (localLoginReason && error instanceof ApiError && error.kind === 'http' && error.status === 401) {
        confirmSessionExpired()
      }
    } finally {
      if (activeSessionAbortController === controller) {
        activeSessionAbortController = null
      }
      if (guestSyncInFlight === promise) {
        guestSyncInFlight = null
        guestSyncEpoch = -1
      }
    }
  })()

  guestSyncInFlight = promise
  return promise
}

async function onStorageSync(event) {
  if (event.key !== TAB_SYNC_STORAGE_KEY || !event.newValue) return
  setLogoutPending(false)
  if (currentRoute.value === 'activate') {
    needsSessionCheckAfterActivate = true
    sessionDirtyOnActivate = true
    forgotSessionKey.value += 1
    form.identifier = ''
    form.password = ''
    return
  }
  if (!loggingOut.value && (currentRoute.value === 'profile' || (currentRoute.value === 'home' && isUser.value))) {
    return fetchCurrentSession(true)
  }
  if (!loggingOut.value && (isListRoute.value ||
    (!currentAccount.value && formSessionState.value === 'failed'))) {
    await fetchCurrentSession(true)
    return
  }
  if (isOrderFormRoute.value && (checkingSession.value || !currentAccount.value) && !loggingOut.value) {
    await fetchCurrentSession(true)
    return
  }
  if (isEditRoute.value && (checkingSession.value || !currentAccount.value) && !loggingOut.value) {
    await fetchCurrentSession()
    return
  }
  // Back can leave #register while its session check after No9 is still pending.
  const checkingRegistration = localLoginReason && checkingSession.value
  if (isActivityRoute.value || checkingActivitySession || activitySessionError.value || checkingRegistration) {
    // Unmount the old history/form immediately, even during an earlier session check.
    bannerMessage.value = ''
    if (loggingOut.value) {
      checkingSession.value = true
      return
    }
    await fetchCurrentSession(true)
    return
  }
  if (!currentAccount.value) {
    forgotSessionKey.value += 1
    form.identifier = ''
    form.password = ''
    if (currentRoute.value !== 'register' && !localLoginReason) {
      clearErrors()
    }
  }
  // A tab change supersedes the pending session read, including on exit from #activate.
  if (checkingSession.value && !loggingOut.value) {
    await fetchCurrentSession(true)
    return
  }
  if (!currentAccount.value) {
    await syncGuestSession()
    return
  }
  if ((isCustomerFormRoute.value || isOrderFormRoute.value) && !checkingSession.value) {
    await recheckFormSession()
    return
  }
  await syncActiveSession(true)
}

onMounted(() => {
  window.addEventListener('hashchange', updateRoute)
  window.addEventListener('focus', onVisibilityOrFocus)
  window.addEventListener('storage', onStorageSync)
  document.addEventListener('visibilitychange', onVisibilityOrFocus)
  if (currentRoute.value === 'activate') {
    needsSessionCheckAfterActivate = true
    checkingSession.value = false
    return
  }
  fetchCurrentSession(logoutUnconfirmed)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', updateRoute)
  window.removeEventListener('focus', onVisibilityOrFocus)
  window.removeEventListener('storage', onStorageSync)
  document.removeEventListener('visibilitychange', onVisibilityOrFocus)
})
</script>

<template>
  <ActivateAccount
    v-if="currentRoute === 'activate'"
    :key="`activate-${activationToken ?? 'missing'}`"
    :token="activationToken"
    @go-login="backToLogin"
    @go-register="openRegisterFromActivate"
  />
  <div v-else-if="checkingSession || activitySessionError || (!currentAccount && formSessionState === 'failed')" class="session-shell">
    <section>
      <div v-if="checkingSession" class="session-box">Đang kiểm tra phiên đăng nhập...</div>
      <template v-else>
        <p class="banner banner--error" role="alert">Chưa thể kiểm tra phiên đăng nhập.</p>
        <button type="button" class="btn-primary" @click="fetchCurrentSession(!isEditRoute && !isOrderFormRoute)">Thử lại</button>
      </template>
    </section>
  </div>

  <div v-else-if="currentAccount" class="app-workspace">
    <AppHeader
      v-if="!verifyingWorkspace"
      :account="currentAccount"
      :active-route="currentRoute"
      :logging-out="loggingOut"
      @logout="handleLogout"
    />

    <div v-if="customerMissing && currentRoute === 'customers' && !bannerText" class="workspace-banner">
      <p class="banner banner--error" role="alert">Không tìm thấy khách hàng.</p>
    </div>
    <div v-else-if="bannerText && !verifyingWorkspace" class="workspace-banner">
      <p :class="['banner', `banner--${bannerType}`]" role="alert">
        {{ bannerText }}
      </p>
    </div>

    <CustomerList
      v-if="isUser && currentRoute === 'customers' && !loggingOut"
      :key="`customers-${sessionVersion}-${listPreset}`"
      :needs-care="listPreset === 'care'"
      @access-denied="handleAccessDenied"
    />
    <main v-else-if="isUser && currentRoute === 'customers'" class="workspace-main">
      <p role="status">Đang đăng xuất…</p>
    </main>

    <CustomerDetail
      v-else-if="isUser && currentRoute === 'customer' && !loggingOut"
      :key="`${sessionVersion}-customer-${recordId}`"
      :customer-id="recordId"
      @vue:before-mount="initialActivityPending = true"
      @ready="initialActivityPending = false"
      @not-found="customerNotFound"
      @access-denied="handleAccessDenied"
    />
    <main v-else-if="isUser && currentRoute === 'activity-new'" class="workspace-main">
      <CustomerActivities
        :key="`${sessionVersion}-${currentRoute}-${recordId}`"
        :customer_id="recordId"
        creating
        @vue:before-mount="initialActivityPending = true"
        @ready="initialActivityPending = false"
        @not-found="customerNotFound"
        @access-denied="handleAccessDenied"
      />
    </main>
    <main v-else-if="isUser && currentRoute === 'customer' && loggingOut" class="workspace-main">
      <p role="status">Đang đăng xuất…</p>
    </main>
    <div v-else-if="isUser && (isCustomerFormRoute || isOrderRoute)">
      <main v-if="formSessionState === 'checking' || loggingOut" class="workspace-main">
        <p role="status">Đang kiểm tra phiên đăng nhập...</p>
      </main>
      <main v-else-if="formSessionState === 'failed'" class="workspace-main">
        <p v-if="currentRoute === 'orders'" role="alert">Chưa thể kiểm tra phiên đăng nhập.</p>
        <p v-else role="alert">Chưa xác nhận được phiên đăng nhập để mở biểu mẫu.</p>
        <button type="button" class="btn-secondary" @click="retryWorkspaceSession">Thử lại</button>
      </main>
      <!-- Keep orders and drafts off the page until verified. A new identity or route destroys the cache. -->
      <KeepAlive v-if="isOrderRoute && !loggingOut"
        :key="JSON.stringify([sessionVersion, currentRoute, orderCustomerId, orderId, listPreset])">
        <OrderList v-if="currentRoute === 'orders' && formSessionState === 'ready'"
          :debt-only="listPreset === 'debt'"
          :session-marker="currentAccount.session_marker"
          :retry-version="orderRetryVersion"
          @session-changed="handleListSessionChange"
          @session-confirmed="listResyncPending = false"
          @invalid-session="showListSessionRetry"
          @session-unavailable="pauseListSession"
          @recheck-session="recheckFormSession"
          @access-denied="handleAccessDenied" />
        <OrderCreate v-else-if="formSessionState === 'ready'"
          :order-id="orderId" :customer-id="orderCustomerId" @access-denied="handleAccessDenied" />
      </KeepAlive>
      <CustomerForm
        v-else-if="!loggingOut && formSessionState === 'ready' && (!isEditRoute || recordId !== null)"
        :key="`${sessionVersion}-${currentRoute}-${recordId}`"
        :customer-id="isEditRoute ? recordId : null"
        @access-denied="handleAccessDenied"
        @not-found="customerNotFound"
      />
    </div>

    <Report
      v-else-if="isUser && isReport && !loggingOut"
      :key="`report-${sessionVersion}`"
      :period="reportPeriod"
      :session-marker="currentAccount.session_marker"
      @session-changed="handleListSessionChange"
      @session-confirmed="listResyncPending = false"
      @session-unavailable="showListSessionRetry"
      @period="reportPeriod = { ...$event, marker: currentAccount.session_marker }"
      @access-denied="handleAccessDenied"
    />
    <template v-else-if="isProfile && !loggingOut">
      <main v-if="verifyingWorkspace" class="workspace-main">
        <p v-if="formSessionState === 'checking'" role="status">Đang kiểm tra phiên đăng nhập...</p>
        <template v-else>
          <p role="alert">Không thể kiểm tra phiên đăng nhập.</p>
          <button type="button" class="btn-primary" @click="recheckFormSession">Thử lại</button>
        </template>
      </main>
      <KeepAlive :key="`profile-${sessionVersion}-${currentAccount.session_marker}`">
        <Profile
          v-if="!verifyingWorkspace"
          :session-marker="currentAccount.session_marker"
          :account="currentAccount"
          :session-check="profileCheck"
          @profile-updated="updateProfileAccount"
          @session-changed="fetchCurrentSession(true, currentAccount.session_marker)"
          @access-denied="handleAccessDenied"
        />
      </KeepAlive>
    </template>
    <main v-else-if="!canViewCurrentRoute" class="workspace-main">
      <section class="panel panel-body">
        <p class="banner banner--error">
          {{ loggingOut
            ? 'Bạn không có quyền truy cập trang này. Đang chuyển về màn hình đăng nhập...'
            : 'Bạn không có quyền truy cập trang này. Không thể đăng xuất tự động do lỗi kết nối, vui lòng kiểm tra mạng và bấm nút bên dưới để thử lại.' }}
        </p>
        <button type="button" class="btn-primary" :disabled="loggingOut" @click="handleLogout">
          {{ loggingOut ? 'Đang xử lý...' : 'Thử đăng xuất lại' }}
        </button>
      </section>
    </main>

    <template v-else-if="isAdmin && currentRoute === 'users' && !loggingOut">
      <main v-if="verifyingWorkspace" class="workspace-main">
        <p v-if="formSessionState === 'checking'" role="status">Đang kiểm tra phiên đăng nhập...</p>
        <template v-else>
          <p role="alert">Chưa thể kiểm tra phiên đăng nhập.</p>
          <button type="button" class="btn-primary" @click="recheckFormSession">Thử lại</button>
        </template>
      </main>
      <KeepAlive :key="JSON.stringify([sessionVersion, currentAccount.login_id, currentAccount.session_marker])">
        <UserManagement v-if="!verifyingWorkspace" @access-denied="handleAccessDenied" />
      </KeepAlive>
    </template>
    <main v-else-if="isAdmin && currentRoute === 'users'" class="workspace-main">
      <p role="status">Đang đăng xuất…</p>
    </main>

    <main v-else-if="isAdmin" class="workspace-main">
      <header class="page-header"><h1>Trang chủ Quản trị viên</h1></header>
      <div class="menu-grid">
        <a class="panel menu-card" href="#users">
          <span class="menu-icon" aria-hidden="true"><span class="icon i-users-round"></span></span>
          <h2>Quản lý user</h2>
          <p>Tài khoản nhân viên</p>
          <span class="icon i-chevron-right" aria-hidden="true"></span>
        </a>
      </div>
    </main>

    <main v-else class="workspace-main">
      <header class="page-header"><h1>Trang chủ Nhân viên</h1></header>
      <div class="menu-grid">
        <a class="panel menu-card" href="#customers">
          <span class="menu-icon" aria-hidden="true"><span class="icon i-users-round"></span></span>
          <h2>Khách hàng</h2>
          <p>Tra cứu khách hàng và lịch sử chăm sóc.</p>
          <span class="icon i-chevron-right" aria-hidden="true"></span>
        </a>
        <a class="panel menu-card" href="#orders">
          <span class="menu-icon" aria-hidden="true"><span class="icon i-shopping-bag"></span></span>
          <h2>Đơn hàng</h2>
          <p>Tìm đơn theo khách hàng hoặc sản phẩm.</p>
          <span class="icon i-chevron-right" aria-hidden="true"></span>
        </a>
        <a class="panel menu-card" href="#reports">
          <span class="menu-icon" aria-hidden="true"><span class="icon i-file-text"></span></span>
          <h2>Báo cáo</h2>
          <p>Xem doanh thu, chuyển đổi và công nợ.</p>
          <span class="icon i-chevron-right" aria-hidden="true"></span>
        </a>
      </div>

      <Reminders
        v-if="isUser && currentRoute === 'home' && !loggingOut"
        :key="sessionVersion"
        :session-marker="currentAccount.session_marker"
        @session-changed="fetchCurrentSession(true, currentAccount.session_marker)"
        @access-denied="handleAccessDenied"
      />
    </main>
  </div>

  <ForgotPasswordForm
    v-else-if="currentRoute === 'forgot-password'"
    :key="`forgot-${forgotSessionKey}`"
    @back-to-login="backToLogin"
  />

  <RegisterForm
    v-else-if="currentRoute === 'register'"
    @go-login="openLoginFromRegister"
    @session-active="handleRegisterLoggedIn"
  />

  <main v-else class="auth-shell">
    <section class="auth-card">
      <div class="brand" aria-label="CRM Nhóm 19">CRM<span>19</span></div>
      <header class="auth-header">
        <h1>Đăng nhập</h1>
        <p class="subtitle">Hệ thống quản lý khách hàng · Nhóm 19</p>
      </header>

      <p v-if="bannerText" :class="['banner', `banner--${bannerType}`]" role="alert">
        {{ bannerText }}
      </p>

      <form class="login-form" novalidate @submit.prevent="handleLogin">
        <div class="field">
          <label for="identifier">Email hoặc Login ID</label>
          <div class="field-icon">
            <span class="icon i-mail" aria-hidden="true"></span>
            <input
              id="identifier"
              name="identifier"
              v-model="form.identifier"
              type="text"
              autocomplete="username"
              placeholder="Nhập email hoặc ID"
              :aria-invalid="!!fieldErrors.identifier"
              :aria-describedby="fieldErrors.identifier ? 'identifier-error' : undefined"
            />
          </div>
          <p v-if="fieldErrors.identifier" id="identifier-error" class="field-error">{{ fieldErrors.identifier }}</p>
        </div>

        <div class="field">
          <label for="password">Mật khẩu</label>
          <div class="field-icon">
            <span class="icon i-lock-keyhole" aria-hidden="true"></span>
            <input
              id="password"
              name="password"
              v-model="form.password"
              type="password"
              autocomplete="current-password"
              placeholder="Nhập mật khẩu"
              :aria-invalid="!!fieldErrors.password"
              :aria-describedby="fieldErrors.password ? 'password-error' : undefined"
            />
          </div>
          <p v-if="fieldErrors.password" id="password-error" class="field-error">{{ fieldErrors.password }}</p>
        </div>

        <button type="submit" class="btn-primary" :disabled="submitting">
          {{ submitting ? 'Đang đăng nhập...' : 'Đăng nhập' }}
          <span class="icon i-arrow-right" aria-hidden="true"></span>
        </button>
      </form>

      <div class="auth-links">
        <a href="#forgot-password" class="auth-link" @click.prevent="openForgotPassword">
          Quên mật khẩu?
        </a>
      </div>

      <p class="auth-footer">
        Chưa có tài khoản?
        <a href="#register">Đăng ký tài khoản mới</a>
      </p>
    </section>
  </main>
</template>

<style scoped>
.menu-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 390px), 1fr)); gap: 18px; }
.menu-card {
  display: grid;
  align-items: center;
  grid-template-columns: 1fr auto;
  gap: 6px 12px;
  padding: clamp(18px, 2.3vw, 30px);
  color: var(--ink);
}
.menu-card:hover { transform: translateY(-2px); border-color: #b2cffd; box-shadow: 0 6px 16px #1c54a30d; color: var(--primary); }
.menu-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  border-radius: 13px;
  color: var(--primary);
  background: var(--accent);
  --icon-size: 24px;
}
.menu-card h2, .menu-card p { grid-column: 1 / -1; }
.menu-card h2 { font-size: 1.32rem; }
.menu-card p { color: var(--muted); font-size: .92rem; font-weight: 500; }
.menu-card .i-chevron-right { grid-column: 2; grid-row: 1; color: #8090aa; margin-bottom: 16px; }
.menu-card:hover .i-chevron-right { color: var(--primary); }
.workspace-main > .banner { margin-top: 18px; }
.auth-links {
  margin-top: 14px;
  text-align: center;
}
.auth-link {
  color: var(--primary);
  font-size: 0.9rem;
  font-weight: 500;
  text-decoration: none;
}
.auth-link:hover {
  text-decoration: underline;
}
</style>
