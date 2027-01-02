<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../services/api.js'
import { activityTypes } from '../services/activity.js'
import ActivityForm from './ActivityForm.vue'

const props = defineProps({
  customer_id: { type: [Number, null], required: true },
  creating: Boolean,
  embedded: Boolean,
  showCards: { type: Boolean, default: true },
})
const emit = defineEmits(['access-denied', 'not-found', 'ready', 'invalidated', 'synced'])
const endpoint = 'customer_activity.php'
const history = ref(null)
const now = ref('')
const errors = ref({})
const message = ref('')
const busy = ref(false)
const deleteRolledBack = ref(false)
const saveReloadPending = ref(false)
const popupOpen = ref(false)
const popupKey = ref(0)
const popupClock = ref(null)
const popupLoading = ref(false)
const popupMessage = ref('')
const popupUnconfirmed = ref(false)
const triggerRef = ref(null)
const dialogRef = ref(null)
let request
let popupRequest
let clock
let pendingDeleteId = null
let backdropDown = false

function setBodyScrollLocked(locked) {
  if (typeof document === 'undefined' || !document.body) return
  document.body.style.overflow = locked ? 'hidden' : ''
}

function focusableInDialog() {
  const el = dialogRef.value
  if (!el || typeof el.querySelectorAll !== 'function') return []
  return Array.from(el.querySelectorAll(
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
  )).filter(node => node.offsetParent !== null || (typeof document !== 'undefined' && node === document.activeElement))
}

function focusPopupInitial() {
  nextTick(() => {
    if (!popupOpen.value) return
    const firstField = dialogRef.value?.querySelector?.('#activity-type')
    if (firstField && typeof firstField.focus === 'function') {
      firstField.focus()
    } else if (dialogRef.value && typeof dialogRef.value.focus === 'function') {
      dialogRef.value.focus()
    }
  })
}

function serverStamp(time) {
  const stamp = typeof time === 'string' ? Date.parse(time.replace(' ', 'T') + 'Z') : NaN
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 19).replace('T', ' ') !== time) {
    throw new Error('Invalid server_time')
  }
  return stamp
}

function startClock(time) {
  // Advance the server's local wall clock without using the browser's timezone.
  const stamp = serverStamp(time)
  clearInterval(clock)
  const receivedAt = performance.now()
  now.value = time
  clock = setInterval(() => {
    now.value = new Date(stamp + (performance.now() - receivedAt)).toISOString().slice(0, 19).replace('T', ' ')
  }, 1000)
}

function back() {
  window.location.hash = '#customer?id=' + props.customer_id
}

async function loadPopupClock() {
  if (!popupOpen.value || !history.value?.csrf_token) return
  popupRequest?.abort()
  const controller = new AbortController()
  popupRequest = controller
  const { signal } = controller
  const customer_id = props.customer_id
  popupLoading.value = true
  popupMessage.value = ''
  popupUnconfirmed.value = false
  popupClock.value = null
  errors.value = {}
  const started = performance.now()
  try {
    const sample = await api.request(endpoint, {
      query: { clock_only: 1 }, csrfToken: history.value.csrf_token, signal,
    })
    if (signal.aborted || !popupOpen.value || customer_id !== props.customer_id) return
    const serverTime = sample?.data?.server_time
    serverStamp(serverTime)
    popupClock.value = { serverTime, defaultTime: serverTime, requestedAt: started }
    if (performance.now() - started >= 1000) {
      popupMessage.value = 'Kết nối chậm. Vui lòng kiểm tra thời gian chăm sóc trước khi lưu.'
    }
  } catch (error) {
    if (signal.aborted || !popupOpen.value || customer_id !== props.customer_id) return
    const status = error.kind === 'http' ? error.status : null
    if (status === 403 && error.errors.reason === 'invalid_csrf') {
      history.value.csrf_token = null
      await refresh('GET')
      return
    }
    if (status === 403) {
      closePopup(true)
      return emit('access-denied', error.message)
    }
    popupMessage.value = 'Chưa thể cập nhật thời gian chăm sóc. Vui lòng thử lại.'
  } finally {
    if (popupRequest === controller) popupLoading.value = false
  }
}

function openPopup() {
  if (!props.embedded || busy.value || !history.value?.csrf_token || deleteRolledBack.value) return
  popupOpen.value = true
  popupKey.value += 1
  popupMessage.value = ''
  popupUnconfirmed.value = false
  errors.value = {}
  message.value = ''
  backdropDown = false
  setBodyScrollLocked(true)
  nextTick(() => dialogRef.value?.focus?.())
  loadPopupClock()
}

function closePopup(force = false) {
  if (!popupOpen.value) return
  if (busy.value && !force) return
  popupRequest?.abort()
  popupLoading.value = false
  popupOpen.value = false
  popupClock.value = null
  popupMessage.value = ''
  popupUnconfirmed.value = false
  errors.value = {}
  backdropDown = false
  setBodyScrollLocked(false)
  if (!force) nextTick(() => triggerRef.value?.focus?.())
}

function onBackdropMouseDown() {
  backdropDown = true
}

function onBackdropClick() {
  if (backdropDown) closePopup()
  backdropDown = false
}

function onDialogKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closePopup()
    return
  }
  if (event.key !== 'Tab') return
  const focusables = focusableInDialog()
  if (!focusables.length) {
    event.preventDefault()
    return
  }
  const active = typeof document !== 'undefined' ? document.activeElement : null
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (event.shiftKey) {
    if (active === first || active === dialogRef.value) {
      event.preventDefault()
      last.focus()
    }
  } else if (active === last) {
    event.preventDefault()
    first.focus()
  }
}

function recheckFromPopup() {
  if (busy.value) return
  closePopup(true)
  emit('invalidated', { customer_id: props.customer_id })
  refresh('GET')
  nextTick(() => triggerRef.value?.focus?.())
}

async function writeActivity(method, json, signal) {
  try {
    await api.request(endpoint, { method, json, csrfToken: history.value.csrf_token, signal })
    return 'saved'
  } catch (error) {
    if (error.kind === 'http' && error.status === 403 && error.errors.reason === 'invalid_csrf') {
      return 'renew'
    }
    if (method === 'DELETE' && error.kind === 'http' && error.status === 500) return 'rollback'
    // A lost response can hide a committed DELETE. Reconcile with GET, never replay it.
    if (method === 'DELETE' && (error.kind === 'network' || error.kind === 'invalid-response' ||
      (error.kind === 'http' && error.status === 404 && error.errors.reason === 'activity_missing'))) {
      return 'recheck'
    }
    throw error
  }
}

async function refresh(method = 'GET', fields = {}) {
  request?.abort()
  const controller = new AbortController()
  request = controller
  const { signal } = controller
  const customer_id = props.customer_id
  if (!customer_id) return emit('not-found')
  const inPopup = props.embedded && popupOpen.value
  const inForm = props.creating || inPopup
  busy.value = true
  message.value = ''
  errors.value = {}
  if (inPopup) {
    popupMessage.value = ''
    popupUnconfirmed.value = false
  }
  try {
    if (method !== 'GET') {
      const result = await writeActivity(method, { customer_id, ...fields }, signal)
      if (signal.aborted) return
      if (result === 'rollback') {
        // Both cards are still valid. Retry only the read, never the DELETE.
        deleteRolledBack.value = true
        message.value = 'Chưa xóa được lần chăm sóc. Vui lòng tải lại lịch sử.'
        return
      }
      if (result === 'renew') history.value.csrf_token = null
      else if (method === 'POST') {
        if (!inPopup) return back()
        popupRequest?.abort()
        popupLoading.value = false
        popupOpen.value = false
        popupClock.value = null
        popupMessage.value = ''
        popupUnconfirmed.value = false
        backdropDown = false
        setBodyScrollLocked(false)
        saveReloadPending.value = true
        emit('invalidated', { customer_id })
      } else {
        pendingDeleteId = result === 'recheck' ? fields.id : null
        emit('invalidated', { customer_id })
      }
    }
    // GET checks the active user and ownership again. Never replay a rejected write.
    const renewing = history.value?.customer_id === customer_id && !history.value.csrf_token
    // A rolled-back deletion leaves both cards valid until a fresh read succeeds.
    if (!deleteRolledBack.value && (!renewing || !inForm)) history.value = null
    const read = () => api.request(endpoint, { query: { customer_id }, signal })
    let requestedAt = performance.now()
    let data = (await read()).data
    if (signal.aborted) return
    // A slow GET cannot distinguish server processing from delivery delay.
    // Refresh the snapshot once at PHP's one-second precision. Never repeat a write.
    const retried = performance.now() - requestedAt >= 1000
    if (retried) {
      requestedAt = performance.now()
      data = (await read()).data
    }
    if (signal.aborted) return
    if (data?.customer_id !== customer_id || !Array.isArray(data.items) || !data.csrf_token) {
      throw new Error('Invalid activity response')
    }
    let defaultTime = data.server_time
    if (props.creating && !renewing && retried && performance.now() - requestedAt >= 1000) {
      // Both history reads were slow. Do not add processing time to the form default.
      const started = performance.now()
      const sample = await api.request(endpoint, {
        query: { clock_only: 1 }, csrfToken: data.csrf_token, signal,
      })
      if (signal.aborted) return
      defaultTime = sample.data.server_time
      serverStamp(defaultTime)
      if (performance.now() - started >= 1000) {
        message.value = 'Kết nối chậm. Vui lòng kiểm tra thời gian chăm sóc trước khi lưu.'
      }
    }
    startClock(data.server_time)
    history.value = { ...data, requestedAt, defaultTime }
    deleteRolledBack.value = false
    const wasSaveReload = saveReloadPending.value
    saveReloadPending.value = false
    emit('ready')
    if (wasSaveReload) {
      nextTick(() => triggerRef.value?.focus?.())
    }
    if (pendingDeleteId !== null && data.items.some(item => item.id === pendingDeleteId)) {
      message.value = 'Lần chăm sóc vẫn còn trong lịch sử. Vui lòng kiểm tra trước khi xóa lại.'
    } else if (renewing) {
      if (popupOpen.value) {
        if (!popupClock.value) {
          popupClock.value = { serverTime: data.server_time, defaultTime, requestedAt }
        } else {
          popupMessage.value = 'Chưa lưu. Vui lòng kiểm tra nội dung và bấm Lưu lại.'
        }
      } else {
        message.value = props.creating
          ? 'Chưa lưu. Vui lòng kiểm tra nội dung và bấm Lưu lại.'
          : 'Chưa xóa. Vui lòng kiểm tra lịch sử và xác nhận xóa lại nếu cần.'
      }
    }
    pendingDeleteId = null
  } catch (error) {
    if (signal.aborted) return
    const status = error.kind === 'http' ? error.status : null
    if (status === 403 && error.errors.reason === 'invalid_csrf') {
      if (popupOpen.value) popupMessage.value = 'Chưa thể cập nhật thời gian chăm sóc. Vui lòng thử lại.'
      else message.value = 'Chưa thể cập nhật thời gian chăm sóc. Vui lòng thử lại.'
      return
    }
    if (status === 403) {
      if (popupOpen.value) closePopup(true)
      return emit('access-denied', error.message)
    }
    if (status === 404 && error.errors.reason !== 'activity_missing') {
      if (popupOpen.value) closePopup(true)
      return emit('not-found')
    }
    if (method === 'DELETE') history.value = null
    if (status === 422 && method === 'POST') {
      errors.value = error.errors
    } else if (saveReloadPending.value) {
      message.value = 'Đã lưu lần chăm sóc nhưng chưa thể tải lại lịch sử. Vui lòng bấm Thử lại để cập nhật.'
    } else if (popupOpen.value) {
      if (history.value?.csrf_token && method === 'POST') {
        popupUnconfirmed.value = true
        popupMessage.value = 'Chưa xác nhận được kết quả lưu. Hãy kiểm tra lịch sử trước khi thử lại.'
      } else {
        popupMessage.value = 'Chưa thể cập nhật lịch sử chăm sóc.'
      }
    } else {
      message.value = history.value?.csrf_token && method === 'POST'
        ? 'Chưa xác nhận được kết quả lưu. Hãy kiểm tra lịch sử trước khi thử lại.'
        : 'Chưa thể cập nhật lịch sử chăm sóc.'
    }
  } finally {
    if (!signal.aborted) busy.value = false
  }
}

function remove(item) {
  const label = activityTypes[item.activity_type - 1]
  if (window.confirm(`Bạn có chắc chắn muốn xóa lần chăm sóc ${item.activity_at} (${label})?`)) {
    refresh('DELETE', { id: item.id })
  }
}

watch([popupOpen, popupLoading, popupClock], ([open, loading, currentClock]) => {
  if (open && !loading && currentClock) focusPopupInitial()
}, { flush: 'post' })

// Refresh No9's cards on a new history snapshot or a server date change.
watch([history, () => props.embedded ? now.value.slice(0, 10) : null], ([data, today]) => {
  if (props.creating || !data || data.customer_id !== props.customer_id) return
  emit('synced', {
    customer_id: data.customer_id, last_activity_at: data.last_activity_at, next_contact_at: data.next_contact_at,
    ...(props.embedded ? { today } : {}),
  })
})

watch(() => props.customer_id, () => {
  closePopup(true)
  pendingDeleteId = null
  deleteRolledBack.value = false
  saveReloadPending.value = false
  refresh()
}, { immediate: true })
onBeforeUnmount(() => {
  request?.abort()
  popupRequest?.abort()
  clearInterval(clock)
  setBodyScrollLocked(false)
})
</script>

<template>
  <section class="activities" aria-label="Chăm sóc khách hàng">
    <a v-if="!embedded" class="back-link" :href="creating ? '#customer?id=' + customer_id : '#customers'">
      <span class="icon i-arrow-left" aria-hidden="true"></span>
      {{ creating ? 'Lịch sử chăm sóc' : 'Danh sách khách hàng' }}
    </a>
    <p v-if="busy && (!history || deleteRolledBack)" class="feedback" role="status">Đang tải lịch sử chăm sóc…</p>
    <div v-if="message" class="banner banner--error" role="alert">
      {{ message }}
      <button v-if="deleteRolledBack || !history?.csrf_token" type="button" @click="refresh()">Thử lại</button>
    </div>
    <header v-if="embedded" class="page-header">
      <h2>Lịch sử chăm sóc</h2>
      <button
        v-if="history?.csrf_token && (!busy || popupOpen) && !deleteRolledBack"
        ref="triggerRef"
        type="button"
        class="button primary"
        :disabled="busy"
        @click="openPopup"
      >
        <span class="icon i-plus" aria-hidden="true"></span>Thêm chăm sóc
      </button>
    </header>
    <template v-if="history">
      <header v-if="!embedded" class="page-header">
        <div>
          <h1>{{ creating ? 'Thêm chăm sóc' : 'Lịch sử chăm sóc' }}</h1>
          <p>{{ history.code }} · {{ history.name }}</p>
        </div>
        <div v-if="!creating && !busy && !deleteRolledBack" class="activity-actions">
          <a class="button" :href="'#customers/edit?id=' + customer_id">Sửa khách hàng</a>
          <a class="button primary" :href="'#activity-new?customer_id=' + customer_id">
            <span class="icon i-plus" aria-hidden="true"></span>Thêm chăm sóc
          </a>
        </div>
      </header>
      <ActivityForm
        v-if="creating" :key="customer_id" :server-time="history.server_time" :default-time="history.defaultTime"
        :requested-at="history.requestedAt" :errors="errors" :saving="busy"
        :can-save="!!history.csrf_token"
        @save="refresh('POST', $event)" @cancel="back"
      />
      <template v-else>
        <dl v-if="showCards">
          <div class="panel">
            <dt><span class="icon i-clock-3" aria-hidden="true"></span>Lần chăm sóc gần nhất</dt>
            <dd>{{ history.last_activity_at ?? 'Chưa chăm sóc' }}</dd>
          </div>
          <div class="panel">
            <dt><span class="icon i-calendar-clock" aria-hidden="true"></span>Hẹn tiếp theo</dt>
            <dd :class="{ due: history.next_contact_at && history.next_contact_at <= now }">
              {{ history.next_contact_at ?? '—' }}
            </dd>
          </div>
        </dl>
        <p v-if="!history.items.length" class="panel feedback">Chưa có lịch sử chăm sóc.</p>
        <div v-else-if="!deleteRolledBack" class="panel table-scroll" tabindex="0" role="region" aria-label="Các lần chăm sóc">
          <table aria-label="Lịch sử chăm sóc">
            <thead>
              <tr>
                <th>Thời gian</th><th>Hình thức</th><th>Nội dung</th><th>Hẹn tiếp theo</th><th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in history.items" :key="item.id">
                <td class="row-title">{{ item.activity_at }}</td>
                <td class="row-note">{{ activityTypes[item.activity_type - 1] }}</td>
                <td class="content">{{ item.content }}</td>
                <td data-label="Hẹn tiếp theo">{{ item.next_contact_at ?? '—' }}</td>
                <td class="row-status">
                  <button type="button" :disabled="busy" @click="remove(item)">
                    <span class="icon i-trash-2" aria-hidden="true"></span>Xóa
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
    <div
      v-if="embedded && popupOpen"
      class="modal-backdrop"
      @mousedown.self="onBackdropMouseDown"
      @click.self="onBackdropClick"
      @keydown="onDialogKeydown"
    >
      <div
        ref="dialogRef"
        class="modal-dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="activity-popup-title"
        tabindex="-1"
      >
        <header class="modal-header">
          <div>
            <h3 id="activity-popup-title">Thêm chăm sóc</h3>
            <p v-if="history">{{ history.code }} · {{ history.name }}</p>
          </div>
          <button
            type="button"
            class="icon-button"
            aria-label="Đóng"
            :disabled="busy"
            @click="closePopup()"
          >
            <span class="icon i-x" aria-hidden="true"></span>
          </button>
        </header>
        <div v-if="popupMessage" class="banner banner--error modal-banner" role="alert">
          <span>{{ popupMessage }}</span>
          <button v-if="!popupClock && !popupLoading" type="button" :disabled="busy" @click="loadPopupClock">Thử lại</button>
          <button v-else-if="popupUnconfirmed" type="button" :disabled="busy" @click="recheckFromPopup">Kiểm tra lịch sử</button>
          <button v-else-if="!history?.csrf_token" type="button" :disabled="busy" @click="refresh()">Thử lại</button>
        </div>
        <p v-if="popupLoading" class="feedback" role="status">Đang chuẩn bị biểu mẫu…</p>
        <ActivityForm
          v-else-if="popupClock && history"
          :key="popupKey"
          :server-time="popupClock.serverTime"
          :default-time="popupClock.defaultTime"
          :requested-at="popupClock.requestedAt"
          :errors="errors"
          :saving="busy"
          :can-save="!!history.csrf_token"
          @save="refresh('POST', $event)"
          @cancel="closePopup()"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.activity-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.activities { overflow-wrap: anywhere; }
.banner { margin-bottom: 18px; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 255px), 1fr)); gap: 16px; margin-bottom: 22px; }
dl div { padding: 20px 22px; }
dt { display: flex; align-items: center; gap: 9px; color: var(--muted); font-size: .9rem; }
dt .icon { color: var(--primary); }
dd { margin-top: 8px; font-size: 1.1rem; font-weight: 700; }
.table-scroll { border-radius: var(--radius); }
.content { white-space: pre-wrap; min-width: 13rem; }
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(15, 23, 42, .48);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  overflow-y: auto;
}
.modal-dialog {
  width: min(100%, 640px);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  box-shadow: 0 20px 48px rgba(15, 23, 42, .22);
}
.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 0;
}
.modal-header p { color: var(--muted); font-size: .9rem; margin-top: 4px; }
.modal-banner { margin: 16px 24px 0; }
.modal-dialog :deep(form.panel) {
  border: 0;
  box-shadow: none;
  border-radius: 0 0 var(--radius) var(--radius);
}
@media (max-width: 700px) {
  .table-scroll tbody tr .content { grid-column: 1 / -1; white-space: pre-wrap; margin: 6px 0; }
  .row-note { margin-top: -10px; }
}
@media (max-width: 420px) {
  .modal-backdrop { padding: 8px; }
  .modal-dialog { max-height: calc(100dvh - 16px); }
  .modal-header { padding: 14px 14px 0; }
  .modal-banner { margin: 12px 14px 0; }
  .modal-dialog :deep(form.panel-body) { padding: 14px; }
}
td button, .due { color: var(--danger); }
td button { border-color: transparent; padding-inline: 10px; }
td button:enabled:hover { color: var(--danger); background: #fff0f0; border-color: transparent; }
</style>
