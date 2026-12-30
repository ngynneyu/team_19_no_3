<script setup>
import { computed } from 'vue'
import OrderDateInput from './OrderDateInput.vue'
import { formatOrderDate, paymentStatusLabels } from '../services/order.js'

const draft = defineModel({ required: true })
const props = defineProps({
  customers: { type: Array, required: true },
  preview: Object,
  readOnly: Boolean,
  errors: { type: Object, required: true },
})
const money = new Intl.NumberFormat('vi-VN')
const fields = [
  ['customer_id', 'Khách hàng'],
  ['order_date', 'Ngày đặt hàng'],
  ['product_name', 'Tên sản phẩm'],
  ['quantity', 'Số lượng'],
  ['unit_price', 'Đơn giá (đ)'],
  ['total_amount', 'Thành tiền (đ)'],
  ['payment_status', 'Trạng thái thanh toán'],
  ['paid_amount', 'Số tiền đã thanh toán (đ)'],
  ['note', 'Ghi chú'],
]
const visibleFields = computed(() =>
  fields.filter(([key]) => props.preview || key !== 'paid_amount' || draft.value.payment_status === '2'),
)

function customerLabel(customer) {
  return customer ? customer.code + ' – ' + customer.name : ''
}
function amount(value) {
  const digits = String(value).replace(/^0+(?=\d)/, '')
  return /^\d{1,16}$/.test(digits) ? BigInt(digits) : null
}

function display(key) {
  const values = props.preview || draft.value
  if (key === 'customer_id') return customerLabel(props.customers.find((c) => c.id === Number(values.customer_id)))
  if (key === 'order_date') return props.preview ? formatOrderDate(values[key]) : values[key]
  if (key === 'payment_status') return paymentStatusLabels[values[key]]
  if (key === 'total_amount' && !props.preview) {
    const quantity = amount(values.quantity)
    const price = amount(values.unit_price)
    return quantity === null || price === null ? '—' : money.format(quantity * price)
  }
  if (['unit_price', 'paid_amount', 'total_amount'].includes(key)) {
    const number = amount(values[key])
    return number === null ? '' : money.format(number)
  }
  return values[key] || '—'
}
</script>

<template>
  <p v-if="errors.form" role="alert">{{ errors.form }}</p>
  <div class="fields">
    <div
      v-for="[key, label] in visibleFields"
      :key="key"
      :class="{ wide: ['note', 'product_name'].includes(key) }"
    >
      <label :for="key">{{ label }}</label>
      <output v-if="readOnly || preview || key === 'total_amount'" :id="key">{{ display(key) }}</output>
      <template v-else>
        <select v-if="key === 'customer_id'" :id="key" v-model="draft[key]">
          <option value="">Chọn khách hàng</option>
          <option v-for="c in customers" :key="c.id" :value="String(c.id)">{{ customerLabel(c) }}</option>
        </select>
        <select v-else-if="key === 'payment_status'" :id="key" v-model="draft[key]" @change="draft.paid_amount = ''">
          <option v-for="(name, status) in paymentStatusLabels" :key="status" :value="status">{{ name }}</option>
        </select>
        <textarea v-else-if="key === 'note'" :id="key" v-model="draft[key]" rows="3"></textarea>
        <OrderDateInput v-else-if="key === 'order_date'" :id="key" v-model="draft[key]" :label="label" :invalid="!!errors[key]" />
        <input
          v-else
          :id="key"
          v-model="draft[key]"
          type="text"
          :inputmode="['quantity', 'unit_price', 'paid_amount'].includes(key) ? 'numeric' : undefined"
        />
        <small v-if="errors[key]" role="alert">{{ errors[key] }}</small>
        <small v-else-if="['unit_price', 'paid_amount'].includes(key) && display(key)"
          >{{ display(key) }} đ</small
        >
      </template>
      <small v-if="key === 'total_amount' && !preview">Thành tiền tối đa 999.999.999.999 đồng.</small>
    </div>
  </div>
</template>

<style scoped>
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 24px;
}
.wide {
  grid-column: 1 / -1;
}
label,
small,
output {
  display: block;
}
label {
  font-size: 0.9rem;
  font-weight: 600;
  margin-bottom: 6px;
  color: #475569;
}
input,
select,
textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 10px;
  border: 1px solid #b8c6d6;
  border-radius: 6px;
  background: white;
  color: inherit;
  font: inherit;
}
small {
  margin-top: 5px;
  color: #475569;
}
[role='alert'] {
  color: #b91c1c;
}
output {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
#total_amount {
  background: #eff6ff;
  color: #1d4ed8;
  padding: 10px;
  font-weight: 700;
  border-radius: 6px;
}
@media (max-width: 600px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
