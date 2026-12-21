<script setup>
import { onBeforeUnmount, reactive } from 'vue'
import { api } from '../services/api.js'
import {
  createForgotPasswordFlow,
  createInitialForgotPasswordState,
} from '../services/forgotPasswordFlow.js'

const emit = defineEmits(['back-to-login'])

const state = reactive(createInitialForgotPasswordState())
const flow = createForgotPasswordFlow({ apiClient: api, state })

function handleBackToLogin() {
  flow.dispose()
  emit('back-to-login')
}

onBeforeUnmount(() => {
  flow.dispose()
})
</script>

<template>
  <main class="auth-shell">
    <section class="auth-card">
      <header class="auth-header">
        <h1>Quên mật khẩu</h1>
        <p class="subtitle">
          Nhập email tài khoản của bạn. Quản trị viên sẽ xác nhận và gửi mật khẩu mới qua email.
        </p>
      </header>

      <p
        v-if="state.bannerMessage"
        :class="['banner', `banner--${state.bannerType}`]"
        role="alert"
      >
        {{ state.bannerMessage }}
      </p>

      <form class="login-form" novalidate @submit.prevent="flow.submit()">
        <div class="field">
          <label for="forgot-email">Email</label>
          <input
            id="forgot-email"
            v-model="state.email"
            type="email"
            inputmode="email"
            autocomplete="email"
            placeholder="Nhập email đã đăng ký"
            :disabled="state.submitting"
            @input="state.emailError = ''"
          />
          <p v-if="state.emailError" class="field-error">{{ state.emailError }}</p>
        </div>

        <button type="submit" class="btn-primary" :disabled="state.submitting">
          {{ state.submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu' }}
        </button>

        <button
          v-if="state.canRetry && !state.submitting"
          type="button"
          class="btn-secondary"
          @click="flow.submit()"
        >
          Thử lại
        </button>
      </form>

      <div class="auth-links">
        <button type="button" class="auth-link-btn" @click="handleBackToLogin">
          Đăng nhập
        </button>
      </div>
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
.btn-secondary {
  width: 100%;
  margin-top: 8px;
  padding: 9px 14px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  background: #ffffff;
  color: #1f2937;
}
.auth-links {
  margin-top: 14px;
  text-align: center;
}
.auth-link-btn {
  background: none;
  border: none;
  padding: 0;
  color: #2563eb;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
}
.auth-link-btn:hover {
  text-decoration: underline;
}
</style>
