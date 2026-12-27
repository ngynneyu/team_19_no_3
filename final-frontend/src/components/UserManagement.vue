<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, reactive, ref } from 'vue'
import { ApiError, api, resolveBackendAssetUrl } from '../services/api.js'

const emit = defineEmits(['access-denied'])

const STATUS_LABELS = {
  0: 'Chưa kích hoạt',
  1: 'Hoạt động',
  2: 'Bị khóa',
}

const filters = reactive({ q: '', status: '', resetRequested: false })
const applied = ref({ q: '', status: '', resetRequested: false, page: 1, perPage: 10 })
const items = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const mutating = ref(false)
const fieldErrors = ref({})
const errorMessage = ref('')
const actionMessage = ref('')
const actionType = ref('success')
const avatarDialog = ref(null)
const preview = ref(null)

function openAvatar(user) {
  preview.value = { src: avatarSrcFor(user), name: user.name }
  avatarDialog.value.showModal()
}

const failedAvatars = ref({})
const loadErrorMessage = 'Chưa thể tải danh sách tài khoản user. Vui lòng thử lại.'

let activeRequest
let activeMutation
let resumeSession
let sessionCheck

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / applied.value.perPage)))
const filtered = computed(() => {
  const { q, status, resetRequested } = applied.value
  return Boolean(q || status !== '' || resetRequested)
})

function redirectIfDenied(error) {
  if (error instanceof ApiError && error.kind === 'http' && error.status === 403
    && ['session_required', 'wrong_role'].includes(error.errors?.reason)) {
    items.value = []
    total.value = 0
    emit('access-denied', error.message)
    return true
  }
  return false
}

function isValidUserListData(data, expectedPerPage) {
  if (!Array.isArray(data?.items)
    || !Number.isInteger(data.total)
    || data.total < data.items.length
    || !Number.isInteger(data.page)
    || data.page < 1
    || data.per_page !== expectedPerPage) {
    return false
  }
  return data.items.every((item) => (
    Number.isInteger(item?.id)
    && typeof item.email === 'string'
    && typeof item.name === 'string'
    && [0, 1, 2].includes(item.status)
    && [0, 1].includes(item.reset_requested)
    && typeof item.created === 'string'
  ))
}

function avatarKey(user) {
  return `${user.id}:${user.avatar_url ?? ''}`
}

function avatarSrcFor(user) {
  const url = resolveBackendAssetUrl(user.avatar_url)
  if (!url || failedAvatars.value[avatarKey(user)]) return null
  return url
}

function markAvatarFailed(user) {
  failedAvatars.value = { ...failedAvatars.value, [avatarKey(user)]: true }
}

function statusBadgeClass(status) {
  if (status === 1) return 'badge badge--active'
  if (status === 2) return 'badge badge--locked'
  return 'badge badge--pending'
}

function confirmTextFor(action, user) {
  if (action === 'lock') return `Bạn có chắc chắn muốn khóa tài khoản ${user.email}?`
  if (action === 'unlock') return `Mở khóa tài khoản ${user.email}?`
  if (action === 'delete') return `Bạn có chắc chắn muốn xóa tài khoản ${user.email}?`
  return `Cấp lại mật khẩu cho ${user.email}? Mật khẩu mới sẽ được gửi qua email.`
}

async function loadUsers(next = applied.value, { preserveActionMessage = false } = {}) {
  if (sessionCheck) return
  activeRequest?.abort()
  const request = new AbortController()
  activeRequest = request
  applied.value = { ...next }
  loading.value = true
  errorMessage.value = ''
  fieldErrors.value = {}
  if (!preserveActionMessage) {
    actionMessage.value = ''
  }

  try {
    const { data } = await api.searchUsers({
      q: next.q || undefined,
      status: next.status === '' ? undefined : next.status,
      resetRequested: next.resetRequested,
      page: next.page,
      perPage: next.perPage,
      signal: request.signal,
    })
    if (request.signal.aborted) return

    if (!isValidUserListData(data, next.perPage)) {
      items.value = []
      total.value = 0
      errorMessage.value = loadErrorMessage
      return
    }
    items.value = data.items
    total.value = data.total
    page.value = data.page
    failedAvatars.value = {}
  } catch (error) {
    if (request.signal.aborted || error?.name === 'AbortError') return
    if (redirectIfDenied(error)) return
    items.value = []
    total.value = 0
    if (error instanceof ApiError && error.kind === 'http' && error.status === 422) {
      fieldErrors.value = error.errors || {}
      errorMessage.value = error.message
    } else {
      errorMessage.value = loadErrorMessage
    }
  } finally {
    if (activeRequest === request) {
      activeRequest = undefined
      loading.value = false
    }
  }
}

function search() {
  loadUsers({
    q: filters.q.trim(),
    status: filters.status,
    resetRequested: Boolean(filters.resetRequested),
    page: 1,
    perPage: applied.value.perPage,
  })
}

function clearFilters() {
  filters.q = ''
  filters.status = ''
  filters.resetRequested = false
  search()
}

function changePage(nextPage, perPage = applied.value.perPage) {
  loadUsers({ ...applied.value, page: nextPage, perPage })
}

async function runAction(action, user) {
  if (mutating.value || loading.value) return
  if (!window.confirm(confirmTextFor(action, user))) return

  actionMessage.value = ''
  const request = new AbortController()
  activeMutation = request
  mutating.value = true

  try {
    const { data: csrfData } = await api.getCsrfToken({ signal: request.signal })
    if (request.signal.aborted) return
    // A session check may have started while the CSRF request was in flight.
    while (sessionCheck && !request.signal.aborted) await sessionCheck
    if (request.signal.aborted) return
    if (!csrfData?.csrf_token) {
      throw new Error('Missing CSRF token')
    }
    const response = await api.mutateUser(
      { action, id: user.id },
      { csrfToken: csrfData.csrf_token, signal: request.signal }
    )
    if (request.signal.aborted) return
    actionType.value = 'success'
    actionMessage.value = response.message || 'Thao tác thành công.'
    await loadUsers({ ...applied.value, page: page.value }, { preserveActionMessage: true })
  } catch (error) {
    if (request.signal.aborted || error?.name === 'AbortError' || redirectIfDenied(error)) return
    actionType.value = 'error'
    if (error instanceof ApiError && error.kind === 'http' && [404, 409, 422, 502].includes(error.status)) {
      actionMessage.value = error.message
      if ([404, 409, 502].includes(error.status)) {
        await loadUsers({ ...applied.value, page: page.value }, { preserveActionMessage: true })
      }
    } else if (error instanceof ApiError && error.kind === 'http' && error.status === 403
      && error.errors?.reason === 'invalid_csrf') {
      actionMessage.value = error.message
    } else {
      actionMessage.value = 'Chưa xác nhận được kết quả thao tác. Đang kiểm tra lại danh sách.'
      await loadUsers({ ...applied.value, page: page.value }, { preserveActionMessage: true })
      if (!request.signal.aborted) {
        actionMessage.value = 'Chưa xác nhận được kết quả thao tác. Vui lòng kiểm tra danh sách và thử lại.'
      }
    }
  } finally {
    if (activeMutation === request) {
      activeMutation = undefined
      mutating.value = false
    }
  }
}

onMounted(() => loadUsers())
onDeactivated(() => {
  activeRequest?.abort()
  avatarDialog.value?.close?.()
  preview.value = null
  sessionCheck = new Promise(resolve => { resumeSession = resolve })
})

onActivated(() => {
  if (!sessionCheck) return
  sessionCheck = null
  resumeSession()
  if (!mutating.value) loadUsers(applied.value, { preserveActionMessage: true })
})

onBeforeUnmount(() => {
  resumeSession?.()
  activeRequest?.abort()
  activeMutation?.abort()
})
</script>

<template>
  <main class="workspace-main">
    <header class="page-header">
      <div>
        <h1>Quản lý user</h1>
      </div>
    </header>

    <section class="panel" aria-label="Danh sách tài khoản user">
      <form @submit.prevent="search">
        <fieldset class="search-form" :disabled="mutating">
          <div class="search-field">
            <label for="user-keyword">Từ khóa tìm user</label>
            <div class="field-icon">
              <span class="icon i-search" aria-hidden="true"></span>
              <input
                id="user-keyword"
                v-model="filters.q"
                type="search"
                maxlength="100"
                placeholder="Email hoặc tên"
                :aria-invalid="Boolean(fieldErrors.q)"
              />
            </div>
            <small v-if="fieldErrors.q" class="field-error">{{ fieldErrors.q }}</small>
          </div>

          <label>
            Trạng thái
            <select v-model="filters.status" :aria-invalid="Boolean(fieldErrors.status)">
              <option value="">Tất cả</option>
              <option value="0">Chưa kích hoạt</option>
              <option value="1">Hoạt động</option>
              <option value="2">Bị khóa</option>
            </select>
            <small v-if="fieldErrors.status" class="field-error">{{ fieldErrors.status }}</small>
          </label>

          <label class="reset-filter">
            <input v-model="filters.resetRequested" type="checkbox" />
            Đang yêu cầu reset
          </label>

          <button type="submit" class="primary">Tìm kiếm</button>
          <button
            type="button"
            :disabled="!filters.q && filters.status === '' && !filters.resetRequested && !filtered"
            @click="clearFilters"
          >
            Xóa bộ lọc
          </button>
        </fieldset>
      </form>

      <p
        v-if="actionMessage"
        :class="['banner', `banner--${actionType}`]"
        role="alert"
      >
        {{ actionMessage }}
      </p>

      <p v-if="loading" class="feedback" role="status">Đang tải dữ liệu…</p>
      <div v-else-if="errorMessage" class="feedback" role="alert">
        <p>{{ errorMessage }}</p>
        <button
          v-if="Object.keys(fieldErrors).length === 0"
          type="button"
          :disabled="mutating"
          @click="loadUsers(applied, { preserveActionMessage: true })"
        >
          Thử lại
        </button>
      </div>
      <template v-else>
        <p class="result-count" role="status">{{ total }} tài khoản</p>
        <p v-if="items.length === 0" class="feedback">
          <span class="icon i-users-round" aria-hidden="true"></span>
          {{ filtered ? 'Không tìm thấy tài khoản user khớp với bộ lọc.' : 'Chưa có tài khoản user nào.' }}
        </p>
        <div v-else class="table-scroll" tabindex="0" role="region" aria-label="Bảng quản lý tài khoản user">
          <table aria-label="Danh sách tài khoản user">
            <thead>
              <tr>
                <th scope="col">STT</th>
                <th scope="col">Avatar</th>
                <th scope="col">Email</th>
                <th scope="col">Tên</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Ngày đăng ký</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(user, index) in items" :key="user.id">
                <td data-label="STT">{{ (page - 1) * applied.perPage + index + 1 }}</td>
                <td data-label="Avatar">
                  <button v-if="avatarSrcFor(user)" type="button" class="avatar-trigger"
                    :aria-label="'Xem ảnh của ' + user.name" @click="openAvatar(user)">
                    <img :src="avatarSrcFor(user)" :alt="user.name" class="user-avatar"
                      @error="markAvatarFailed(user)" />
                  </button>
                  <span v-else class="user-avatar user-avatar--default" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                      <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v3h20v-3c0-3.33-6.67-5-10-5z" />
                    </svg>
                  </span>
                </td>
                <th scope="row" class="user-email">{{ user.email }}</th>
                <td data-label="Tên">{{ user.name }}</td>
                <td data-label="Trạng thái" class="status-cell">
                  <span :class="statusBadgeClass(user.status)">{{ STATUS_LABELS[user.status] }}</span>
                  <span v-if="user.reset_requested === 1" class="badge badge--reset">Yêu cầu reset</span>
                </td>
                <td data-label="Ngày đăng ký" class="created-cell">{{ user.created }}</td>
                <td class="row-actions">
                  <button
                    v-if="user.status === 1"
                    type="button"
                    :disabled="mutating"
                    :aria-label="`Khóa tài khoản ${user.email}`"
                    @click="runAction('lock', user)"
                  >
                    Khóa
                  </button>
                  <button
                    v-else-if="user.status === 2"
                    type="button"
                    :disabled="mutating"
                    :aria-label="`Mở khóa tài khoản ${user.email}`"
                    @click="runAction('unlock', user)"
                  >
                    Mở khóa
                  </button>
                  <button
                    v-if="user.reset_requested === 1"
                    type="button"
                    class="reset-button"
                    :disabled="mutating"
                    :aria-label="`Reset mật khẩu cho ${user.email}`"
                    @click="runAction('reset_password', user)"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    class="delete-button"
                    :disabled="mutating"
                    :aria-label="`Xóa tài khoản ${user.email}`"
                    @click="runAction('delete', user)"
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <nav class="pagination" aria-label="Phân trang user">
          <label>
            Dòng mỗi trang
            <select
              :value="applied.perPage"
              :disabled="mutating"
              @change="changePage(1, Number($event.target.value))"
            >
              <option :value="10">10</option>
              <option :value="20">20</option>
            </select>
          </label>
          <button type="button" :disabled="mutating || page <= 1" @click="changePage(page - 1)">Trước</button>
          <span>Trang {{ page }} / {{ pageCount }}</span>
          <button type="button" :disabled="mutating || page >= pageCount" @click="changePage(page + 1)">Sau</button>
        </nav>
      </template>
    </section>
    <dialog ref="avatarDialog" aria-labelledby="avatar-title" @close="preview = null"
      @click.self="avatarDialog.close()">
      <section v-if="preview">
        <header>
          <h2 id="avatar-title">Xem ảnh</h2>
          <button type="button" aria-label="Đóng ảnh" @click="avatarDialog.close()">×</button>
        </header>
        <img :src="preview.src" :alt="preview.name" />
        <button type="button" @click="avatarDialog.close()">Đóng</button>
      </section>
    </dialog>
  </main>
</template>

<style scoped>
.avatar-trigger { background: transparent; border: 0; padding: 0; cursor: zoom-in; }
dialog { border: 0; padding: 0; border-radius: 12px; margin: auto; }
dialog::backdrop { background: rgb(0 0 0 / 55%); }
dialog section { display: grid; gap: 16px; padding: 20px; }
dialog header { display: flex; align-items: center; justify-content: space-between; gap: 24px; }
dialog img { max-width: 80vw; max-height: 70vh; object-fit: contain; margin: auto; }
dialog button { justify-self: end; }
.search-field input { margin-top: 0; }
.search-form .reset-filter { flex: initial; display: flex; align-items: center; gap: 8px; min-height: 44px; }
.search-form input[type="checkbox"] { width: auto; min-height: 0; margin: 0; }
.user-avatar { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; display: block; }
.user-avatar--default { display: grid; place-items: center; background: #e9eef5; color: #7e8da4; }
.user-email { font-weight: 650; overflow-wrap: anywhere; }
.status-cell { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.badge--active { background: #dff6ee; color: var(--success); }
.badge--locked { background: #ffeded; color: var(--danger); }
.badge--pending { background: #fff0d7; color: #995203; }
.badge--reset { background: #e2eeff; color: var(--primary); }
.created-cell { white-space: nowrap; }
.row-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; white-space: nowrap; }
.reset-button { color: var(--primary); }
.delete-button { color: var(--danger); }
.pagination { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 16px 24px; }
.pagination label { display: flex; align-items: center; gap: 8px; }
.pagination select { width: auto; }
</style>
