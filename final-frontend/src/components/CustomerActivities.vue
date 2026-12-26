<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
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
let request
let clock
let pendingDeleteId = null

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
  busy.value = true
  message.value = ''
  errors.value = {}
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
      else if (method === 'POST') return back()
      else {
        pendingDeleteId = result === 'recheck' ? fields.id : null
        emit('invalidated', { customer_id })
      }
    }
    // GET checks the active user and ownership again. Never replay a rejected write.
    const renewing = history.value?.customer_id === customer_id && !history.value.csrf_token
    // A rolled-back deletion leaves both cards valid until a fresh read succeeds.
    if (!deleteRolledBack.value && (!renewing || !props.creating)) history.value = null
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
    emit('ready')
    if (pendingDeleteId !== null && data.items.some(item => item.id === pendingDeleteId)) {
      message.value = 'Lần chăm sóc vẫn còn trong lịch sử. Vui lòng kiểm tra trước khi xóa lại.'
    } else if (renewing) {
      message.value = props.creating
        ? 'Chưa lưu. Vui lòng kiểm tra nội dung và bấm Lưu lại.'
        : 'Chưa xóa. Vui lòng kiểm tra lịch sử và xác nhận xóa lại nếu cần.'
    }
    pendingDeleteId = null
  } catch (error) {
    if (signal.aborted) return
    const status = error.kind === 'http' ? error.status : null
    if (status === 403 && error.errors.reason === 'invalid_csrf') {
      message.value = 'Chưa thể cập nhật thời gian chăm sóc. Vui lòng thử lại.'
      return
    }
    if (status === 403) return emit('access-denied', error.message)
    if (status === 404 && error.errors.reason !== 'activity_missing') return emit('not-found')
    if (method === 'DELETE') history.value = null
    if (status === 422 && method === 'POST') {
      errors.value = error.errors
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

// Refresh No9's cards on a new history snapshot or a server date change.
watch([history, () => props.embedded ? now.value.slice(0, 10) : null], ([data, today]) => {
  if (props.creating || !data || data.customer_id !== props.customer_id) return
  emit('synced', {
    customer_id: data.customer_id, last_activity_at: data.last_activity_at, next_contact_at: data.next_contact_at,
    ...(props.embedded ? { today } : {}),
  })
})

watch(() => props.customer_id, () => {
  pendingDeleteId = null
  deleteRolledBack.value = false
  refresh()
}, { immediate: true })
onBeforeUnmount(() => {
  request?.abort()
  clearInterval(clock)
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
      <a v-if="history?.csrf_token && !busy && !deleteRolledBack" class="button primary" :href="'#activity-new?customer_id=' + customer_id">
        <span class="icon i-plus" aria-hidden="true"></span>Thêm chăm sóc
      </a>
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
@media (max-width: 700px) {
  .table-scroll tbody tr .content { grid-column: 1 / -1; white-space: pre-wrap; margin: 6px 0; }
  .row-note { margin-top: -10px; }
}
td button, .due { color: var(--danger); }
td button { border-color: transparent; padding-inline: 10px; }
td button:enabled:hover { color: var(--danger); background: #fff0f0; border-color: transparent; }
</style>
