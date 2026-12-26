<script setup>
import { onBeforeUnmount, onMounted, reactive, watch } from 'vue'
import { api } from '../services/api.js'
import {
  ACTIVATE_MESSAGES,
  createActivateFlow,
  createInitialActivateState,
} from '../services/activateFlow.js'

const props = defineProps({
  token: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['go-login', 'go-register'])

const state = reactive(createInitialActivateState())
const flow = createActivateFlow({ apiClient: api, state })

function handleGoLogin() {
  flow.dispose()
  emit('go-login')
}

function handleGoRegister() {
  flow.dispose()
  emit('go-register')
}

function handleRetry() {
  flow.activate(props.token)
}

watch(
  () => props.token,
  (nextToken) => {
    flow.activate(nextToken)
  },
)

onMounted(() => {
  flow.activate(props.token)
})

onBeforeUnmount(() => {
  flow.dispose()
})
</script>

<template>
  <main class="auth-shell">
    <section class="auth-card">
      <div class="brand" aria-label="CRM Nhóm 19">CRM<span>19</span></div>
      <header class="auth-header">
        <h1>Kích hoạt tài khoản</h1>
        <p class="subtitle">Xác nhận địa chỉ email để hoàn tất đăng ký tài khoản.</p>
      </header>

      <p
        v-if="state.status === 'loading'"
        class="banner banner--info"
        role="status"
      >
        {{ state.message || ACTIVATE_MESSAGES.loading }}
      </p>

      <p
        v-else-if="state.status === 'success'"
        class="banner banner--success"
        role="status"
      >
        {{ state.message }}
      </p>

      <p
        v-else-if="state.status === 'expired' || state.status === 'invalid' || state.status === 'error'"
        class="banner banner--error"
        role="alert"
      >
        {{ state.message }}
      </p>

      <button
        v-if="state.status === 'success'"
        type="button"
        class="btn-primary"
        @click="handleGoLogin"
      >
        Đăng nhập
      </button>

      <button
        v-else-if="state.status === 'expired'"
        type="button"
        class="btn-primary"
        @click="handleGoRegister"
      >
        Đăng ký
      </button>

      <button
        v-else-if="state.canRetry && state.status !== 'loading'"
        type="button"
        class="button retry-btn"
        @click="handleRetry"
      >
        Thử lại
      </button>

      <p v-if="state.status !== 'success'" class="auth-footer">
        <button type="button" class="auth-link-btn" @click="handleGoLogin">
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
.banner--success {
  background: #ecfdf3;
  color: #065f46;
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
