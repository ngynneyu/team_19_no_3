<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { paymentStatusLabels } from '../services/order.js'
import { ApiError, api } from '../services/api.js'

const emit = defineEmits(['access-denied'])
const customer = ref('')
const product = ref('')
const result = ref(null)
const loading = ref(false)
const errorMessage = ref('')
const money = new Intl.NumberFormat('vi-VN')
const controller = new AbortController()

async function search() {
  if (loading.value) return
  loading.value = true
  result.value = null
  errorMessage.value = ''
  try {
    const { data } = await api.searchOrders({
      customer: customer.value.trim(),
      product: product.value.trim(),
      signal: controller.signal,
    })
    if (!Array.isArray(data?.items) || data.total !== data.items.length) {
      throw new Error('Invalid order list')
    }
    result.value = data
  } catch (error) {
    if (controller.signal.aborted) return
    if (error instanceof ApiError && error.status === 403) {
      emit('access-denied', error.errors.reason === 'wrong_role'
        ? 'Vui lòng đăng nhập bằng tài khoản User.'
        : 'Vui lòng đăng nhập lại.')
      return
    }
    errorMessage.value = error.status === 422
      ? 'Mỗi từ khóa được nhập tối đa 100 ký tự.'
      : 'Không tải được danh sách đơn hàng. Vui lòng thử lại.'
  } finally {
    loading.value = false
  }
}

onMounted(search)
onBeforeUnmount(() => controller.abort())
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
          <input v-model="customer" type="search" maxlength="100" placeholder="Mã hoặc tên khách hàng" />
        </label>
        <label>
          Sản phẩm
          <input v-model="product" type="search" maxlength="100" placeholder="Tên sản phẩm" />
        </label>
        <button class="primary" :disabled="loading">
          <span class="icon i-search" aria-hidden="true"></span>
          {{ errorMessage ? 'Thử lại' : 'Tìm kiếm' }}
        </button>
      </form>

      <p v-if="loading" class="feedback" role="status">Đang tải đơn hàng…</p>
      <p v-else-if="errorMessage" class="feedback" role="alert">{{ errorMessage }}</p>
      <template v-else-if="result">
        <p class="result-count" role="status">Số đơn hàng tìm thấy: <strong>{{ result.total }}</strong></p>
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
              </tr>
            </thead>
            <tbody>
              <tr v-for="(order, index) in result.items" :key="order.id">
                <td class="row-index">{{ index + 1 }}</td>
                <td class="row-title"><a :href="`#orders/edit?id=${order.id}`" title="Sửa đơn hàng">{{ order.order_code }}</a></td>
                <td class="row-note">{{ order.order_date }}</td>
                <td data-label="Khách hàng" :title="order.customer_code">
                  <a v-if="order.customer_id" :href="`#customer?id=${order.customer_id}`">{{ order.customer_name }}</a>
                  <span v-else>{{ order.customer_name }}</span>
                </td>
                <td data-label="Sản phẩm">{{ order.product_name }}</td>
                <td data-label="Số lượng" class="number">{{ order.quantity }}</td>
                <td data-label="Thành tiền" class="number">{{ money.format(order.total_amount) }} đ</td>
                <td data-label="Đã thanh toán" class="number">{{ money.format(order.paid_amount) }} đ</td>
                <td class="row-status"><span class="badge" :data-status="order.payment_status">{{ paymentStatusLabels[order.payment_status] }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.row-title { font-weight: 700; }
@media (max-width: 700px) {
  .row-index { display: none; }
}
</style>
