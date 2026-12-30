<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ApiError, api, resolveBackendAssetUrl } from '../services/api.js'

const props = defineProps({ sessionMarker: { type: String, required: true } })
const emit = defineEmits(['access-denied', 'session-changed', 'profile-updated'])
const name = ref('')
const avatarUrl = ref(null)
const avatarFile = ref(null)
const avatarInput = ref(null)
const removeAvatar = ref(false)
const previewUrl = ref(null)
const password = ref({ current: '', next: '', confirm: '' })
const loading = ref(true)
const saving = ref(false)
const changingPassword = ref(false)
const profileMessage = ref('')
const profileError = ref('')
const profileFieldErrors = ref({})
const passwordMessage = ref('')
const passwordError = ref('')
const passwordFieldErrors = ref({})
let alive = true
let loadController
let profileController
let passwordController

const imageUrl = () => previewUrl.value || resolveBackendAssetUrl(avatarUrl.value)
function clearPreview() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = null
}
function onAvatarChange(event) {
  clearPreview()
  avatarFile.value = event.target.files?.[0] || null
  removeAvatar.value = false
  if (avatarFile.value) previewUrl.value = URL.createObjectURL(avatarFile.value)
}
function resetAvatarInput() {
  if (avatarInput.value) avatarInput.value.value = ''
}
function onRemoveChange() {
  avatarFile.value = null
  clearPreview()
  resetAvatarInput()
}
function isCurrent(signal, marker) {
  return alive && !signal.aborted && marker === props.sessionMarker
}
function reportError(cause, form) {
  if (!alive || cause?.name === 'AbortError') return
  if (cause instanceof ApiError && cause.kind === 'http') {
    if (cause.status === 401 || cause.errors?.reason === 'session_required' || cause.errors?.reason === 'wrong_role') {
      emit('access-denied', cause.message, cause.errors?.reason || 'session_required')
      return
    }
    if (cause.errors?.reason === 'session_changed') {
      emit('session-changed')
      return
    }
    if (form === 'profile') {
      profileFieldErrors.value = cause.errors || {}
      profileError.value = cause.message
    } else {
      passwordFieldErrors.value = cause.errors || {}
      passwordError.value = cause.message
    }
  } else {
    if (form === 'profile') profileError.value = 'Không thể kết nối. Vui lòng thử lại.'
    else passwordError.value = 'Không thể kết nối. Vui lòng thử lại.'
  }
}
async function loadProfile() {
  loadController?.abort()
  const controller = new AbortController()
  loadController = controller
  const marker = props.sessionMarker
  loading.value = true
  profileError.value = ''
  try {
    const result = await api.getProfile({ sessionMarker: marker, signal: controller.signal })
    if (!isCurrent(controller.signal, marker)) return
    if (result.data?.session_marker !== marker) {
      emit('session-changed')
      return
    }
    name.value = result.data.name
    avatarUrl.value = result.data.avatar_url
  } catch (cause) {
    reportError(cause, 'profile')
  } finally {
    if (isCurrent(controller.signal, marker)) loading.value = false
  }
}
async function saveProfile() {
  if (saving.value || changingPassword.value) return
  profileController?.abort()
  const controller = new AbortController()
  profileController = controller
  const marker = props.sessionMarker
  saving.value = true
  profileError.value = ''
  profileMessage.value = ''
  profileFieldErrors.value = {}
  try {
    const csrf = await api.getCsrfToken({ signal: controller.signal })
    if (!isCurrent(controller.signal, marker)) return
    const result = await api.updateProfile({ name: name.value, avatarFile: avatarFile.value,
      removeAvatar: removeAvatar.value, sessionMarker: marker }, { csrfToken: csrf.data.csrf_token, signal: controller.signal })
    if (!isCurrent(controller.signal, marker)) return
    if (result.data?.session_marker !== marker) {
      emit('session-changed')
      return
    }
    avatarUrl.value = result.data.avatar_url
    avatarFile.value = null
    removeAvatar.value = false
    clearPreview()
    resetAvatarInput()
    profileMessage.value = result.message
    emit('profile-updated', { name: result.data.name, avatar_url: result.data.avatar_url })
  } catch (cause) {
    reportError(cause, 'profile')
  } finally {
    if (isCurrent(controller.signal, marker)) saving.value = false
  }
}
async function changePassword() {
  if (saving.value || changingPassword.value) return
  passwordController?.abort()
  const controller = new AbortController()
  passwordController = controller
  const marker = props.sessionMarker
  changingPassword.value = true
  passwordError.value = ''
  passwordMessage.value = ''
  passwordFieldErrors.value = {}
  try {
    const csrf = await api.getCsrfToken({ signal: controller.signal })
    if (!isCurrent(controller.signal, marker)) return
    const result = await api.changeProfilePassword({ currentPassword: password.value.current,
      newPassword: password.value.next, passwordConfirm: password.value.confirm,
      sessionMarker: marker }, { csrfToken: csrf.data.csrf_token, signal: controller.signal })
    if (!isCurrent(controller.signal, marker)) return
    if (result.data?.session_marker !== marker) {
      emit('session-changed')
      return
    }
    password.value = { current: '', next: '', confirm: '' }
    passwordMessage.value = result.message
  } catch (cause) {
    reportError(cause, 'password')
  } finally {
    if (isCurrent(controller.signal, marker)) changingPassword.value = false
  }
}
watch(() => props.sessionMarker, () => {
  profileController?.abort()
  passwordController?.abort()
  saving.value = false
  changingPassword.value = false
  loadProfile()
})
onMounted(loadProfile)
onBeforeUnmount(() => {
  alive = false
  loadController?.abort()
  profileController?.abort()
  passwordController?.abort()
  clearPreview()
})
</script>

<template>
  <main class="workspace-main profile-page">
    <header class="page-header"><h1>Hồ sơ cá nhân</h1></header>
    <p v-if="loading" role="status">Đang tải hồ sơ…</p>
    <template v-else>
      <section class="panel panel-body">
        <h2>Thông tin cá nhân</h2>
        <p v-if="profileMessage" class="banner banner--success" role="status">{{ profileMessage }}</p>
        <p v-if="profileError" class="banner banner--error" role="alert">{{ profileError }}</p>
        <form @submit.prevent="saveProfile">
          <div class="profile-avatar">
            <img v-if="imageUrl()" :src="imageUrl()" alt="Ảnh đại diện hiện tại" />
            <span v-else class="avatar-placeholder" aria-label="Chưa có ảnh đại diện">Ảnh</span>
          </div>
          <label for="profile-name">Tên hiển thị</label>
          <input id="profile-name" v-model="name" name="name" maxlength="50" required autocomplete="name" />
          <p v-if="profileFieldErrors.name" class="field-error">{{ profileFieldErrors.name }}</p>
          <label for="profile-avatar">Ảnh đại diện (JPG, PNG hoặc GIF, tối đa 2 MB)</label>
          <input id="profile-avatar" ref="avatarInput" type="file" accept="image/jpeg,image/png,image/gif" @change="onAvatarChange" />
          <p v-if="profileFieldErrors.avatar" class="field-error">{{ profileFieldErrors.avatar }}</p>
          <label class="profile-remove"><input v-model="removeAvatar" type="checkbox" @change="onRemoveChange" /> Xóa ảnh đại diện</label>
          <button class="btn-primary" type="submit" :disabled="saving || changingPassword">{{ saving ? 'Đang lưu…' : 'Lưu hồ sơ' }}</button>
        </form>
      </section>
      <section class="panel panel-body">
        <h2>Đổi mật khẩu</h2>
        <p v-if="passwordMessage" class="banner banner--success" role="status">{{ passwordMessage }}</p>
        <p v-if="passwordError" class="banner banner--error" role="alert">{{ passwordError }}</p>
        <form @submit.prevent="changePassword">
          <label for="current-password">Mật khẩu hiện tại</label>
          <input id="current-password" v-model="password.current" type="password" autocomplete="current-password" required />
          <p v-if="passwordFieldErrors.current_password" class="field-error">{{ passwordFieldErrors.current_password }}</p>
          <label for="new-password">Mật khẩu mới</label>
          <input id="new-password" v-model="password.next" type="password" autocomplete="new-password" minlength="8" maxlength="32" required />
          <p v-if="passwordFieldErrors.new_password" class="field-error">{{ passwordFieldErrors.new_password }}</p>
          <label for="password-confirm">Nhập lại mật khẩu mới</label>
          <input id="password-confirm" v-model="password.confirm" type="password" autocomplete="new-password" required />
          <p v-if="passwordFieldErrors.password_confirm" class="field-error">{{ passwordFieldErrors.password_confirm }}</p>
          <button class="btn-primary" type="submit" :disabled="saving || changingPassword">{{ changingPassword ? 'Đang cập nhật…' : 'Đổi mật khẩu' }}</button>
        </form>
      </section>
    </template>
  </main>
</template>

<style scoped>
.profile-page { display: grid; gap: 18px; }
.profile-page .panel { padding: 24px; }
.profile-page h2 { margin-bottom: 18px; }
.profile-page form { display: grid; gap: 10px; max-width: 560px; }
.profile-page label { margin-top: 8px; font-weight: 650; }
.profile-page input:not([type="file"]):not([type="checkbox"]) { width: 100%; }
.profile-avatar img, .avatar-placeholder { width: 88px; height: 88px; border-radius: 50%; object-fit: cover; }
.avatar-placeholder { display: grid; place-items: center; background: #e9eef5; color: #687993; }
.profile-remove { display: flex; align-items: center; gap: 8px; }
</style>
