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
      <div class="brand" aria-label="CRM Nhóm 19">CRM<span>19</span></div>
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
          <div class="field-icon">
            <span class="icon i-mail" aria-hidden="true"></span>
            <input
              id="forgot-email"
              v-model="state.email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="Nhập email đã đăng ký"
              :disabled="state.submitting"
              :aria-invalid="!!state.emailError"
              :aria-describedby="state.emailError ? 'forgot-email-error' : undefined"
              @input="state.emailError = ''"
            />
          </div>
          <p v-if="state.emailError" id="forgot-email-error" class="field-error">{{ state.emailError }}</p>
        </div>

        <button type="submit" class="btn-primary" :disabled="state.submitting">
          {{ state.submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu' }}
        </button>

        <button
          v-if="state.canRetry && !state.submitting"
          type="button"
          class="button retry-btn"
          @click="flow.submit()"
        >
          Thử lại
        </button>
      </form>

      <p class="auth-footer">
        <button type="button" class="auth-link-btn" @click="handleBackToLogin">
          Đăng nhập
        </button>
      </p>
    </section>
  </main>
</template>

<style scoped>
.banner--info {
  background: var(--accent);
  color: var(--primary);
}
.retry-btn {
  min-height: 44px;
}
.auth-link-btn {
  display: inline-block;
  min-height: 0;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--primary);
  font-size: inherit;
  font-weight: 700;
  box-shadow: none;
}
.auth-link-btn:enabled:hover {
  background: transparent;
  color: var(--hover);
  text-decoration: underline;
}
.auth-link-btn:enabled:active {
  transform: none;
}
@media (max-width: 520px) {
  .auth-link-btn {
    padding: 8px;
  }
}
</style>
