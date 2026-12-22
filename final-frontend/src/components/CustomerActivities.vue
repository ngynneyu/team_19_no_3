<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../services/api.js'
import { activityTypes } from '../services/activity.js'
import ActivityForm from './ActivityForm.vue'

const props = defineProps({
  customer_id: { type: [Number, null], required: true },
  creating: Boolean,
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
    if (!props.creating) {
      emit('synced', {
        customer_id, last_activity_at: data.last_activity_at, next_contact_at: data.next_contact_at,
      })
    }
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
    <p v-if="busy && (!history || deleteRolledBack)" role="status">Đang tải lịch sử chăm sóc…</p>
    <div v-if="message" role="alert">
      {{ message }}
      <button v-if="deleteRolledBack || !history?.csrf_token" type="button" @click="refresh()">Thử lại</button>
    </div>
    <template v-if="history">
      <header>
        <div>
          <h2>{{ creating ? 'Thêm chăm sóc' : 'Lịch sử chăm sóc' }}</h2>
          <span>{{ history.code }} · {{ history.name }}</span>
        </div>
        <a v-if="!creating && !busy && !deleteRolledBack" class="primary" :href="'#activity-new?customer_id=' + customer_id">
          + Thêm chăm sóc
        </a>
      </header>
      <ActivityForm
        v-if="creating" :key="customer_id" :server-time="history.server_time" :default-time="history.defaultTime"
        :requested-at="history.requestedAt" :errors="errors" :saving="busy"
        :can-save="!!history.csrf_token"
        @save="refresh('POST', $event)" @cancel="back"
      />
      <template v-else>
        <dl v-if="showCards">
          <div>
            <dt>Lần chăm sóc gần nhất</dt>
            <dd>{{ history.last_activity_at ?? 'Chưa chăm sóc' }}</dd>
          </div>
          <div>
            <dt>Hẹn tiếp theo</dt>
            <dd :class="{ due: history.next_contact_at && history.next_contact_at <= now }">
              {{ history.next_contact_at ?? '—' }}
            </dd>
          </div>
        </dl>
        <p v-if="!history.items.length">Chưa có lịch sử chăm sóc.</p>
        <div v-else-if="!deleteRolledBack" class="scroll">
          <table aria-label="Lịch sử chăm sóc">
            <thead>
              <tr>
                <th>Thời gian</th><th>Hình thức</th><th>Nội dung</th><th>Hẹn tiếp theo</th><th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in history.items" :key="item.id">
                <td>{{ item.activity_at }}</td>
                <td>{{ activityTypes[item.activity_type - 1] }}</td>
                <td class="content">{{ item.content }}</td>
                <td>{{ item.next_contact_at ?? '—' }}</td>
                <td><button type="button" :disabled="busy" @click="remove(item)">Xóa</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.activities {
  background: white;
  padding: clamp(14px, 3vw, 28px);
  border-radius: 10px;
  border: 1px solid #e5e7eb;
  overflow-wrap: anywhere;
}
header, dl { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin: 0 0 24px; }
header { justify-content: space-between; }
h2 { font-size: 1.35rem; margin: 0 0 4px; }
span, dt { color: #475569; }
dl div { flex: 1 1 220px; background: #f5f7fb; padding: 16px; border-radius: 8px; }
dd { font-weight: 600; margin: 4px 0 0; }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
th, td { text-align: left; padding: 12px; border-bottom: 1px solid #e5e7eb; white-space: nowrap; }
th { background: #f8fafc; }
.content { white-space: pre-wrap; min-width: 12rem; }
.activities :deep(button), .activities :deep(.primary) {
  font: inherit;
  font-weight: 600;
  border: 1px solid #cbd5e1;
  padding: 8px 14px;
  color: #334155;
  background: white;
  border-radius: 6px;
  cursor: pointer;
  text-decoration: none;
}
.activities :deep(.primary) { color: white; background: #1d4ed8; border-color: #1d4ed8; }
.activities :deep(button:disabled) { opacity: .6; cursor: wait; }
.activities td button, .due, [role="alert"] { color: #b91c1c; }
[role="alert"] { margin-bottom: 16px; }
</style>
