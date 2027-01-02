<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, ref, watch } from 'vue'
import { ApiError, api, resolveBackendAssetUrl } from '../services/api.js'

const props = defineProps({
  sessionMarker: { type: String, required: true },
  account: Object,
  sessionCheck: String,
})
const emit = defineEmits(['access-denied', 'session-changed', 'profile-updated'])
const email = ref('')
// Clean fields follow the server. Writes compare against the original values.
// A null draft means untouched, while '' is an actual edit.
const serverProfile = ref({ name: '', avatarUrl: null })
const originalProfile = { name: '', avatarUrl: null }
const draftProfile = ref({ name: null, avatarFile: null, previewUrl: null })
const name = computed({
  get: () => draftProfile.value.name ?? editableName(serverProfile.value.name),
  set(value) {
    draftProfile.value.name = value === editableName(serverProfile.value.name) ? null : value
  },
})
const reloadMode = ref('')
let saveId
const cleanupNotice = ref('')
const avatarInput = ref(null)
const imageUrl = computed(() => draftProfile.value.previewUrl || resolveBackendAssetUrl(serverProfile.value.avatarUrl))
const emptyPassword = () => ({ current: '', next: '', confirm: '' })
const password = ref(emptyPassword())
const pending = ref('')
const saving = computed(() => pending.value === 'profile')
const reading = computed(() => pending.value === 'load')
const lockProfile = computed(() => saving.value || reading.value || reloadMode.value === 'verify')
const changingPassword = computed(() => pending.value === 'password')
const feedback = () => ({ message: '', error: '', fields: {} })
const profileStatus = ref(feedback())
const passwordStatus = ref(feedback())
const passwordCommitUnknown = ref(false)
let controller

function setDraftAvatar(file) {
  const draft = draftProfile.value
  if (draft.previewUrl) URL.revokeObjectURL(draft.previewUrl)
  draft.avatarFile = file
  draft.previewUrl = file ? URL.createObjectURL(file) : null
  if (!file && avatarInput.value) avatarInput.value.value = ''
}

function onAvatarChange(event) {
  setDraftAvatar(event.target.files?.[0] || null)
}

function reportError(cause, status) {
  if (cause instanceof ApiError && cause.kind === 'http') {
    const reason = cause.errors?.reason
    if (cause.status === 401 || reason === 'session_required' || reason === 'wrong_role') {
      emit('access-denied', cause.message, reason || 'session_required')
    } else if (reason === 'session_changed') {
      emit('session-changed')
    } else {
      if (reason === 'profile_conflict') reloadMode.value = 'conflict'
      status.value.fields = { ...cause.errors }
      status.value.error = cause.message
    }
  } else {
    status.value.error = 'Không thể nhận dữ liệu. Vui lòng thử lại.'
  }
}

function validateDisplayFields(data, loading) {
  if (typeof data.name !== 'string' || (!loading && !data.name.trim()) ||
      (data.avatar_url !== null && typeof data.avatar_url !== 'string')) {
    throw new Error('Invalid profile')
  }
}

// The server compares the raw original. The draft starts with the visible value.
function editableName(raw) {
  return /^[\s\p{C}]*$/u.test(raw) ? '' : raw
}

function acceptServerName() {
  originalProfile.name = serverProfile.value.name
  draftProfile.value.name = null
  const status = profileStatus.value
  if (!name.value) {
    status.fields.name = 'Hãy nhập tên hiển thị.'
  } else if (status.fields.name) {
    delete status.fields.name
    if (!Object.keys(status.fields).length) status.error = ''
  }
}

function applyCleanupNotice(data) {
  cleanupNotice.value = data.avatar_cleanup_failed ? 'failed' : data.avatar_cleanup_pending ? 'pending' : ''
}

function updateServerProfile(data) {
  serverProfile.value = { name: data.name, avatarUrl: data.avatar_url }
}

function applyProfile(data) {
  updateServerProfile(data)
  acceptServerName()
  originalProfile.avatarUrl = data.avatar_url
  setDraftAvatar(null)
  applyCleanupNotice(data)
  reloadMode.value = ''
}

function differsFromHeader(data) {
  const account = props.account
  return account && (data.name !== account.name || data.avatar_url !== account.avatar_url)
}

function applyLoadedProfile(data, verifyingSave) {
  if (typeof data.email !== 'string' || !data.email.trim()) throw new Error('Missing email')
  validateDisplayFields(data, true)
  if (verifyingSave && data.save_confirmed !== true) {
    reloadMode.value = ''
    syncDisplayFields(data)
    if (data.save_superseded === true) {
      applyCleanupNotice(data)
      reloadMode.value = 'conflict'
      profileStatus.value.error = 'Hồ sơ đã lưu nhưng sau đó được cập nhật ở nơi khác. Vui lòng tải lại hồ sơ.'
    } else if (!reloadMode.value) {
      profileStatus.value.error = 'Chưa xác nhận được lần lưu trước. Hãy kiểm tra bản nháp rồi lưu lại nếu cần.'
    }
  } else {
    applyProfile(data)
  }
  email.value = data.email
  // Even unchanged fields can supersede a snapshot that is still in flight.
  if (props.sessionCheck || differsFromHeader(data)) {
    emit('profile-updated', { name: data.name, avatar_url: data.avatar_url })
  }
}

function uncertainWrite(operation, requireReauth = false) {
  if (operation === 'password') {
    password.value = emptyPassword()
    passwordCommitUnknown.value = requireReauth
    passwordStatus.value.error = requireReauth
      ? 'Chưa xác nhận được kết quả đổi mật khẩu. Vui lòng đăng nhập lại để kiểm tra.'
      : 'Chưa xác nhận được kết quả đổi mật khẩu. Kiểm tra phiên rồi thử lại nếu cần.'
  } else {
    reloadMode.value = 'verify'
    profileStatus.value.error = 'Chưa xác nhận được kết quả lưu. Vui lòng tải lại hồ sơ để kiểm tra.'
  }
}

let writing = false

// Only one operation can be active, including the CSRF round trip.
async function request(operation) {
  if (pending.value || (operation !== 'load' && !email.value) || (operation === 'profile' && reloadMode.value) ||
      (operation === 'password' && passwordCommitUnknown.value)) return
  const initialAccount = props.account
  // Keep the submitted values stable even if the header refreshes during CSRF.
  const submission = operation === 'profile' ? {
    name: name.value,
    originalName: originalProfile.name,
    originalAvatarUrl: originalProfile.avatarUrl,
    avatarFile: draftProfile.value.avatarFile,
  } : null
  let verifyingSave = operation === 'load' && reloadMode.value === 'verify'
  controller?.abort()
  controller = new AbortController()
  const lifecycle = controller.signal
  const signal = AbortSignal.any([lifecycle, AbortSignal.timeout(15000)])
  const sessionMarker = props.sessionMarker
  const current = () => !lifecycle.aborted && sessionMarker === props.sessionMarker
  const readProfile = profileCheck => api.getProfile({
    sessionMarker, saveId: verifyingSave ? saveId : undefined, profileCheck, signal,
  })
  function acceptResponse(data) {
    if (!current()) return false
    if (!data?.session_marker) throw new Error('Missing session marker')
    if (data.session_marker === sessionMarker) return true
    emit('session-changed')
    return false
  }
  const status = operation === 'password' ? passwordStatus : profileStatus
  status.value = feedback()
  pending.value = operation
  try {
    let result
    if (operation === 'load') {
      result = await readProfile()
    } else {
      const csrf = await api.getCsrfToken({ signal })
      if (!current()) return
      const options = { csrfToken: csrf.data.csrf_token, signal }
      if (typeof options.csrfToken !== 'string' || !options.csrfToken) throw new Error('Missing CSRF token')
      // This ID only correlates a write and the following GET. Never replay a POST automatically.
      if (operation === 'profile') saveId = crypto.getRandomValues(new Uint32Array(4)).join('-')
      writing = true
      result = operation === 'profile'
        ? await api.updateProfile({ ...submission, sessionMarker, saveId }, options)
        : await api.changeProfilePassword({
            currentPassword: password.value.current, newPassword: password.value.next,
            passwordConfirm: password.value.confirm, sessionMarker,
          }, options)
    }
    if (!acceptResponse(result.data)) return
    // A session read might already have seen another write even before it returns.
    // Reconcile from the DB before clearing the draft or announcing success.
    const refreshed = initialAccount !== props.account && differsFromHeader(result.data)
    if (operation !== 'password' && (props.sessionCheck || refreshed)) {
      const refreshedAccount = props.account
      const checkAtRead = props.sessionCheck
      if (operation === 'profile') {
        verifyingSave = true
        reloadMode.value = 'verify'
      }
      result = await readProfile(checkAtRead || undefined)
      if (!acceptResponse(result.data)) return
      // A pending request may not have reached PHP when the read-back ran.
      // Only publish if the server has already processed that exact check.
      const unverified = props.sessionCheck &&
        (props.sessionCheck !== checkAtRead || result.data.session_checked !== true)
      if (unverified || (refreshedAccount !== props.account && differsFromHeader(result.data))) {
        throw new Error('Profile changed during reconciliation')
      }
    }
    const { data, message } = result
    if (operation === 'load' || verifyingSave) {
      applyLoadedProfile(data, verifyingSave)
      if (verifyingSave && data.save_confirmed === true) status.value.message = message
      return
    }
    if (operation === 'profile') {
      validateDisplayFields(data, false)
      applyProfile(data)
      emit('profile-updated', { name: data.name, avatar_url: data.avatar_url })
    } else {
      if (!Number.isInteger(data.session_version) || data.session_version < 1) throw new Error('Missing session version')
      password.value = emptyPassword()
    }
    status.value.message = message
  } catch (cause) {
    if (!current()) return
    const http = cause instanceof ApiError && cause.kind === 'http'
    const unknownCommit = operation === 'profile' && http && cause.status === 500 &&
      cause.errors?.reason === 'profile_commit_unknown'
    const unknownPasswordCommit = operation === 'password' && http && cause.status === 500 &&
      cause.errors?.reason === 'password_commit_unknown'
    if (unknownPasswordCommit) {
      uncertainWrite('password', true)
    } else if (writing && (!http || unknownCommit)) {
      uncertainWrite(operation)
    } else {
      reportError(cause, status)
    }
    // A failed GET or POST may have skipped a header change while the form
    // was busy. Reconcile the verified account, never replay the request.
    if (operation !== 'password' && initialAccount !== props.account) syncAccount()
  } finally {
    if (current()) {
      pending.value = ''
      writing = false
    }
  }
}

function cancelPending() {
  controller?.abort()
  pending.value = ''
  writing = false
}

// Keep drafts while the parent verifies the session. A different marker gets a new component.
onDeactivated(() => {
  if (writing) {
    uncertainWrite(pending.value)
  } else if (pending.value === 'load' && reloadMode.value === 'verify') {
    uncertainWrite('profile')
  } else if (pending.value === 'profile' || pending.value === 'password') {
    const status = pending.value === 'profile' ? profileStatus : passwordStatus
    status.value.error = 'Yêu cầu chưa được gửi vì ứng dụng cần kiểm tra lại phiên. Vui lòng gửi lại.'
  }
  cancelPending()
})

onActivated(() => {
  if (pending.value) return
  if (!email.value) return request('load')
  syncAccount()
})

// A same-page hash change can refresh the header without reactivating this form.
function syncAccount(displayOnly = false) {
  const account = props.account
  if (!email.value || !account || account.session_marker !== props.sessionMarker) return
  if (displayOnly) updateServerProfile(account)
  else syncDisplayFields(account)
}

watch([() => props.account?.name, () => props.account?.avatar_url], () => {
  syncAccount(saving.value || reading.value)
})

// Replace only clean fields, keeping any draft and its file input mounted.
function syncDisplayFields(account) {
  updateServerProfile(account)
  // Verification must keep the receipt, comparison base and draft intact.
  if (reloadMode.value === 'verify') return

  const nameChanged = account.name !== originalProfile.name
  const avatarChanged = account.avatar_url !== originalProfile.avatarUrl
  if (!nameChanged && !avatarChanged) return
  profileStatus.value.message = ''
  const draft = draftProfile.value
  const nameConflict = nameChanged && draft.name !== null && draft.name !== editableName(account.name)
  const avatarConflict = avatarChanged && draft.avatarFile !== null
  if (nameChanged && !nameConflict) acceptServerName()
  if (avatarChanged && !avatarConflict) originalProfile.avatarUrl = account.avatar_url
  if ((nameConflict || avatarConflict) && reloadMode.value !== 'conflict') {
    reloadMode.value = 'conflict'
    profileStatus.value.error = 'Hồ sơ đã được cập nhật ở nơi khác. Vui lòng tải lại hồ sơ.'
  }
}

watch(() => props.sessionMarker, () => {
  cancelPending()
  reloadMode.value = ''
  saveId = undefined
  email.value = ''
  serverProfile.value = { name: '', avatarUrl: null }
  Object.assign(originalProfile, serverProfile.value)
  draftProfile.value.name = null
  setDraftAvatar(null)
  cleanupNotice.value = ''
  password.value = emptyPassword()
  passwordCommitUnknown.value = false
  passwordStatus.value = feedback()
  request('load')
}, { immediate: true })

onBeforeUnmount(() => {
  controller?.abort()
  setDraftAvatar(null)
})
</script>

<template>
  <main class="workspace-main profile-page">
    <header class="page-header"><h1>Hồ sơ cá nhân</h1></header>
    <p v-if="reading && !email" role="status">Đang tải hồ sơ…</p>
    <section v-else-if="!email" class="panel feedback" role="alert">
      <p>{{ profileStatus.error || 'Chưa thể tải hồ sơ.' }}</p>
      <button type="button" @click="request('load')">Thử lại</button>
    </section>
    <template v-else>
      <section class="panel panel-body">
        <h2>Thông tin cá nhân</h2>
        <p v-if="profileStatus.message" class="banner banner--success" role="status">{{ profileStatus.message }}</p>
        <p v-if="profileStatus.error" class="banner banner--error" role="alert">{{ profileStatus.error }}</p>
        <p v-if="cleanupNotice === 'failed'" role="alert">Không thể lên lịch dọn ảnh cũ. Vui lòng báo quản trị viên.</p>
        <p v-else-if="cleanupNotice === 'pending'" role="status">Máy chủ sẽ thử dọn lại ảnh cũ khi mở hồ sơ.</p>
        <p v-if="reloadMode === 'conflict'">Tải lại hồ sơ sẽ thay bản nháp bằng dữ liệu đã lưu.</p>
        <p v-if="reading" role="status">Đang kiểm tra dữ liệu đã lưu…</p>
        <button v-if="reloadMode" type="button" :disabled="!!pending" @click="request('load')">Tải lại hồ sơ</button>
        <form novalidate @submit.prevent="request('profile')" @input="profileStatus.message = ''">
          <div class="profile-avatar">
            <img v-if="imageUrl" :src="imageUrl" alt="Ảnh đại diện hiện tại" />
            <span v-else class="avatar-placeholder" aria-label="Chưa có ảnh đại diện">Ảnh</span>
          </div>
          <dl><dt>Email</dt><dd>{{ email }}</dd></dl>
          <label for="profile-name">Tên hiển thị</label>
          <input id="profile-name" v-model="name" name="name" :disabled="lockProfile" required autocomplete="name"
            :aria-invalid="!!profileStatus.fields.name" :aria-describedby="profileStatus.fields.name ? 'profile-name-error' : undefined" />
          <p v-if="profileStatus.fields.name" id="profile-name-error" class="field-error">{{ profileStatus.fields.name }}</p>
          <label for="profile-avatar">Ảnh đại diện (JPG, JPEG, PNG hoặc GIF, tối đa 2 MB)</label>
          <input id="profile-avatar" ref="avatarInput" :disabled="lockProfile" type="file" accept="image/jpeg,image/png,image/gif" @change="onAvatarChange"
            :aria-invalid="!!profileStatus.fields.avatar" :aria-describedby="profileStatus.fields.avatar ? 'profile-avatar-error' : undefined" />
          <p v-if="profileStatus.fields.avatar" id="profile-avatar-error" class="field-error">{{ profileStatus.fields.avatar }}</p>
          <button class="btn-primary" type="submit" :disabled="!!pending || !!reloadMode">{{ saving ? 'Đang lưu…' : 'Lưu hồ sơ' }}</button>
        </form>
      </section>
      <section class="panel panel-body">
        <h2>Đổi mật khẩu</h2>
        <p v-if="passwordStatus.message" class="banner banner--success" role="status">{{ passwordStatus.message }}</p>
        <p v-if="passwordStatus.error" class="banner banner--error" role="alert">{{ passwordStatus.error }}</p>
        <form novalidate @submit.prevent="request('password')" @input="passwordStatus.message = ''">
          <label for="current-password">Mật khẩu hiện tại</label>
          <input id="current-password" v-model="password.current" type="password" :disabled="changingPassword || passwordCommitUnknown" autocomplete="current-password" required
            :aria-invalid="!!passwordStatus.fields.current_password" :aria-describedby="passwordStatus.fields.current_password ? 'current-password-error' : undefined" />
          <p v-if="passwordStatus.fields.current_password" id="current-password-error" class="field-error">{{ passwordStatus.fields.current_password }}</p>
          <label for="new-password">Mật khẩu mới</label>
          <input id="new-password" v-model="password.next" type="password" :disabled="changingPassword || passwordCommitUnknown" autocomplete="new-password" required
            :aria-invalid="!!passwordStatus.fields.new_password" :aria-describedby="passwordStatus.fields.new_password ? 'new-password-error' : undefined" />
          <p v-if="passwordStatus.fields.new_password" id="new-password-error" class="field-error">{{ passwordStatus.fields.new_password }}</p>
          <label for="password-confirm">Nhập lại mật khẩu mới</label>
          <input id="password-confirm" v-model="password.confirm" type="password" :disabled="changingPassword || passwordCommitUnknown" autocomplete="new-password" required
            :aria-invalid="!!passwordStatus.fields.password_confirm" :aria-describedby="passwordStatus.fields.password_confirm ? 'password-confirm-error' : undefined" />
          <p v-if="passwordStatus.fields.password_confirm" id="password-confirm-error" class="field-error">{{ passwordStatus.fields.password_confirm }}</p>
          <button class="btn-primary" type="submit" :disabled="!!pending || passwordCommitUnknown">{{ changingPassword ? 'Đang cập nhật…' : 'Đổi mật khẩu' }}</button>
        </form>
      </section>
    </template>
  </main>
</template>

<style scoped>
.profile-page { display: grid; gap: 18px; }
.page-header, .profile-page input { margin: 0; }
.profile-page form { display: grid; gap: 8px; }
.profile-page label, dt { margin-top: 8px; font-weight: 650; }
dd { margin: 4px 0 0; overflow-wrap: anywhere; }
.profile-page button { justify-self: start; margin-top: 12px; }
@media (min-width: 1100px) {
  .profile-page { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
  .page-header, .feedback { grid-column: 1 / -1; }
}
.profile-avatar img, .avatar-placeholder { width: 88px; height: 88px; border-radius: 50%; object-fit: cover; }
.avatar-placeholder { display: grid; place-items: center; background: #e9eef5; color: #687993; }
</style>
