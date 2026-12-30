<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ApiError, api } from '../services/api.js'
import { formatOrderDate } from '../services/order.js'
import { activityTypes } from '../services/activity.js'
import { validReminders, money, untilMidnight } from '../services/reminders.js'

const props = defineProps({ sessionMarker: String })
const emit = defineEmits(['access-denied', 'session-changed'])
const data = ref(null)
const loading = ref(true)
const counts = new Intl.NumberFormat('vi-VN')
let request
let midnight

function cancel() {
  request?.abort()
  clearTimeout(midnight)
}

async function load(previousDay, retried = false) {
  cancel()
  data.value = null
  loading.value = true
  request = new AbortController()
  const { signal } = request
  try {
    if (!props.sessionMarker) return
    const response = await api.getReminders({ signal })
    if (signal.aborted || response.status !== 200 || response.code !== 200 || response.success !== true) return
    const result = response.data
    if (!validReminders(result)) return
    if (result.session_marker !== props.sessionMarker) {
      loading.value = false
      return emit('session-changed')
    }
    data.value = result
    // A timer can fire just before the server changes day. Allow one extra
    // clock tick, then rely on the next Home refresh if the server stays frozen.
    const sameDay = result.today === previousDay
    if (sameDay && retried) return
    const delay = untilMidnight(result.server_time) + (sameDay ? 1000 : 0)
    midnight = setTimeout(() => load(result.today, sameDay), delay)
  } catch (error) {
    if (signal.aborted) return
    if (error instanceof ApiError && error.kind === 'http' && error.status === 403 && error.code === 403
      && ['session_required', 'wrong_role'].includes(error.errors.reason)) {
      emit('access-denied', error.message, error.errors.reason)
    }
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

onMounted(() => load())
watch(() => props.sessionMarker, () => load())
onBeforeUnmount(cancel)
</script>

<template>
  <section class="reminder-section" aria-labelledby="reminders-title" :aria-busy="loading">
    <header>
      <h2 id="reminders-title"><span class="icon i-bell" aria-hidden="true"></span>Nhắc việc hôm nay</h2>
      <time v-if="data" :datetime="data.today">{{ formatOrderDate(data.today) }}</time>
    </header>
    <p v-if="loading" class="panel feedback" role="status">Đang tải nhắc việc…</p>
    <div v-else-if="!data" class="banner banner--error" role="alert">
      Chưa thể tải nhắc việc. Vui lòng thử lại.
      <button type="button" @click="load()">Thử lại</button>
    </div>
    <template v-else>
      <dl class="panel reminder-summary" aria-label="Tóm tắt nhắc việc">
        <div><dt>Khách cần chăm sóc</dt><dd>{{ counts.format(data.due_count) }}</dd></div>
        <div><dt>Khách quá hạn</dt><dd :class="{ late: data.overdue_count }">{{ counts.format(data.overdue_count) }}</dd></div>
        <div><dt>Đơn còn phải thu</dt><dd>{{ counts.format(data.debt_count) }}</dd></div>
        <div><dt>Tổng tiền còn phải thu</dt><dd>{{ money(data.debt) }}</dd></div>
      </dl>

      <section class="panel reminder-customers" aria-labelledby="reminder-customers-title">
        <header>
          <h3 id="reminder-customers-title">Khách hàng cần chăm sóc</h3>
          <a href="#customers?needs_care=1">Xem tất cả<span class="icon i-arrow-right" aria-hidden="true"></span></a>
        </header>
        <p v-if="!data.customers.length" class="feedback">Không có khách hàng cần chăm sóc hôm nay.</p>
        <div v-else class="table-scroll" tabindex="0">
          <table aria-labelledby="reminder-customers-title">
            <thead>
              <tr>
                <th scope="col">Mã</th><th scope="col">Tên</th><th scope="col">Hẹn lúc</th>
                <th scope="col">Hình thức lần chăm sóc trước</th><th scope="col">Tình trạng</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="customer in data.customers" :key="customer.id">
                <td data-label="Mã">{{ customer.code }}</td>
                <td data-label="Tên"><a :href="'#customer?id=' + customer.id">{{ customer.name }}</a></td>
                <td data-label="Hẹn lúc">{{ formatOrderDate(customer.next_contact_at.slice(0, 10)) }} {{ customer.next_contact_at.slice(11) }}</td>
                <td data-label="Hình thức lần chăm sóc trước">{{ activityTypes[customer.activity_type - 1] ?? '—' }}</td>
                <td data-label="Tình trạng">
                  <span v-if="customer.days" class="badge overdue">Quá hạn {{ customer.days }} ngày</span>
                  <span v-else class="badge today">Hôm nay</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel reminder-orders" aria-labelledby="reminder-orders-title">
        <header>
          <h3 id="reminder-orders-title">Đơn hàng chưa thanh toán đủ</h3>
          <a href="#orders?payment_status[]=1&amp;payment_status[]=2">Xem tất cả<span class="icon i-arrow-right" aria-hidden="true"></span></a>
        </header>
        <p v-if="!data.orders.length" class="feedback">Không có đơn hàng còn nợ.</p>
        <div v-else class="table-scroll" tabindex="0">
          <table aria-labelledby="reminder-orders-title">
            <thead>
              <tr>
                <th scope="col">Mã đơn</th><th scope="col">Khách hàng</th><th scope="col">Ngày đặt</th>
                <th scope="col" class="number">Thành tiền</th><th scope="col" class="number">Còn phải thu</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in data.orders" :key="order.id">
                <td data-label="Mã đơn"><a :href="'#orders/edit?id=' + order.id">{{ order.order_code }}</a></td>
                <td data-label="Khách hàng"><a :href="'#customer?id=' + order.customer_id">{{ order.customer_name }}</a></td>
                <td data-label="Ngày đặt">{{ formatOrderDate(order.order_date) }}</td>
                <td data-label="Thành tiền" class="number">{{ money(order.total_amount) }}</td>
                <td data-label="Còn phải thu" class="number">{{ money(order.remaining) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.reminder-section { margin-top: 26px; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
header, h2, header a { display: flex; align-items: center; gap: 8px; }
header { justify-content: space-between; flex-wrap: wrap; }
.reminder-section > header { margin-bottom: 14px; }
h2 .icon { color: var(--primary); --icon-size: 20px; }
time, dt { color: var(--muted); font-size: .9rem; }
.reminder-summary { display: grid; grid-template-columns: 1fr 1fr 1fr 1.25fr; padding-block: 20px; }
.reminder-summary div { display: flex; flex-direction: column; justify-content: space-between; min-width: 0; padding-inline: 24px; }
.reminder-summary div + div { border-left: 1px solid var(--line); }
dd { margin-top: 4px; font-size: 1.35rem; font-weight: 750; }
.late { color: var(--danger); }
.panel + section { margin-top: 18px; }
.panel header { padding: 10px 24px; }
h3 { flex: 1; letter-spacing: -.015em; }
header a { min-height: 44px; font-size: .9rem; --icon-size: 16px; }
a, .table-scroll { scroll-margin-top: 90px; }
a:hover { text-decoration: underline; text-underline-offset: 3px; }
.feedback { padding-block: 28px; }
.badge.overdue { color: var(--danger); background: #ffeded; }
.badge.today { color: #9a5004; background: #fff3d9; }
@media (min-width: 701px) {
  th { white-space: normal; overflow-wrap: normal; }
  td:nth-child(2) { min-width: 8rem; max-width: 24rem; white-space: normal; }
  td.number:last-child { font-weight: 700; }
}
@media (max-width: 1050px) {
  .reminder-summary div { padding-inline: 16px; }
  dd { font-size: 1.15rem; }
}
@media (max-width: 700px) {
  .reminder-summary { grid-template-columns: 1fr 1fr; row-gap: 16px; padding-block: 16px; }
  .reminder-summary div:nth-child(3) { border: 0; }
  .panel header { padding: 12px 16px; }
  .table-scroll td[data-label] { align-items: center; }
  .table-scroll td[data-label]::before { max-width: 48%; text-align: left; }
  td a { display: inline-flex; align-items: center; min-height: 44px; }
}
</style>
