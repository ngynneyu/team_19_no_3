<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import CustomerActivities from './CustomerActivities.vue'
import { ApiError, api } from '../services/api.js'
import { facebookLink } from '../services/customer.js'
import { formatOrderDate, paymentStatusLabels } from '../services/order.js'

const props = defineProps({ customerId: { type: Number, default: null } })
const emit = defineEmits(['access-denied', 'not-found', 'ready'])
const detail = ref(null)
const care = ref(null)
const loading = ref(true)
const errorMessage = ref('')
const formatMoney = new Intl.NumberFormat('vi-VN')
let request

function money(amount) {
  return formatMoney.format(amount) + ' đ'
}

function validTotals(totals) {
  // MySQL returns whole đồng amounts as DECIMAL strings, including large sums.
  return ['order_count', 'revenue', 'paid', 'outstanding'].every(field => {
    const value = totals?.[field]
    if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0
    return typeof value === 'string' && /^\d+$/.test(value) && Number.isFinite(Number(value))
  })
}

function mailAddress(email) {
  return 'mailto:' + encodeURIComponent(email).replace('%40', '@')
}

async function load() {
  if (!props.customerId) return emit('not-found')
  request?.abort()
  const controller = new AbortController()
  request = controller
  const { signal } = controller
  loading.value = true
  detail.value = null
  care.value = null
  errorMessage.value = ''
  try {
    const { data } = await api.getCustomerDetail(props.customerId, { signal })
    if (signal.aborted) return
    if (data?.customer?.id !== props.customerId || typeof data.customer.created !== 'string'
      || !validTotals(data.totals) || !Array.isArray(data.orders) || !/^\d{4}-\d{2}-\d{2}$/.test(data.today)) {
      throw new Error('Invalid customer detail response')
    }
    detail.value = data
  } catch (error) {
    if (signal.aborted) return
    if (error instanceof ApiError && error.kind === 'http') {
      if (error.status === 404) return emit('not-found')
      if (error.status === 403 && ['session_required', 'wrong_role'].includes(error.errors.reason)) {
        return emit('access-denied', error.message)
      }
    }
    errorMessage.value = 'Chưa thể tải chi tiết khách hàng. Vui lòng thử lại.'
  } finally {
    if (request === controller) loading.value = false
  }
}

function invalidateCare(snapshot) {
  if (snapshot.customer_id === props.customerId) care.value = null
}

function updateCare(snapshot) {
  if (snapshot.customer_id === props.customerId) care.value = snapshot
}

onMounted(load)
onBeforeUnmount(() => request?.abort())
</script>

<template>
  <main class="workspace-main customer-detail">
    <a class="back-link" href="#customers">
      <span class="icon i-arrow-left" aria-hidden="true"></span>Danh sách khách hàng
    </a>
    <p v-if="loading" class="feedback" role="status">Đang tải chi tiết khách hàng…</p>
    <div v-else-if="errorMessage" class="panel feedback" role="alert">
      <p>{{ errorMessage }}</p>
      <button type="button" @click="load">Thử lại</button>
    </div>
    <template v-else-if="detail">
      <header class="page-header">
        <div>
          <h1>{{ detail.customer.name }}</h1>
          <p>{{ detail.customer.code }}</p>
        </div>
        <div class="detail-actions">
          <a class="button" :href="'#customers/edit?id=' + customerId">Sửa khách hàng</a>
          <a class="button primary" :href="'#orders/new?customer_id=' + customerId">Tạo đơn hàng</a>
        </div>
      </header>
      <section class="panel panel-body" aria-labelledby="customer-info-title">
        <h2 id="customer-info-title">Thông tin khách hàng</h2>
        <dl class="customer-info">
          <div>
            <dt>Phân loại</dt>
            <dd>
              <span :class="['badge', { lead: detail.customer.customer_type === 1 }]">
                {{ detail.customer.customer_type === 1 ? 'Lead' : 'Khách hàng' }}
              </span>
              <span v-if="detail.customer.customer_type === 2 && detail.customer.converted_at">
                (chuyển đổi ngày {{ detail.customer.converted_at.slice(0, 10) }})
              </span>
            </dd>
          </div>
          <div><dt>Ngày tạo</dt><dd>{{ detail.customer.created.slice(0, 16) }}</dd></div>
          <div>
            <dt>Email</dt>
            <dd><a v-if="detail.customer.email" :href="mailAddress(detail.customer.email)">{{ detail.customer.email }}</a><span v-else>—</span></dd>
          </div>
          <div>
            <dt>Số điện thoại</dt>
            <dd><a v-if="detail.customer.phone" :href="'tel:' + detail.customer.phone">{{ detail.customer.phone }}</a><span v-else>—</span></dd>
          </div>
          <div>
            <dt>Facebook</dt>
            <dd>
              <a v-if="facebookLink(detail.customer.facebook_url)" :href="facebookLink(detail.customer.facebook_url)"
                target="_blank" rel="noopener">Mở ↗</a>
              <span v-else>—</span>
            </dd>
          </div>
          <div class="customer-note"><dt>Ghi chú</dt><dd>{{ detail.customer.note || '—' }}</dd></div>
        </dl>
      </section>

      <dl class="detail-totals" aria-label="Số liệu khách hàng">
        <div class="panel"><dt>Số đơn</dt><dd>{{ detail.totals.order_count }}</dd></div>
        <div class="panel"><dt>Doanh thu</dt><dd>{{ money(detail.totals.revenue) }}</dd></div>
        <div class="panel"><dt>Đã thu</dt><dd>{{ money(detail.totals.paid) }}</dd></div>
        <div class="panel"><dt>Còn phải thu</dt><dd>{{ money(detail.totals.outstanding) }}</dd></div>
        <div class="panel">
          <dt>Lần chăm sóc gần nhất</dt>
          <dd>{{ care ? care.last_activity_at ?? 'Chưa chăm sóc' : 'Chưa cập nhật' }}</dd>
        </div>
        <div class="panel">
          <dt>Hẹn tiếp theo</dt>
          <dd :class="{ due: care?.next_contact_at && care.next_contact_at.slice(0, 10) <= (care.today ?? detail.today) }">
            {{ care ? care.next_contact_at ?? '—' : 'Chưa cập nhật' }}
          </dd>
        </div>
      </dl>

      <CustomerActivities
        :customer_id="customerId" embedded :show-cards="false"
        @ready="emit('ready')" @not-found="emit('not-found')" @access-denied="emit('access-denied', $event)"
        @invalidated="invalidateCare" @synced="updateCare"
      />

      <section aria-labelledby="customer-orders-title">
        <h2 id="customer-orders-title">Đơn hàng của khách hàng</h2>
        <p v-if="!detail.orders.length" class="panel feedback">Khách hàng chưa có đơn hàng.</p>
        <div v-else class="panel table-scroll" tabindex="0" role="region" aria-label="Đơn hàng của khách hàng">
          <table>
            <thead>
              <tr>
                <th scope="col">Mã đơn</th><th scope="col">Ngày đặt</th><th scope="col">Sản phẩm</th>
                <th scope="col">SL</th><th scope="col">Thành tiền</th><th scope="col">Đã thanh toán</th><th scope="col">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in detail.orders" :key="order.id">
                <td class="row-title"><a :href="'#orders/edit?id=' + order.id">{{ order.order_code }}</a></td>
                <td class="row-note">{{ formatOrderDate(order.order_date) }}</td>
                <td data-label="Sản phẩm">{{ order.product_name }}</td>
                <td data-label="SL">{{ order.quantity }}</td>
                <td data-label="Thành tiền">{{ money(order.total_amount) }}</td>
                <td data-label="Đã thanh toán">{{ money(order.paid_amount) }}</td>
                <td class="row-status"><span class="badge" :data-status="order.payment_status">{{ paymentStatusLabels[order.payment_status] }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.customer-detail { overflow-wrap: anywhere; }
.customer-detail > section, .detail-totals { margin-block: 22px; }
.customer-detail h2 { margin-bottom: 12px; }
.detail-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.customer-info, .detail-totals { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); }
.customer-note { grid-column: 1 / -1; white-space: pre-wrap; }
.detail-totals > div { padding: 16px; }
dt { color: var(--muted); font-size: .9rem; }
dd { margin-top: 5px; }
.detail-totals dd { font-weight: 700; }
.due { color: var(--danger); }
</style>
