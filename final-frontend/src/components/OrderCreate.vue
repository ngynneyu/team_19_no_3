<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '../services/api.js'
import { formatOrderDate, orderErrorStatus, parseOrderDate } from '../services/order.js'
import OrderForm from './OrderForm.vue'

const props = defineProps({ customerId: String, orderId: Number })
// App remounts this form on route, ID or session change.
const editing = props.orderId !== undefined
const saveAction = editing ? 'update' : 'create'
const saveLabel = editing ? 'Cập nhật' : 'Đăng ký'
const emit = defineEmits(['access-denied'])
const context = ref(null)
const draft = ref({})
const preview = ref(null)
const receipt = ref(null)
const errors = ref({})
const pending = ref(false)
const refreshing = ref(false)
const conflict = ref(null)
const message = ref('')
const controller = new AbortController()
const { signal } = controller

function edit() {
  preview.value = null
  message.value = ''
}

async function refreshForm() {
  refreshing.value = true
  pending.value = true
  message.value = ''
  try {
    const { data } = await api.refreshOrderForm({ orderId: props.orderId, formId: context.value.form_id, signal })
    if (signal.aborted) return
    context.value.csrf_token = data.csrf_token
    refreshing.value = false
    message.value = 'Đã giữ bản nháp. Vui lòng kiểm tra và gửi lại.'
  } catch (error) {
    if (signal.aborted) return
    const status = orderErrorStatus(error)
    if (editing && status === 404) {
      window.location.replace('#orders')
    } else if (status === 403) {
      emit('access-denied', error.message, error.errors?.reason)
    } else if (status === 409) {
      context.value = null
      draft.value = {}
      preview.value = null
      refreshing.value = false
      message.value = error.message
    } else {
      message.value = 'Chưa thể kiểm tra lại biểu mẫu. Vui lòng thử lại.'
    }
  } finally {
    pending.value = false
  }
}

async function request(action) {
  if (pending.value || receipt.value || (conflict.value && action !== 'open')) return
  pending.value = true
  errors.value = {}
  message.value = ''
  try {
    if (action === 'open') {
      const { data } = await api.openOrderForm({ orderId: props.orderId, customerId: props.customerId, signal })
      if (signal.aborted) return
      context.value = data
      conflict.value = null
      preview.value = null
      const order = data.order
      draft.value = editing ? {
        customer_id: String(order.customer_id),
        order_date: formatOrderDate(order.order_date),
        product_name: order.product_name,
        quantity: String(order.quantity),
        unit_price: String(order.unit_price),
        payment_status: String(order.payment_status),
        paid_amount: Number(order.payment_status) === 2 ? String(order.paid_amount) : '',
        note: order.note ?? '',
      } : {
        customer_id: data.customer_id ?? '',
        order_date: formatOrderDate(data.today),
        payment_status: '1',
        product_name: '',
        quantity: '',
        unit_price: '',
        paid_amount: '',
        note: '',
      }
      return
    }
    const orderDate = parseOrderDate(draft.value.order_date)
    if (orderDate === null) {
      errors.value = { order_date: 'Ngày đặt không hợp lệ. Nhập theo dd-mm-yyyy.' }
      return
    }
    const { data } = await api.submitOrderForm({
      orderId: props.orderId,
      action,
      fields: { ...draft.value, order_date: orderDate },
      formId: context.value.form_id,
      csrfToken: context.value.csrf_token,
      signal,
    })
    if (signal.aborted) return
    if (action === 'validate') preview.value = data
    else receipt.value = data
  } catch (error) {
    if (signal.aborted) return
    const status = orderErrorStatus(error)
    if (editing && status === 404 && conflict.value) {
      conflict.value = 'missing'
      message.value = 'Đơn hàng không còn khả dụng. Bản nháp chưa được lưu. Hãy sao chép nội dung cần giữ trước khi về danh sách.'
    } else if (editing && status === 404) {
      window.location.replace('#orders')
    } else if (status === 403 && error.errors?.reason === 'invalid_csrf' && context.value) {
      await refreshForm()
    } else if (status === 403) {
      emit('access-denied', error.message, error.errors?.reason)
    } else if (status === 422 && error.errors?.customer_id && !context.value) {
      errors.value = error.errors
      message.value = error.errors.customer_id
    } else if (status === 422 && context.value) {
      errors.value = error.errors
      preview.value = null
    } else if (editing && status === 409 && error.errors?.reason === 'order_changed') {
      conflict.value = 'changed'
      message.value = error.message
    } else if (status === 409) {
      message.value = error.message
      preview.value = null
      if (error.errors?.reason !== 'confirmation_changed') context.value = null
    } else {
      message.value = 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.'
    }
  } finally {
    pending.value = false
  }
}
onMounted(() => request('open'))
onBeforeUnmount(() => controller.abort())
</script>

<template>
  <main>
    <a href="#orders">← Đơn hàng</a>
    <section>
      <h1>{{ editing ? 'Sửa đơn hàng' : 'Tạo đơn hàng' }} {{ context?.order?.order_code }}</h1>
      <ol>
        <li
          v-for="(name, i) in ['Nhập', 'Xác nhận', 'Hoàn tất']"
          :key="name"
          :aria-current="i === (receipt ? 2 : preview ? 1 : 0) ? 'step' : undefined"
        >
          {{ i + 1 }}. {{ name }}
        </li>
      </ol>
      <p v-if="message" role="alert">{{ message }}</p>
      <template v-if="receipt">
        <p role="status">
          {{ editing ? 'Bạn đã cập nhật thành công đơn hàng.' : 'Bạn đã đăng ký thành công đơn hàng.' }} <strong>{{ receipt.order_code }}</strong>
        </p>
        <a href="#home">Trở về trang chủ</a>
      </template>
      <template v-else-if="refreshing">
        <p v-if="pending" role="status">Đang kiểm tra lại biểu mẫu…</p>
        <button v-else @click="refreshForm">Thử lại</button>
      </template>
      <template v-else-if="!context">
        <p v-if="pending" role="status">Đang tải khách hàng…</p>
        <a v-else-if="errors.customer_id" href="#orders/new">Chọn khách hàng khác</a>
        <button v-else @click="request('open')">Thử lại</button>
      </template>
      <p v-else-if="!context.customers.length">
        Chưa có khách hàng. <a href="#customers/new">Thêm khách hàng</a>
      </p>
      <form v-else novalidate @submit.prevent="request(preview ? saveAction : 'validate')">
        <fieldset :disabled="pending">
          <OrderForm
            v-model="draft"
            :customers="context.customers"
            :preview="preview"
            :errors="errors"
            :read-only="!!conflict"
          />
          <footer v-if="conflict">
            <a v-if="conflict === 'missing'" href="#orders">Về danh sách đơn hàng</a>
            <button v-else type="button" @click="request('open')">{{ pending ? 'Đang tải…' : 'Tải bản mới nhất' }}</button>
          </footer>
          <footer v-else>
            <button
              v-if="preview"
              type="button"
              class="back"
              @click="edit"
            >
              Sửa lại
            </button>
            <button type="submit">{{ pending ? 'Đang xử lý…' : preview ? saveLabel : 'Xác nhận' }}</button>
          </footer>
        </fieldset>
      </form>
    </section>
  </main>
</template>

<style scoped>
main {
  max-width: 780px;
  margin: 24px auto;
  padding: 0 16px;
}
section {
  background: white;
  margin-top: 16px;
  border: 1px solid #dbe3ed;
  border-radius: 12px;
  padding: clamp(16px, 4vw, 32px);
}
h1 {
  margin: 0;
  font-size: 1.5rem;
}
ol {
  list-style: none;
  display: flex;
  padding: 0;
  margin: 20px 0 24px;
  color: #526175;
}
li {
  flex: 1;
  padding-bottom: 10px;
  font-size: 0.9rem;
  border-bottom: 3px solid #e2e8f0;
}
[aria-current],
a {
  color: #1d4ed8;
  border-color: currentColor;
  font-weight: 600;
}
fieldset {
  padding: 0;
  border: none;
  min-width: 0;
  margin: 0;
}
footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 22px;
}
button {
  background: #1d4ed8;
  color: white;
  border: 0;
  padding: 11px 20px;
  border-radius: 7px;
  font: inherit;
  cursor: pointer;
}
.back {
  color: #1d4ed8;
  background: #eff6ff;
}
button:disabled {
  opacity: 0.6;
  cursor: wait;
}
[role='alert'] {
  color: #b91c1c;
}
</style>
