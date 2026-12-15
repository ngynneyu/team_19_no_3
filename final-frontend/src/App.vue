<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import CustomerList from './components/CustomerList.vue'
import { ApiError, api } from './services/api.js'

const form = reactive({
  identifier: '',
  password: '',
})

const fieldErrors = reactive({
  identifier: '',
  password: '',
})

const bannerMessage = ref('')
const bannerType = ref('info')
const submitting = ref(false)
const checkingSession = ref(true)
const currentAccount = ref(null)
const customerRoute = ref(window.location.hash === '#customers')
const customerRoleDenied = computed(() => customerRoute.value && currentAccount.value?.role === 'admin')

function updateRoute() {
  customerRoute.value = window.location.hash === '#customers'
}

function handleCustomerAccessDenied(message) {
  currentAccount.value = null
  bannerType.value = 'error'
  bannerMessage.value = message
}

function clearErrors() {
  fieldErrors.identifier = ''
  fieldErrors.password = ''
  bannerMessage.value = ''
}

async function fetchCurrentSession() {
  checkingSession.value = true
  try {
    const { data } = await api.getSession()
    currentAccount.value = data
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      if (customerRoute.value) {
        handleCustomerAccessDenied(error.message)
      } else {
        currentAccount.value = null
      }
    } else if (error instanceof ApiError) {
      bannerType.value = 'error'
      bannerMessage.value = error.message
    }
  } finally {
    checkingSession.value = false
  }
}

async function handleLogin() {
  clearErrors()
  submitting.value = true
  try {
    const { data } = await api.login({
      identifier: form.identifier,
      password: form.password,
    })
    currentAccount.value = data
    form.password = ''
    bannerType.value = 'success'
    bannerMessage.value = 'Đăng nhập thành công.'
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

onMounted(() => {
  window.addEventListener('hashchange', updateRoute)
  fetchCurrentSession()
})

onBeforeUnmount(() => window.removeEventListener('hashchange', updateRoute))
</script>

<template>
  <CustomerList
    v-if="customerRoute && !checkingSession && currentAccount?.role === 'user'"
    @access-denied="handleCustomerAccessDenied"
  />

  <main v-else class="auth-shell">
    <section class="auth-card">
      <header class="auth-header">
        <h1>Nhóm 19 — Quản lý khách hàng (CRM)</h1>
        <p class="subtitle">Hệ thống đăng nhập chung cho User và Admin</p>
      </header>

      <p v-if="customerRoleDenied" class="banner banner--error" role="alert">
        Vui lòng đăng nhập bằng tài khoản User để xem khách hàng.
      </p>
      <p
        v-if="bannerMessage && (!customerRoleDenied || bannerType === 'error')"
        :class="['banner', `banner--${bannerType}`]"
        role="alert"
      >
        {{ bannerMessage }}
      </p>

      <div v-if="checkingSession" class="session-box">
        Đang kiểm tra phiên đăng nhập...
      </div>

      <div v-else-if="currentAccount && !customerRoleDenied" class="session-box">
        <h2>Phiên đang hoạt động</h2>
        <ul>
          <li><strong>Vai trò:</strong> {{ currentAccount.role === 'admin' ? 'Admin' : 'User' }}</li>
          <li v-if="currentAccount.role === 'admin'">
            <strong>Login ID:</strong> {{ currentAccount.login_id }}
          </li>
          <li v-else>
            <strong>Họ tên:</strong> {{ currentAccount.name }}
          </li>
          <li><strong>Đăng nhập lúc:</strong> {{ currentAccount.last_login }}</li>
        </ul>
        <nav v-if="currentAccount.role === 'user'" aria-label="Điều hướng">
          <a href="#customers">Khách hàng</a>
        </nav>
        <button type="button" class="btn-secondary" @click="fetchCurrentSession">
          Kiểm tra lại phiên
        </button>
      </div>

      <form v-else class="login-form" novalidate @submit.prevent="handleLogin">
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
    </section>
  </main>
</template>

<style scoped>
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
.btn-primary,
.btn-secondary {
  width: 100%;
  padding: 10px 14px;
  border: none;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
}
.btn-primary {
  background: #2563eb;
  color: #ffffff;
}
.btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.btn-secondary {
  background: #e5e7eb;
  color: #111827;
  margin-top: 12px;
}
.session-box ul {
  padding-left: 18px;
  margin: 8px 0;
}
</style>
