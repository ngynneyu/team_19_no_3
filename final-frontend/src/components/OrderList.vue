<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ApiError, api } from '../services/api.js'

const emit = defineEmits(['access-denied'])
const customer = ref('')
const product = ref('')
const result = ref(null)
const loading = ref(false)
const errorMessage = ref('')
const money = new Intl.NumberFormat('vi-VN')
const statuses = {
  1: 'Chưa thanh toán',
  2: 'Thanh toán một phần',
  3: 'Đã thanh toán',
  4: 'Đã hủy',
}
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
  <main>
    <a class="create" href="#orders/new">Tạo đơn hàng</a>
    <h1>Đơn hàng</h1>
    <form @submit.prevent="search">
      <label>
        Khách hàng
        <input v-model="customer" type="search" maxlength="100" placeholder="Mã hoặc tên khách hàng" />
      </label>
      <label>
        Sản phẩm
        <input v-model="product" type="search" maxlength="100" placeholder="Tên sản phẩm" />
      </label>
      <button :disabled="loading">{{ errorMessage ? 'Thử lại' : 'Tìm kiếm' }}</button>
    </form>

    <p v-if="loading" role="status">Đang tải đơn hàng…</p>
    <p v-else-if="errorMessage" role="alert">{{ errorMessage }}</p>
    <template v-else-if="result">
      <p role="status">Số đơn hàng tìm thấy: <strong>{{ result.total }}</strong></p>
      <p v-if="!result.total">Không tìm thấy đơn hàng.</p>
      <div v-else class="scroll" tabindex="0" role="region" aria-label="Danh sách đơn hàng">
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
              <td>{{ index + 1 }}</td>
              <td>{{ order.order_code }}</td>
              <td>{{ order.order_date }}</td>
              <td :title="order.customer_code">{{ order.customer_name }}</td>
              <td>{{ order.product_name }}</td>
              <td class="number">{{ order.quantity }}</td>
              <td class="number">{{ money.format(order.total_amount) }} đ</td>
              <td class="number">{{ money.format(order.paid_amount) }} đ</td>
              <td><span :data-status="order.payment_status">{{ statuses[order.payment_status] }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </main>
</template>

<style scoped>
.create {
  float: right;
  padding: 9px 14px;
  background: #1d4ed8;
  border-radius: 7px;
  color: white;
  text-decoration: none;
}
main {
  max-width: 1240px;
  margin: 32px auto;
  padding: 0 16px;
  color: #1f2937;
  font: 15px/1.5 system-ui, sans-serif;
}
h1 { font-size: 1.65rem; }
form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
  background: #f5f7fb;
  padding: 20px;
  border-radius: 10px;
}
label { flex: 1 1 240px; font-weight: 600; }
input, button {
  box-sizing: border-box;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 9px 14px;
  font: inherit;
}
input { width: 100%; margin-top: 6px; font-weight: 400; }
button { background: #1d4ed8; color: white; cursor: pointer; }
button:disabled { opacity: .65; cursor: wait; }
.scroll { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 8px; }
table { width: 100%; border-collapse: collapse; white-space: nowrap; font-size: 14px; }
th, td { padding: 12px; text-align: left; }
th { background: #f1f5f9; }
td { border-top: 1px solid #e2e8f0; }
tbody tr:hover { background: #f8fafc; }
.number { text-align: right; font-variant-numeric: tabular-nums; }
span { padding: 4px 9px; border-radius: 6px; font-size: 13px; }
[data-status="1"] { background: #fff7ed; color: #9a3412; }
[data-status="2"] { background: #eff6ff; color: #1e40af; }
[data-status="3"] { background: #ecfdf5; color: #065f46; }
[data-status="4"] { background: #fef2f2; }
[data-status="4"], [role="alert"] { color: #991b1b; }
</style>
