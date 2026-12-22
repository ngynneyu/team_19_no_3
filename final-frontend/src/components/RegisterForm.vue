<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ApiError, api } from '../services/api.js'
import { buildRegistrationFormData, createAvatarDraftTracker } from '../services/registerFlow.js'

const emit = defineEmits(['go-login', 'session-active'])

const step = ref('input') // 'input' | 'confirm' | 'done'
const submitting = ref(false)
const bannerMessage = ref('')
const bannerType = ref('info')
const completedEmail = ref('')
const completedMessage = ref('')
const csrfToken = ref('')

const form = reactive({
  email: '',
  password: '',
  password_confirm: '',
  name: '',
})

const fieldErrors = reactive({
  email: '',
  password: '',
  password_confirm: '',
  name: '',
  avatar: '',
})

const fileInputRef = ref(null)
const selectedFile = ref(null)
const previewUrl = ref('')
const draftAvatarToken = ref('')
const draftAvatarName = ref('')
const draftAvatarSize = ref(0)
const removeAvatarFlag = ref(false)

const confirmedEmail = ref('')
const confirmedName = ref('')

const draftTracker = createAvatarDraftTracker()
let formRevision = 0
let requestController = null
let isUnmounted = false

function syncDraftRefs() {
  const draft = draftTracker.getDraft()
  draftAvatarToken.value = draft.token
  draftAvatarName.value = draft.name
  draftAvatarSize.value = draft.size
}

function abortActiveRequest() {
  if (requestController) {
    requestController.abort()
    requestController = null
  }
  if (!isUnmounted) {
    submitting.value = false
  }
}

async function cancelDraftTokenBestEffort(tokenToCancel) {
  if (!tokenToCancel) return
  try {
    const token = await ensureCsrfToken()
    await api.cancelRegistration(tokenToCancel, { csrfToken: token })
  } catch {
    // Best-effort temp cleanup
  }
}

function onFieldInput() {
  formRevision += 1
}

const maskedPassword = computed(() => '•'.repeat(Math.max(8, form.password.length)))
const displayAvatarLabel = computed(() => {
  if (draftAvatarName.value) {
    return `${draftAvatarName.value} (${formatBytes(draftAvatarSize.value)})`
  }
  if (selectedFile.value) {
    return `${selectedFile.value.name} (${formatBytes(selectedFile.value.size)})`
  }
  return 'Không chọn ảnh (dùng ảnh mặc định)'
})

function formatBytes(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

function revokePreview() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }
}

function clearErrors() {
  fieldErrors.email = ''
  fieldErrors.password = ''
  fieldErrors.password_confirm = ''
  fieldErrors.name = ''
  fieldErrors.avatar = ''
  bannerMessage.value = ''
}

function applyFieldErrors(errors = {}) {
  fieldErrors.email = errors.email || ''
  fieldErrors.password = errors.password || ''
  fieldErrors.password_confirm = errors.password_confirm || ''
  fieldErrors.name = errors.name || ''
  fieldErrors.avatar = errors.avatar || ''
}

function resetFileInput() {
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

async function ensureCsrfToken(forceRefresh = false, signal) {
  if (!forceRefresh && csrfToken.value) {
    return csrfToken.value
  }
  const { data } = await api.getCsrfToken({ signal })
  csrfToken.value = typeof data?.csrf_token === 'string' ? data.csrf_token : ''
  if (!csrfToken.value) {
    throw new ApiError('invalid-response', { message: 'Không lấy được mã CSRF. Vui lòng tải lại trang.' })
  }
  return csrfToken.value
}

function onFileChange(event) {
  fieldErrors.avatar = ''
  const file = event.target?.files?.[0] || null
  if (!file) return
  formRevision += 1
  if (step.value === 'input' && requestController) {
    abortActiveRequest()
  }
  const staleToken = draftTracker.markChanged()
  syncDraftRefs()
  if (staleToken) {
    cancelDraftTokenBestEffort(staleToken)
  }
  revokePreview()
  selectedFile.value = file
  previewUrl.value = URL.createObjectURL(file)
  removeAvatarFlag.value = false
}

async function removeSelectedAvatar() {
  formRevision += 1
  if (step.value === 'input' && requestController) {
    abortActiveRequest()
  }
  revokePreview()
  selectedFile.value = null
  removeAvatarFlag.value = true
  fieldErrors.avatar = ''
  resetFileInput()

  const tokenToCancel = draftTracker.markChanged()
  syncDraftRefs()
  if (tokenToCancel) {
    await cancelDraftTokenBestEffort(tokenToCancel)
  }
}

function buildFormData(action, { preferDraftToken = false } = {}) {
  return buildRegistrationFormData({
    action,
    fields: form,
    selectedFile: selectedFile.value,
    draftTracker,
    preferDraftToken,
    removeAvatar: removeAvatarFlag.value,
  })
}

async function runWithCsrfRetry(actionFn, controller) {
  const token = await ensureCsrfToken(false, controller.signal)
  try {
    return await actionFn(token)
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http'
      && error.status === 403 && error.errors?.reason === 'invalid_csrf') {
      const freshToken = await ensureCsrfToken(true, controller.signal)
      return await actionFn(freshToken)
    }
    throw error
  }
}

async function handleValidate() {
  if (submitting.value) return
  clearErrors()

  if (requestController) requestController.abort()
  const controller = new AbortController()
  const requestRevision = formRevision
  const snapshot = draftTracker.beginValidate(selectedFile.value)
  requestController = controller
  submitting.value = true

  try {
    const { data } = await runWithCsrfRetry(
      (token) => api.validateRegistration(buildFormData('validate'), { signal: controller.signal, csrfToken: token }),
      controller
    )
    if (isUnmounted || controller.signal.aborted || requestRevision !== formRevision) {
      if (data?.avatar_draft_token) {
        cancelDraftTokenBestEffort(data.avatar_draft_token)
      }
      return
    }
    const applied = draftTracker.applyValidateResponse(snapshot, data, selectedFile.value)
    if (!applied.accepted) {
      if (applied.staleTokenToCancel) {
        cancelDraftTokenBestEffort(applied.staleTokenToCancel)
      }
      return
    }
    syncDraftRefs()

    confirmedEmail.value = data?.email || form.email.trim().toLowerCase()
    confirmedName.value = data?.name || form.name.trim()
    form.email = confirmedEmail.value
    form.name = confirmedName.value
    removeAvatarFlag.value = false
    step.value = 'confirm'
  } catch (error) {
    if (isUnmounted || controller.signal.aborted || requestRevision !== formRevision || error?.name === 'AbortError') return
    handleApiError(error, 'validate')
  } finally {
    if (requestController === controller) {
      requestController = null
      if (!isUnmounted) submitting.value = false
    }
  }
}

function handleBackToEdit() {
  if (submitting.value) return
  bannerMessage.value = ''
  step.value = 'input'
}

async function handleSubmitRegister() {
  if (submitting.value) return
  clearErrors()

  if (requestController) requestController.abort()
  const controller = new AbortController()
  requestController = controller
  submitting.value = true

  try {
    const response = await runWithCsrfRetry(
      (token) => api.submitRegistration(
        buildFormData('register', { preferDraftToken: draftTracker.canUseDraftFor(selectedFile.value) }),
        { signal: controller.signal, csrfToken: token }
      ),
      controller
    )
    if (isUnmounted || controller.signal.aborted) return

    completedEmail.value = response.data?.email || confirmedEmail.value
    completedMessage.value = response.message
      || `Đăng ký thành công. Email kích hoạt đã được gửi tới ${completedEmail.value}. Vui lòng bấm vào liên kết trong email trong vòng 24 giờ.`

    // Clear sensitive inputs and staged references once completed
    form.password = ''
    form.password_confirm = ''
    draftTracker.clearDraft()
    syncDraftRefs()
    selectedFile.value = null
    revokePreview()
    resetFileInput()
    step.value = 'done'
  } catch (error) {
    if (isUnmounted || controller.signal.aborted || error?.name === 'AbortError') return
    handleApiError(error, 'register')
  } finally {
    if (requestController === controller) {
      requestController = null
      if (!isUnmounted) submitting.value = false
    }
  }
}

function handleApiError(error, phase) {
  if (!(error instanceof ApiError)) {
    bannerType.value = 'error'
    bannerMessage.value = 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.'
    return
  }

  if (error.status === 403 && ['already_logged_in', 'wrong_role'].includes(error.errors?.reason)) {
    emit('session-active', error.message)
    return
  }

  if (error.status === 502) {
    // Backend already cleared the server-side temp avatar on mail failure;
    // clearing the draft token lets retry re-upload selectedFile cleanly.
    draftTracker.clearTokenOnly()
    syncDraftRefs()
    bannerType.value = 'error'
    bannerMessage.value = error.message
    return
  }

  bannerType.value = 'error'
  bannerMessage.value = error.message

  if (error.status === 422) {
    applyFieldErrors(error.errors)
    if (phase === 'register') {
      if (error.errors?.avatar && !selectedFile.value) {
        draftTracker.clearDraft()
        syncDraftRefs()
      }
      step.value = 'input'
    }
  }
}

async function handleGoLogin() {
  if (requestController) {
    requestController.abort()
    requestController = null
  }
  if (step.value !== 'done' && draftAvatarToken.value) {
    const tokenToCancel = draftAvatarToken.value
    draftAvatarToken.value = ''
    try {
      const token = await ensureCsrfToken()
      await api.cancelRegistration(tokenToCancel, { csrfToken: token })
    } catch {
      // Best-effort cleanup
    }
  }
  emit('go-login')
}

onMounted(() => {
  ensureCsrfToken().catch(() => {
    // Will retry automatically when user submits
  })
})

onBeforeUnmount(() => {
  isUnmounted = true
  if (requestController) {
    requestController.abort()
    requestController = null
  }
  if (step.value !== 'done' && draftAvatarToken.value) {
    const tokenToCancel = draftAvatarToken.value
    draftAvatarToken.value = ''
    if (csrfToken.value) {
      api.cancelRegistration(tokenToCancel, { csrfToken: csrfToken.value }).catch(() => {})
    }
  }
  revokePreview()
})
</script>

<template>
  <main class="auth-shell">
    <section class="auth-card auth-card--wide">
      <div class="brand" aria-label="CRM Nhóm 19">CRM<span>19</span></div>
      <header class="auth-header">
        <h1>Đăng ký tài khoản</h1>
        <p class="subtitle">
          <span v-if="step === 'input'">Bước 1/3 · Nhập thông tin</span>
          <span v-else-if="step === 'confirm'">Bước 2/3 · Xác nhận thông tin</span>
          <span v-else>Bước 3/3 · Hoàn tất</span>
        </p>
      </header>

      <p v-if="bannerMessage" :class="['banner', `banner--${bannerType}`]" role="alert">
        {{ bannerMessage }}
      </p>

      <!-- Bước 1: Nhập thông tin -->
      <form v-if="step === 'input'" class="reg-form" novalidate @submit.prevent="handleValidate">
        <div class="field">
          <label for="reg-email">Email</label>
          <input
            id="reg-email"
            :aria-invalid="!!fieldErrors.email"
            :aria-describedby="fieldErrors.email ? 'reg-email-error' : undefined"
            v-model="form.email"
            name="email"
            type="text"
            autocomplete="email"
            placeholder="Nhập email (tối đa 100 ký tự)"
            :disabled="submitting"
            @input="onFieldInput"
          />
          <p v-if="fieldErrors.email" id="reg-email-error" class="field-error">{{ fieldErrors.email }}</p>
        </div>

        <div class="field">
          <label for="reg-password">Mật khẩu</label>
          <input
            id="reg-password"
            :aria-invalid="!!fieldErrors.password"
            :aria-describedby="fieldErrors.password ? 'password-hint reg-password-error' : 'password-hint'"
            v-model="form.password"
            name="password"
            type="password"
            autocomplete="new-password"
            placeholder="Tạo mật khẩu"
            :disabled="submitting"
            @input="onFieldInput"
          />
          <p id="password-hint" class="field-hint">Từ 8 đến 32 ký tự, có cả chữ và số.</p>
          <p v-if="fieldErrors.password" id="reg-password-error" class="field-error">{{ fieldErrors.password }}</p>
        </div>

        <div class="field">
          <label for="reg-password-confirm">Nhập lại mật khẩu</label>
          <input
            id="reg-password-confirm"
            :aria-invalid="!!fieldErrors.password_confirm"
            :aria-describedby="fieldErrors.password_confirm ? 'reg-password-confirm-error' : undefined"
            v-model="form.password_confirm"
            name="password_confirm"
            type="password"
            autocomplete="new-password"
            placeholder="Nhập lại mật khẩu"
            :disabled="submitting"
            @input="onFieldInput"
          />
          <p v-if="fieldErrors.password_confirm" id="reg-password-confirm-error" class="field-error">{{ fieldErrors.password_confirm }}</p>
        </div>

        <div class="field">
          <label for="reg-name">Tên hiển thị</label>
          <input
            id="reg-name"
            :aria-invalid="!!fieldErrors.name"
            :aria-describedby="fieldErrors.name ? 'reg-name-error' : undefined"
            v-model="form.name"
            name="name"
            type="text"
            autocomplete="name"
            placeholder="Tên hiển thị (tối đa 50 ký tự)"
            :disabled="submitting"
            @input="onFieldInput"
          />
          <p v-if="fieldErrors.name" id="reg-name-error" class="field-error">{{ fieldErrors.name }}</p>
        </div>

        <div class="field">
          <label for="reg-avatar">Ảnh đại diện (tùy chọn)</label>
          <input
            id="reg-avatar"
            :aria-invalid="!!fieldErrors.avatar"
            :aria-describedby="fieldErrors.avatar ? 'reg-avatar-error' : undefined"
            ref="fileInputRef"
            name="avatar"
            type="file"
            accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
            :disabled="submitting"
            @change="onFileChange"
          />
          <p class="field-hint">Chấp nhận jpg, jpeg, png, gif · Tối đa 2MB.</p>

          <div v-if="selectedFile || draftAvatarName" class="avatar-preview-row">
            <img v-if="previewUrl" :src="previewUrl" alt="Xem trước ảnh đại diện" class="avatar-thumb" />
            <span class="avatar-meta">{{ displayAvatarLabel }}</span>
            <button type="button" class="btn-text-danger" :disabled="submitting" @click="removeSelectedAvatar">
              Bỏ ảnh
            </button>
          </div>
          <p v-if="fieldErrors.avatar" id="reg-avatar-error" class="field-error">{{ fieldErrors.avatar }}</p>
        </div>

        <div class="actions">
          <button type="submit" class="btn-primary" :disabled="submitting">
            {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
          </button>
          <button type="button" class="btn-secondary" :disabled="submitting" @click="handleGoLogin">
            Về đăng nhập
          </button>
        </div>
      </form>

      <!-- Bước 2: Xác nhận thông tin (chỉ đọc) -->
      <div v-else-if="step === 'confirm'" class="confirm-box">
        <dl class="confirm-list">
          <div class="confirm-row">
            <dt>Email</dt>
            <dd>{{ confirmedEmail }}</dd>
          </div>
          <div class="confirm-row">
            <dt>Mật khẩu</dt>
            <dd>{{ maskedPassword }} <span class="muted-note">(đã ẩn để bảo mật)</span></dd>
          </div>
          <div class="confirm-row">
            <dt>Nhập lại mật khẩu</dt>
            <dd>{{ maskedPassword }} <span class="muted-note">(trùng khớp)</span></dd>
          </div>
          <div class="confirm-row">
            <dt>Tên hiển thị</dt>
            <dd>{{ confirmedName }}</dd>
          </div>
          <div class="confirm-row">
            <dt>Ảnh đại diện</dt>
            <dd>
              <div class="avatar-preview-row">
                <img v-if="previewUrl" :src="previewUrl" alt="Xem trước avatar" class="avatar-thumb" />
                <span>{{ displayAvatarLabel }}</span>
              </div>
            </dd>
          </div>
        </dl>

        <div class="actions">
          <button type="button" class="btn-primary" :disabled="submitting" @click="handleSubmitRegister">
            {{ submitting ? 'Đang đăng ký & gửi thư...' : 'Đăng ký' }}
          </button>
          <button type="button" class="btn-secondary" :disabled="submitting" @click="handleBackToEdit">
            Sửa lại
          </button>
        </div>
      </div>

      <!-- Bước 3: Hoàn tất -->
      <div v-else class="done-box">
        <p class="banner banner--success" role="status">{{ completedMessage }}</p>
        <button type="button" class="btn-primary" @click="handleGoLogin">
          Đến trang đăng nhập
        </button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.auth-card--wide { max-width: 540px; padding-block: 30px; }
.auth-card .brand { margin-bottom: 22px; }
.auth-header { margin-bottom: 20px; }
.auth-header h1 { font-size: 1.85rem; }
.subtitle { font-size: .92rem; color: var(--primary); }
.reg-form { gap: 14px; }
.reg-form .actions { margin-top: 6px; }
.actions { flex-direction: row-reverse; }
.actions button { flex: 1; white-space: nowrap; }
.avatar-preview-row { display: flex; gap: 10px; align-items: center; overflow-wrap: anywhere; }
.field .avatar-preview-row { margin-top: 10px; }
.avatar-thumb { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; }
.avatar-meta { min-width: 0; font-size: .9rem; }
.btn-text-danger { margin-left: auto; color: var(--danger); flex: none; }
.muted-note { font-size: .84rem; font-weight: 500; color: var(--muted); }
input[type="file"] { padding: 7px; }
input::file-selector-button {
  border: 0;
  padding: 7px 12px;
  border-radius: 6px;
  margin-right: 10px;
  background: var(--accent);
  color: var(--primary);
  font: inherit;
  cursor: pointer;
}
@media (max-width: 860px) {
  .auth-card--wide { padding-block: 24px; }
}
@media (max-width: 400px) {
  .actions { flex-direction: column; }
}
</style>
