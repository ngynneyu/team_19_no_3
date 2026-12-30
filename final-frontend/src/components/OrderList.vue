<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import OrderDateInput from './OrderDateInput.vue'
import { formatOrderDate, parseOrderDate, orderErrorStatus, orderFilterErrors, paymentStatusLabels, validOrderPage } from '../services/order.js'
import { api } from '../services/api.js'

const props = defineProps({
  debtOnly: Boolean,
  sessionMarker: { type: String, required: true },
  retryVersion: { type: Number, default: 0 },
})
const emit = defineEmits(['access-denied', 'session-changed', 'session-confirmed', 'invalid-session', 'session-unavailable', 'recheck-session'])
const blank = () => ({ customer: '', product: '', payment_status: [], order_date_from: '', order_date_to: '' })
const initial = () => ({ ...blank(), payment_status: props.debtOnly ? ['1', '2'] : [] })
const draft = ref(initial())
const applied = ref({ ...initial(), page: 1, per_page: 10 })
const result = ref(null)
const pages = computed(() => Math.max(1, Math.ceil((result.value?.total ?? 0) / applied.value.per_page)))
const loading = ref(true)
const deleting = ref(false)
const fieldErrors = ref({})
const loadError = ref('')
const notice = ref('')
const money = new Intl.NumberFormat('vi-VN')
const format = value => money.format(BigInt(value)) + ' đ'
// Older customers may have a whitespace-only name, including a Unicode BOM.
const customerLabel = order => order.customer_name.trim() || order.customer_code
let activeRead
let activeDelete
let sessionCheck
let resumeSession
let reloadOnResume = false
let lastRetryVersion = props.retryVersion

function denied(error, method) {
  const reason = error.errors?.reason
  if (method === 'GET') {
    // Only a parsed API error counts. HTML and interrupted responses can also carry 403.
    if (error.kind !== 'http' || error.status !== 403) return false
  } else if (orderErrorStatus(error) !== 403 || !['session_required', 'wrong_role'].includes(reason)) {
    return false
  }
  result.value = null
  emit('access-denied', reason === 'wrong_role'
    ? 'Vui lòng đăng nhập bằng tài khoản User.' : 'Vui lòng đăng nhập lại.', reason)
  return true
}

function validMarker(value) {
  return typeof value === 'string' && /^[0-9a-f]{32}$/i.test(value)
}

// Keep the query off screen until App verifies the same session. A new login
// destroys this instance instead of replaying the previous user's filters.
function pauseUntilVerified() {
  reloadOnResume = true
  emit('session-unavailable')
}

// The response and the header may both belong to a login that ended in flight.
async function confirmOrderSession(signal) {
  let account
  try {
    const response = await api.getSession({ signal })
    account = response.data
  } catch (error) {
    if (signal.aborted) return false
    if (error.kind === 'http' && error.status === 401) {
      emit('access-denied', 'Vui lòng đăng nhập lại.', 'session_required')
    } else {
      pauseUntilVerified()
    }
    return false
  }
  if (signal.aborted) return false
  if (account?.role === 'admin') {
    emit('access-denied', 'Vui lòng đăng nhập bằng tài khoản User.', 'wrong_role')
  } else if (account?.role !== 'user' || !validMarker(account.session_marker)) {
    pauseUntilVerified()
  } else if (account.session_marker !== props.sessionMarker) {
    emit('session-changed')
  } else {
    return true
  }
  return false
}

async function load(query = applied.value) {
  if (!validMarker(props.sessionMarker)) {
    emit('invalid-session')
    return
  }
  activeRead?.abort()
  const request = new AbortController()
  activeRead = request
  applied.value = query
  loading.value = true
  result.value = null
  loadError.value = ''
  fieldErrors.value = {}
  try {
    const { data } = await api.searchOrders({ ...query, signal: request.signal })
    if (request.signal.aborted) return
    // A cookie switch can happen without focus or storage events.
    if (!validMarker(data?.session_marker)) return pauseUntilVerified()
    if (data.session_marker !== props.sessionMarker) {
      emit('session-changed')
      return
    }
    if (!validOrderPage(data, query)) throw new Error('Invalid order list')
    if (!await confirmOrderSession(request.signal) || request.signal.aborted) return
    applied.value = { ...query, page: data.page }
    result.value = data
    emit('session-confirmed')
  } catch (error) {
    if (request.signal.aborted || denied(error, 'GET')) return
    if (orderErrorStatus(error) === 422) {
      fieldErrors.value = error.errors
      loadError.value = 'Vui lòng kiểm tra bộ lọc.'
    } else {
      loadError.value = 'Không tải được danh sách đơn hàng.'
    }
    // Failed responses have no trusted marker. Hide the form and any receipt until verified.
    emit('recheck-session')
  } finally {
    if (activeRead === request) {
      activeRead = undefined
      loading.value = false
    }
  }
}

function search() {
  if (deleting.value) return
  const filters = { ...draft.value,
    order_date_from: parseOrderDate(draft.value.order_date_from),
    order_date_to: parseOrderDate(draft.value.order_date_to),
  }
  fieldErrors.value = orderFilterErrors(filters)
  if (Object.keys(fieldErrors.value).length) return
  notice.value = ''
  const { customer, product, payment_status } = draft.value
  return load({ ...filters, customer: customer.trim(), product: product.trim(),
    payment_status: [...payment_status], page: 1, per_page: applied.value.per_page })
}

function clearFilters() {
  draft.value = blank()
  return search()
}

function changePage(page, size = applied.value.per_page) {
  if (deleting.value || page < 1 || page > pages.value || ![10, 20].includes(size)) return
  notice.value = ''
  return load({ ...applied.value, page, per_page: size })
}

// KeepAlive can pause a delete more than once. A different login aborts the request.
async function waitForSession(signal) {
  while (sessionCheck && !signal.aborted) await sessionCheck
}

async function remove(order) {
  if (deleting.value || loading.value
    || !window.confirm(`Bạn có chắc chắn muốn xóa đơn hàng ${order.order_code} – ${customerLabel(order)}?`)) return
  const request = new AbortController()
  const { signal } = request
  activeDelete = request
  deleting.value = true
  notice.value = ''
  let sent = false
  try {
    const { data } = await api.getCsrfToken({ signal })
    if (sessionCheck) await waitForSession(signal)
    if (signal.aborted) return
    if (typeof data?.csrf_token !== 'string' || !data.csrf_token.trim()) throw new Error('Missing CSRF token')
    sent = true
    const response = await api.deleteOrder(order.id, {
      csrfToken: data.csrf_token, signal, sessionMarker: props.sessionMarker,
    })
    if (sessionCheck) await waitForSession(signal)
    if (signal.aborted) return
    if (response.code !== 200 || response.status !== 200 || response.data !== null) throw new Error('Invalid receipt')
    notice.value = `Đã xóa đơn hàng ${order.order_code}.`
  } catch (error) {
    if (sessionCheck) await waitForSession(signal)
    if (signal.aborted || denied(error, 'DELETE')) return
    const status = orderErrorStatus(error)
    if (status === 409 && error.errors?.reason === 'session_changed') {
      result.value = null
      emit('session-changed')
      return
    }
    if (!sent || (status === 403 && error.errors?.reason === 'invalid_csrf')) {
      // The cookie may have changed while the CSRF response was in flight.
      // KeepAlive restores this list only if the original session is confirmed.
      notice.value = sent ? 'Mã xác thực đã hết hạn. Vui lòng xác nhận xóa lại.'
        : 'Chưa thể xóa đơn hàng. Vui lòng thử lại.'
      emit('recheck-session')
      return
    }
    if (status === 422) {
      notice.value = error.errors?.id || 'Chưa thể xóa đơn hàng. Vui lòng thử lại.'
      return
    }
    notice.value = status === 404 ? 'Không tìm thấy đơn hàng.'
      : `Chưa xác nhận được kết quả xóa ${order.order_code}. Vui lòng kiểm tra lại danh sách.`
  } finally {
    if (activeDelete === request) {
      activeDelete = undefined
      deleting.value = false
    }
  }
  // Only GET is retried, including after an ambiguous DELETE.
  await load()
}

onMounted(() => load())

onDeactivated(() => {
  sessionCheck = new Promise(resolve => { resumeSession = resolve })
  if (activeRead) {
    reloadOnResume = true
    activeRead.abort()
  }
})

onActivated(() => {
  if (!sessionCheck) return
  sessionCheck = null
  resumeSession()
  // KeepAlive only resumes the same login. Consume each click once, even if GET fails again.
  const retryFailedRead = loadError.value && props.retryVersion !== lastRetryVersion
  lastRetryVersion = props.retryVersion
  if (reloadOnResume || retryFailedRead) {
    reloadOnResume = false
    load()
  }
})

onBeforeUnmount(() => {
  resumeSession?.()
  activeRead?.abort()
  activeDelete?.abort()
  activeRead = activeDelete = undefined
})
</script>

<template>
  <main class="workspace-main">
    <header class="page-header">
      <h1>Đơn hàng</h1>
      <a class="button primary" href="#orders/new">Tạo đơn hàng</a>
    </header>
    <section class="panel" aria-label="Tra cứu đơn hàng">
      <form class="search-form" @submit.prevent="search">
        <label>
          Khách hàng
          <input v-model="draft.customer" type="search" placeholder="Mã hoặc tên khách hàng"
            :aria-invalid="!!fieldErrors.customer" />
          <small v-if="fieldErrors.customer" class="error">{{ fieldErrors.customer }}</small>
        </label>
        <label>
          Sản phẩm
          <input v-model="draft.product" type="search" placeholder="Tên sản phẩm"
            :aria-invalid="!!fieldErrors.product" />
          <small v-if="fieldErrors.product" class="error">{{ fieldErrors.product }}</small>
        </label>
        <div>
          <label for="order_date_from">Ngày đặt từ</label>
          <OrderDateInput id="order_date_from" v-model="draft.order_date_from" label="Ngày đặt từ" :invalid="!!fieldErrors.order_date_from" />
          <small v-if="fieldErrors.order_date_from" class="error">{{ fieldErrors.order_date_from }}</small>
        </div>
        <div>
          <label for="order_date_to">Ngày đặt đến</label>
          <OrderDateInput id="order_date_to" v-model="draft.order_date_to" label="Ngày đặt đến" :invalid="!!fieldErrors.order_date_to" />
          <small v-if="fieldErrors.order_date_to" class="error">{{ fieldErrors.order_date_to }}</small>
        </div>
        <fieldset>
          <legend>Trạng thái thanh toán</legend>
          <div class="choices">
            <label v-for="(label, status) in paymentStatusLabels" :key="status">
              <input v-model="draft.payment_status" type="checkbox" :value="status" />
              {{ label }}
            </label>
          </div>
          <small v-if="fieldErrors.payment_status" class="error">{{ fieldErrors.payment_status }}</small>
        </fieldset>
        <div class="actions">
          <button type="button" :disabled="deleting" @click="clearFilters">Bỏ lọc</button>
          <button class="primary" :disabled="deleting">
            <span class="icon i-search" aria-hidden="true"></span>Tìm kiếm
          </button>
        </div>
      </form>

      <p v-if="notice && !loading" class="notice" role="status">{{ notice }}</p>
      <p v-if="loading" class="feedback" role="status">Đang tải đơn hàng…</p>
      <div v-else-if="loadError" class="feedback" role="alert">
        <p>{{ fieldErrors.page || fieldErrors.per_page || loadError }}</p>
        <button type="button" @click="load()">Thử lại</button>
      </div>
      <template v-else-if="result">
        <p class="result-count" role="status">Số đơn hàng tìm thấy: <strong>{{ result.total }}</strong></p>
        <dl class="order-totals" aria-label="Tổng toàn bộ kết quả">
          <div><dt>Tổng thành tiền (không tính đơn Đã hủy)</dt><dd>{{ format(result.totals.revenue) }}</dd></div>
          <div><dt>Đã thu</dt><dd>{{ format(result.totals.paid) }}</dd></div>
          <div><dt>Còn phải thu</dt><dd>{{ format(result.totals.outstanding) }}</dd></div>
        </dl>
        <p v-if="!result.total" class="feedback">
          <span class="icon i-shopping-bag" aria-hidden="true"></span>
          Không tìm thấy đơn hàng.
        </p>
        <div v-else class="table-scroll" tabindex="0" role="region" aria-label="Danh sách đơn hàng">
          <table>
            <thead>
              <tr>
                <th>STT</th>
                <th>Mã đơn</th>
                <th>Ngày đặt</th>
                <th>Khách hàng</th>
                <th>Sản phẩm</th>
                <th class="number">SL</th>
                <th class="number">Thành tiền</th>
                <th class="number">Đã thanh toán</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(order, index) in result.items" :key="order.id">
                <td class="row-index" data-label="STT">{{ (result.page - 1) * result.per_page + index + 1 }}</td>
                <td class="row-title"><a :href="`#orders/edit?id=${order.id}`" title="Sửa đơn hàng">{{ order.order_code }}</a></td>
                <td class="row-note">{{ formatOrderDate(order.order_date) }}</td>
                <td data-label="Khách hàng">
                  <a :href="`#customer?id=${order.customer_id}`" :title="order.customer_code">{{ customerLabel(order) }}</a>
                </td>
                <td data-label="Sản phẩm">{{ order.product_name.trim() || 'Chưa có tên sản phẩm' }}</td>
                <td data-label="Số lượng" class="number">{{ order.quantity }}</td>
                <td data-label="Thành tiền" class="number">{{ format(order.total_amount) }}</td>
                <td data-label="Đã thanh toán" class="number">{{ format(order.paid_amount) }}</td>
                <td class="row-status"><span class="badge" :data-status="order.payment_status">{{ paymentStatusLabels[order.payment_status] }}</span></td>
                <td class="row-actions">
                  <a :href="`#orders/edit?id=${order.id}`">Sửa</a>
                  <button type="button" :disabled="deleting" @click="remove(order)">Xóa</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="pagination">
          <label>Dòng mỗi trang
            <select :value="result.per_page" :disabled="deleting" @change="changePage(1, Number($event.target.value))">
              <option>10</option>
              <option>20</option>
            </select>
          </label>
          <button :disabled="deleting || result.page === 1" @click="changePage(result.page - 1)">Trước</button>
          <span>Trang {{ result.page }} / {{ pages }}</span>
          <button :disabled="deleting || result.page >= pages" @click="changePage(result.page + 1)">Sau</button>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.search-form {
  display: grid;
  grid-template-columns: 1.25fr 1.25fr 1fr 1fr;
  align-items: start;
  gap: 18px 14px;
}
fieldset { grid-column: 1 / 4; }
.choices, .choices label, .actions, .pagination, .pagination label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.choices { flex-wrap: wrap; gap: 4px 18px; margin-top: 6px; }
.choices label { min-height: 30px; font-weight: 500; cursor: pointer; }
.search-form .choices input[type="checkbox"] {
  width: 17px;
  height: 17px;
  min-height: 0;
  margin: 0;
  accent-color: var(--primary);
}
.actions { align-self: end; justify-content: flex-end; white-space: nowrap; }
.notice { margin: 0 24px 16px; padding: 10px 14px; background: var(--accent); border-radius: 8px; }
.order-totals {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr;
  gap: 12px;
  padding: 0 24px 22px;
}
.order-totals div { min-width: 0; }
.order-totals dt { color: var(--muted); font-size: .88rem; }
.order-totals dd { font-weight: 750; font-size: 1.15rem; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.order-totals div:nth-child(2) dd { color: var(--success); }
.row-title { font-weight: 700; }
.row-actions button { border: 0; min-height: 36px; padding: 6px 8px; margin-left: 6px; color: var(--danger); }
.pagination { flex-wrap: wrap; justify-content: flex-end; padding: 16px 24px; }
.pagination label { margin-right: auto; }
.pagination select { width: auto; margin: 0; }
@media (min-width: 701px) {
  td, th { padding: 12px 9px; }
  td:first-child, th:first-child { padding-left: 24px; }
  td[data-label="Sản phẩm"], td[data-label="Khách hàng"] {
    min-width: 100px; max-width: 240px; white-space: normal; overflow-wrap: anywhere;
  }
}
@media (max-width: 1120px) {
  .search-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  fieldset, .actions { grid-column: 1 / -1; }
}
@media (max-width: 700px) {
  .search-form { gap: 12px; }
  .search-form > label:nth-child(-n+2) { grid-column: 1 / -1; }
  .order-totals { grid-template-columns: 1fr 1fr; padding-inline: 16px; }
  .order-totals div:first-child, .row-actions { grid-column: 1 / -1; }
  .row-title { grid-row: 1; }
  .row-actions { text-align: right; }
  .pagination { justify-content: center; padding: 16px; }
  .pagination label { justify-content: space-between; width: 100%; }
}
@media (max-width: 390px) {
  .search-form { grid-template-columns: minmax(0, 1fr); }
}
</style>
