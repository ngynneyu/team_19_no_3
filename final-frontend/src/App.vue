<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import AppHeader from './components/AppHeader.vue'
import CustomerList from './components/CustomerList.vue'
import CustomerActivities from './components/CustomerActivities.vue'
import CustomerCreate from './components/CustomerCreate.vue'
import OrderList from './components/OrderList.vue'
import RegisterForm from './components/RegisterForm.vue'
import { ApiError, api } from './services/api.js'
import {
  PROTECTED_ROUTES,
  activityCustomerId,
  parseHashRoute,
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
const initialRoute = parseHashRoute(window.location.hash)
const currentRoute = ref(initialRoute.route)
const isActivityRoute = computed(() => ['customer', 'activity-new'].includes(currentRoute.value))
const initialActivityPending = ref(isActivityRoute.value)
const customerId = ref(activityCustomerId(initialRoute))
const sessionVersion = ref(0)
const customerSessionState = ref('ready')
let customerSessionCheck = 0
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
let sessionEpoch = 0
let activeSessionAbortController = null
let checkingActivitySession = false
let activityLoginReason = null

function confirmSessionExpired() {
  // Keep the No9 registration check, but a login after a verified 401 is a new session.
  if (activityLoginReason) activityLoginReason = 'expired'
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
}

// Back can leave No9 or its registration check before the role is known.
// Show login locally without ending the other tab's session.
function redirectIfActivityStarting(role) {
  const starting = isActivityRoute.value && (!currentAccount.value || initialActivityPending.value)
  const leftDuringCheck = !isActivityRoute.value && checkingSession.value &&
    (checkingActivitySession || activityLoginReason)
  if (!starting && !leftDuringCheck) return false
  if (canRoleAccessRoute(role, currentRoute.value)) return false
  redirectToLogin(wrongRoleMessageFor(currentRoute.value))
  return true
}

async function syncActiveSession(forceAccountReset = false) {
  if ((!currentAccount.value && !logoutUnconfirmed) || loggingOut.value || checkingSession.value) return
  if (syncInFlight) return syncInFlight

  const epoch = sessionEpoch
  const controller = new AbortController()
  activeSessionAbortController = controller

  syncInFlight = (async () => {
    try {
      const { data } = await api.getSession({ signal: controller.signal })
      if (
        epoch !== sessionEpoch ||
        controller.signal.aborted ||
        loggingOut.value ||
        !data
      ) {
        return false
      }

      setLogoutPending(false)
      // A late check after No9 has shown login must not reopen the old workspace.
      if (!currentAccount.value || redirectIfActivityStarting(data.role)) return
      const prev = currentAccount.value
      const accountChanged =
        forceAccountReset ||
        !prev ||
        prev.role !== data.role ||
        prev.name !== data.name ||
        prev.avatar_url !== data.avatar_url ||
        prev.last_login !== data.last_login

      currentAccount.value = data

      if (accountChanged) {
        sessionVersion.value += 1
        bannerType.value = 'info'
        bannerMessage.value = `Phiên làm việc đã được đồng bộ sang tài khoản ${data.name || data.login_id}.`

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
      }
    }
  })()

  return syncInFlight
}

async function navigateTo(route) {
  await syncActiveSession()
  if (!currentAccount.value || loggingOut.value) return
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
    activityLoginReason = loggingOut.value || logoutUnconfirmed ? null : 'local'
  }
  invalidatePendingSessionChecks()
  customerSessionCheck += 1
  customerSessionState.value = 'ready'
  checkingSession.value = false
  currentAccount.value = null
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

  // A lost response can leave No9 open in another tab. Only announce a confirmed expiry.
  if (checkingSession.value) {
    fetchCurrentSession(true)
  } else {
    syncActiveSession()
  }
}

async function handleWrongRoleNavigation(route) {
  const message = wrongRoleMessageFor(route)
  loggingOut.value = true
  setLogoutPending(true)
  try {
    await api.logout()
    notifyOtherTabsSessionChanged()
    redirectToLogin(message, 'error')
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      notifyOtherTabsSessionChanged()
      redirectToLogin(message, 'error')
      return
    }
    bannerType.value = 'error'
    bannerMessage.value = `${message} Không thể kết nối máy chủ để đăng xuất phiên hiện tại, vui lòng kiểm tra mạng và thử lại.`
  } finally {
    finishLogout()
  }
}

function enforceRouteAccess(route) {
  if (!currentAccount.value) {
    if (route !== 'home' && PROTECTED_ROUTES.has(route)) {
      redirectToLogin('Vui lòng đăng nhập để tiếp tục.', 'error')
    }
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
    handleWrongRoleNavigation(route)
  }
}

async function updateRoute() {
  const parsed = parseHashRoute(window.location.hash)
  const id = activityCustomerId(parsed)
  const changed = parsed.route !== currentRoute.value || id !== customerId.value
  const waitingForHistory = isActivityRoute.value && initialActivityPending.value && !checkingSession.value
  currentRoute.value = parsed.route
  customerId.value = id
  customerMissing.value = false
  if (changed) initialActivityPending.value = isActivityRoute.value
  // Back from the retry screen still needs a verified session at its destination.
  if (activitySessionError.value) return fetchCurrentSession(true)
  if (activityLoginReason && parsed.route === 'register' && !currentAccount.value) {
    return fetchCurrentSession()
  }
  // Also verify the destination before mounting it if Back interrupted the first No9 read.
  if (changed && (isActivityRoute.value || waitingForHistory) && currentAccount.value && !loggingOut.value) {
    checkingActivitySession = true
    return fetchCurrentSession(true)
  }
  if (!checkingSession.value) {
    await syncActiveSession()
    if (!checkingSession.value) enforceRouteAccess(currentRoute.value)
  }
}

function customerNotFound() {
  initialActivityPending.value = false
  currentRoute.value = 'customers'
  window.history.replaceState(null, '', '#customers')
  customerMissing.value = true
  bannerMessage.value = ''
}

function handleAccessDenied(message) {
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
  if (!currentAccount.value && message) {
    bannerType.value = 'error'
    bannerMessage.value = message
  }
}

async function fetchCurrentSession(sessionChanged = false) {
  // Back can change the route before No9's session check finishes.
  const checkingActivity = isActivityRoute.value || activitySessionError.value || checkingActivitySession
  invalidatePendingSessionChecks()
  checkingActivitySession = checkingActivity
  const epoch = sessionEpoch
  const controller = new AbortController()
  activeSessionAbortController = controller
  checkingSession.value = true
  try {
    const { data } = await api.getSession({ signal: controller.signal })
    if (epoch !== sessionEpoch || controller.signal.aborted || loggingOut.value) return
    activitySessionError.value = false
    setLogoutPending(false)
    // Back cancelled registration. Keep No9's local login even if Admin arrives before the next Back.
    if (activityLoginReason === 'local' && currentRoute.value === 'home' && data.role === 'admin') return
    if (redirectIfActivityStarting(data.role)) return
    if (checkingActivity && data.role === 'user') {
      // This verified session supersedes any No7 check cancelled when entering No9.
      customerSessionCheck += 1
      customerSessionState.value = 'ready'
    }
    if (activityLoginReason) clearErrors()
    activityLoginReason = null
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
    currentAccount.value = data
    activityLoginReason = null
    customerSessionCheck += 1
    customerSessionState.value = 'ready'
    sessionVersion.value += 1
    notifyOtherTabsSessionChanged()
    form.password = ''
    bannerType.value = 'success'
    bannerMessage.value = 'Đăng nhập thành công.'
    navigateTo('home')
  } catch (error) {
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
  if (isActivityRoute.value) {
    initialActivityPending.value = false
    checkingSession.value = true
  }
  clearErrors()
  try {
    await api.logout()
    notifyOtherTabsSessionChanged()
    redirectToLogin('Đã đăng xuất.', 'info')
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      notifyOtherTabsSessionChanged()
      redirectToLogin(error.message || 'Đã đăng xuất.', 'info')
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
  if (document.visibilityState === 'visible') {
    syncActiveSession()
  }
}

async function recheckCustomerSession() {
  const check = ++customerSessionCheck
  customerSessionState.value = 'checking'
  invalidatePendingSessionChecks()
  const verified = await syncActiveSession(true)
  if (check === customerSessionCheck) {
    customerSessionState.value = verified ? 'ready' : 'failed'
  }
}

let guestSyncInFlight = null
let guestSyncEpoch = -1

async function syncGuestSession() {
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
        currentAccount.value ||
        !data
      ) {
        return
      }
      // A delayed Admin notification must not reopen No9, but a new User login is valid.
      if (activityLoginReason === 'local' && data.role === 'admin' && currentRoute.value !== 'register') return
      clearErrors()
      activityLoginReason = null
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
      if (activityLoginReason && error instanceof ApiError && error.kind === 'http' && error.status === 401) {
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
  // Back can leave #register while its session check after No9 is still pending.
  const checkingRegistration = activityLoginReason && checkingSession.value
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
    await syncGuestSession()
    return
  }
  if (currentRoute.value === 'customers/new' && !checkingSession.value) {
    await recheckCustomerSession()
    return
  }
  await syncActiveSession(true)
}

onMounted(() => {
  window.addEventListener('hashchange', updateRoute)
  window.addEventListener('focus', onVisibilityOrFocus)
  window.addEventListener('storage', onStorageSync)
  document.addEventListener('visibilitychange', onVisibilityOrFocus)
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
  <div v-if="checkingSession || activitySessionError" class="auth-shell">
    <section class="auth-card">
      <div v-if="checkingSession" class="session-box">Đang kiểm tra phiên đăng nhập...</div>
      <template v-else>
        <p class="banner banner--error" role="alert">Chưa thể kiểm tra phiên đăng nhập.</p>
        <button type="button" class="btn-primary" @click="fetchCurrentSession(true)">Thử lại</button>
      </template>
    </section>
  </div>

  <div v-else-if="currentAccount" class="app-workspace">
    <AppHeader
      :account="currentAccount"
      :active-route="currentRoute"
      :logging-out="loggingOut"
      @logout="handleLogout"
    />

    <div v-if="customerMissing && currentRoute === 'customers' && !bannerMessage" class="workspace-banner">
      <p class="banner banner--error" role="alert">Không tìm thấy khách hàng.</p>
    </div>
    <div v-else-if="bannerMessage" class="workspace-banner">
      <p :class="['banner', `banner--${bannerType}`]" role="alert">
        {{ bannerMessage }}
      </p>
    </div>

    <CustomerList
      v-if="isUser && currentRoute === 'customers'"
      :key="`customers-${sessionVersion}`"
      @access-denied="handleAccessDenied"
    />

    <main v-else-if="isUser && isActivityRoute" class="workspace-main">
      <CustomerActivities
        :key="`${sessionVersion}-${currentRoute}-${customerId}`"
        :customer_id="customerId"
        :creating="currentRoute === 'activity-new'"
        @vue:before-mount="initialActivityPending = true"
        @ready="initialActivityPending = false"
        @not-found="customerNotFound"
        @access-denied="handleAccessDenied"
      />
    </main>
    <div v-else-if="isUser && currentRoute === 'customers/new'">
      <main v-if="customerSessionState === 'checking' || loggingOut" class="workspace-main">
        <p role="status">Đang kiểm tra phiên đăng nhập...</p>
      </main>
      <main v-else-if="customerSessionState === 'failed'" class="workspace-main">
        <p role="alert">Chưa xác nhận được phiên đăng nhập để mở biểu mẫu.</p>
        <button type="button" class="btn-secondary" @click="recheckCustomerSession">Thử lại</button>
      </main>
      <CustomerCreate v-else :key="sessionVersion" @access-denied="handleAccessDenied" />
    </div>

    <div v-else-if="isUser && currentRoute === 'orders'">
      <div class="subpage-back">
        <a href="#home" class="btn-link">← Về trang chủ</a>
      </div>
      <OrderList :key="`orders-${sessionVersion}`" @access-denied="handleAccessDenied" />
    </div>

    <main v-else-if="!canViewCurrentRoute" class="workspace-main">
      <section class="panel-card">
        <p class="muted-text">
          {{ loggingOut
            ? 'Bạn không có quyền truy cập trang này. Đang chuyển về màn hình đăng nhập...'
            : 'Bạn không có quyền truy cập trang này. Không thể đăng xuất tự động do lỗi kết nối, vui lòng kiểm tra mạng và bấm nút bên dưới để thử lại.' }}
        </p>
        <button type="button" class="btn-primary" :disabled="loggingOut" @click="handleLogout">
          {{ loggingOut ? 'Đang xử lý...' : 'Thử đăng xuất lại' }}
        </button>
      </section>
    </main>

    <main v-else-if="isAdmin" class="workspace-main">
      <section class="panel-card">
        <header class="panel-header">
          <h1>Trang chủ Quản trị viên (Admin)</h1>
        </header>

        <div class="menu-grid">
          <a href="#users" class="menu-card">
            <h2>Quản lý user</h2>
            <p>Tìm kiếm, kích hoạt, khóa/mở khóa và đặt lại mật khẩu tài khoản nhân viên (No2).</p>
          </a>
        </div>

        <div v-if="currentRoute === 'users'" class="placeholder-box">
          <strong>[Admin] Quản lý user (No2):</strong> Khung điều hướng T2 đã sẵn sàng, chức năng chi tiết triển khai ở T4.
        </div>
      </section>
    </main>

    <main v-else class="workspace-main">
      <section class="panel-card">
        <header class="panel-header">
          <h1>Trang chủ Nhân viên (User)</h1>
        </header>

        <div class="menu-grid">
          <a href="#customers" class="menu-card">
            <h2>Khách hàng</h2>
            <p>Tra cứu và quản lý danh sách khách hàng thuộc phạm vi tài khoản (No6).</p>
          </a>
          <a href="#orders" class="menu-card">
            <h2>Đơn hàng</h2>
            <p>Danh sách và tìm kiếm đơn hàng theo khách hàng, sản phẩm (No11).</p>
          </a>
          <a href="#reports" class="menu-card">
            <h2>Báo cáo</h2>
            <p>Thống kê doanh thu, khách hàng và công nợ theo kỳ (No14 · T5).</p>
          </a>
          <a href="#profile" class="menu-card">
            <h2>Tài khoản (My Profile)</h2>
            <p>Cập nhật thông tin cá nhân, ảnh đại diện và đổi mật khẩu (No5 · T5).</p>
          </a>
        </div>

        <section class="reminder-section" aria-label="Nhắc việc">
          <h2>Nhắc việc hôm nay</h2>
          <p class="muted-text">
            Khung nhắc việc trên Home User đã sẵn sàng ghép dữ liệu khách cần chăm sóc và đơn hàng còn nợ ở T5.
          </p>
        </section>

        <div v-if="currentRoute === 'reports'" class="placeholder-box">
          <strong>Báo cáo (No14):</strong> Khung điều hướng T2 đã sẵn sàng, triển khai chi tiết ở T5.
        </div>
        <div v-if="currentRoute === 'profile'" class="placeholder-box">
          <strong>Hồ sơ cá nhân (My Profile · No5):</strong> Khung điều hướng T2 đã sẵn sàng, triển khai chi tiết ở T5.
        </div>
      </section>
    </main>
  </div>

  <RegisterForm
    v-else-if="currentRoute === 'register'"
    @go-login="openLoginFromRegister"
    @session-active="handleRegisterLoggedIn"
  />

  <main v-else class="auth-shell">
    <section class="auth-card">
      <header class="auth-header">
        <h1>Nhóm 19 — Quản lý khách hàng (CRM)</h1>
        <p class="subtitle">Hệ thống đăng nhập chung cho User và Admin</p>
      </header>

      <p v-if="bannerMessage" :class="['banner', `banner--${bannerType}`]" role="alert">
        {{ bannerMessage }}
      </p>

      <form class="login-form" novalidate @submit.prevent="handleLogin">
        <div class="field">
          <label for="identifier">Email hoặc Login ID</label>
          <input
            id="identifier"
            v-model="form.identifier"
            type="text"
            autocomplete="username"
            placeholder="Nhập email user hoặc login ID admin"
          />
          <p v-if="fieldErrors.identifier" class="field-error">{{ fieldErrors.identifier }}</p>
        </div>

        <div class="field">
          <label for="password">Mật khẩu</label>
          <input
            id="password"
            v-model="form.password"
            type="password"
            autocomplete="current-password"
            placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
          />
          <p v-if="fieldErrors.password" class="field-error">{{ fieldErrors.password }}</p>
        </div>

        <button type="submit" class="btn-primary" :disabled="submitting">
          {{ submitting ? 'Đang đăng nhập...' : 'Đăng nhập' }}
        </button>
      </form>

      <p class="auth-footer">
        Chưa có tài khoản?
        <a href="#register" class="btn-link">Đăng ký tài khoản mới</a>
      </p>
    </section>
  </main>
</template>

<style scoped>
.app-workspace {
  min-height: 100vh;
  background: #f5f7fb;
  font-family: system-ui, -apple-system, sans-serif;
  color: #1f2937;
}
.workspace-banner,
.subpage-back {
  max-width: 1240px;
  margin: 16px auto 0;
  padding: 0 16px;
}
.workspace-main {
  max-width: 1120px;
  margin: 0 auto;
  padding: 24px 20px;
}
.panel-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 24px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
}
.panel-header h1 {
  margin: 0 0 12px;
  font-size: 1.35rem;
}
.menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
  margin-top: 16px;
}
.menu-card {
  display: block;
  padding: 16px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #f9fafb;
  text-decoration: none;
  color: #111827;
}
.menu-card:hover {
  border-color: #93c5fd;
  background: #eff6ff;
}
.menu-card h2 {
  margin: 0 0 6px;
  font-size: 1.05rem;
  color: #1d4ed8;
}
.menu-card p {
  margin: 0;
  font-size: 0.88rem;
  color: #4b5563;
}
.reminder-section {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid #e5e7eb;
}
.reminder-section h2 {
  margin: 0 0 6px;
  font-size: 1.05rem;
}
.placeholder-box {
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
  font-size: 0.9rem;
}
.btn-link {
  display: inline-block;
  color: #2563eb;
  text-decoration: none;
  font-weight: 500;
}
.muted-text {
  color: #6b7280;
  font-size: 0.92rem;
}
.auth-shell {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: #f5f7fb;
  font-family: system-ui, -apple-system, sans-serif;
  color: #1f2937;
}
.auth-card {
  width: 100%;
  max-width: 420px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 24px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
}
.auth-header h1 {
  margin: 0 0 4px;
  font-size: 1.25rem;
}
.subtitle {
  margin: 0 0 16px;
  color: #6b7280;
  font-size: 0.9rem;
}
.banner {
  padding: 10px 12px;
  border-radius: 6px;
  margin-bottom: 16px;
  font-size: 0.9rem;
}
.banner--error {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
}
.banner--success {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
}
.banner--info {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}
.field {
  margin-bottom: 14px;
}
.field label {
  display: block;
  font-weight: 600;
  margin-bottom: 6px;
  font-size: 0.9rem;
}
.field input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 11px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.95rem;
}
.field-error {
  margin: 4px 0 0;
  color: #dc2626;
  font-size: 0.85rem;
}
.btn-primary {
  width: 100%;
  padding: 10px 14px;
  border: none;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  background: #2563eb;
  color: #ffffff;
}
.btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.auth-footer {
  margin: 14px 0 0;
  text-align: center;
  font-size: 0.9rem;
  color: #4b5563;
}
</style>
