<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ApiError, api } from '../services/api.js'

const props = defineProps({ customerId: { type: Number, default: null } })
const emit = defineEmits(['access-denied', 'not-found'])
const editing = props.customerId !== null
const fields = [
  { key: 'code', label: 'Mã khách hàng', hint: editing ? 'Bắt buộc nhập mã khách hàng.' : 'Bỏ trống để hệ thống tự sinh mã.' },
  { key: 'name', label: 'Tên khách hàng' },
  { key: 'customer_type', label: 'Phân loại' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Số điện thoại', type: 'tel' },
  { key: 'facebook_url', label: 'Facebook', type: 'url' },
  { key: 'note', label: 'Ghi chú' },
]
const customerTypes = { 1: 'Khách hàng tiềm năng (Lead)', 2: 'Khách hàng' }
const emptyDraft = { code: '', name: '', customer_type: 1, email: '', phone: '', facebook_url: '', note: '' }
const draft = reactive({ ...emptyDraft })
const context = ref(null)
const preview = ref(null)
const result = ref(null)
const step = ref('input')
const errors = ref({})
const message = ref('')
const pending = ref(false)
let activeRequest

function handleError(error) {
  if (error instanceof ApiError && error.kind === 'http') {
    if (error.status === 403 && ['session_required', 'wrong_role'].includes(error.errors.reason)) {
      emit('access-denied', error.message)
      return
    }
    if (editing && error.status === 404) {
      emit('not-found')
      return
    }
    if (['invalid_csrf', 'form_expired'].includes(error.errors.reason)) {
      Object.assign(draft, emptyDraft)
      context.value = null
      preview.value = null
      step.value = 'input'
    }
    if (error.errors.reason === 'confirmation_required') {
      preview.value = null
      step.value = 'input'
    }
    if (error.status === 422) {
      errors.value = error.errors
      step.value = 'input'
      if (Object.values(error.errors).length > 0) return
    }
    if (error.status === 409 || error.errors.reason === 'invalid_csrf') {
      message.value = error.message
      return
    }
  }
  message.value = 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.'
}

async function runRequest(operation) {
  if (pending.value) return
  const request = new AbortController()
  activeRequest = request
  pending.value = true
  message.value = ''
  errors.value = {}
  try {
    await operation(request.signal)
  } catch (error) {
    if (!request.signal.aborted) handleError(error)
  } finally {
    if (activeRequest === request) {
      pending.value = false
      activeRequest = undefined
    }
  }
}

function openForm() {
  return runRequest(async signal => {
    const { data } = await api.openCustomerForm({ customerId: props.customerId, signal })
    if (signal.aborted) return
    if (editing) {
      for (const { key } of fields) draft[key] = data.fields[key] ?? ''
    }
    context.value = data
  })
}

function submit(action) {
  if (!context.value) return
  return runRequest(async signal => {
    const { data } = await api.submitCustomerForm({
      customerId: props.customerId,
      action,
      formId: context.value.form_id,
      fields: action === 'validate' ? { ...draft } : preview.value,
      csrfToken: context.value.csrf_token,
      signal,
    })
    if (signal.aborted) return
    if (action === 'validate') {
      preview.value = data
      step.value = 'confirm'
    } else {
      result.value = data
      step.value = 'done'
    }
  })
}

function edit() {
  step.value = 'input'
  message.value = ''
}

onMounted(openForm)
onBeforeUnmount(() => activeRequest?.abort())
</script>

<template>
  <main class="workspace-main customer-form">
    <a href="#customers" class="back-link"><span class="icon i-arrow-left" aria-hidden="true"></span>Danh sách khách hàng</a>
    <header class="page-header">
      <h1>{{ editing ? 'Sửa khách hàng' : 'Đăng ký khách hàng' }}</h1>
      <span class="muted">Bước {{ step === 'input' ? 1 : step === 'confirm' ? 2 : 3 }} / 3</span>
    </header>
    <p v-if="message" role="alert" class="banner banner--error">{{ message }}</p>
    <p v-if="pending" role="status">
      {{ !context ? 'Đang mở biểu mẫu…' : step === 'confirm'
        ? (editing ? 'Đang cập nhật…' : 'Đang đăng ký…') : 'Đang kiểm tra thông tin…' }}
    </p>

    <div v-if="!context">
      <button v-if="!pending" type="button" @click="openForm">Thử mở lại biểu mẫu</button>
    </div>
    <form class="panel panel-body" v-else-if="step === 'input'" novalidate @submit.prevent="submit('validate')">
      <h2>Nhập thông tin</h2>
      <p v-if="errors.contact" role="alert" class="field-error">{{ errors.contact }}</p>
      <fieldset class="form-grid" :disabled="pending">
        <div v-for="field in fields" :key="field.key" :class="['form-field', { wide: ['customer_type', 'facebook_url', 'note'].includes(field.key) }]">
          <fieldset v-if="field.key === 'customer_type'" :aria-describedby="errors[field.key] ? 'error-customer_type' : undefined">
            <legend>{{ field.label }}</legend>
            <label v-for="(label, value) in customerTypes" :key="value" class="type-option">
              <input v-model="draft.customer_type" type="radio" name="customer_type" :value="Number(value)" />
              {{ label }}
            </label>
          </fieldset>
          <template v-else>
            <label :for="`customer-${field.key}`">{{ field.label }}</label>
            <textarea
              v-if="field.key === 'note'"
              :id="`customer-${field.key}`"
              v-model="draft[field.key]"
              :aria-invalid="Boolean(errors[field.key])"
              :aria-describedby="errors[field.key] ? `error-${field.key}` : undefined"
              rows="4"
            />
            <input
              v-else
              :id="`customer-${field.key}`"
              v-model="draft[field.key]"
              :type="field.type || 'text'"
              :aria-invalid="Boolean(errors[field.key])"
              :aria-describedby="errors[field.key] ? `error-${field.key}` : undefined"
            />
            <small v-if="field.hint">{{ field.hint }}</small>
          </template>
          <p v-if="errors[field.key]" :id="`error-${field.key}`" role="alert" class="field-error">
            {{ errors[field.key] }}
          </p>
        </div>
        <div class="actions wide">
          <button type="submit" class="primary">Xác nhận<span class="icon i-arrow-right" aria-hidden="true"></span></button>
        </div>
      </fieldset>
    </form>

    <section class="panel panel-body" v-else-if="step === 'confirm'">
      <h2>Xác nhận thông tin</h2>
      <dl class="confirm-list">
        <div v-for="field in fields" :key="field.key">
          <dt>{{ field.label }}</dt>
          <dd>
            {{ field.key === 'customer_type' ? customerTypes[preview.customer_type]
              : (preview[field.key] ?? (field.key === 'code' ? 'Tự sinh khi đăng ký' : '—')) }}
          </dd>
        </div>
      </dl>
      <div class="actions">
        <button type="button" :disabled="pending" @click="edit">Sửa lại</button>
        <button type="button" class="primary" :disabled="pending" @click="submit(editing ? 'update' : 'create')">
          {{ editing ? 'Cập nhật' : 'Đăng ký' }}
        </button>
      </div>
    </section>

    <section class="panel feedback" v-else>
      <span class="icon i-circle-check" aria-hidden="true"></span>
      <h2>Hoàn tất</h2>
      <p role="status">Bạn đã {{ editing ? 'cập nhật' : 'đăng ký' }} thành công khách hàng {{ result.code }}.</p>
      <a class="button primary" href="#home">Trở về trang chủ</a>
    </section>
  </main>
</template>

<style scoped>
.customer-form { max-width: 1020px; }
.customer-form > p { margin-bottom: 16px; }
.form-grid { display: grid; gap: 18px 22px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.wide { grid-column: 1 / -1; }
.type-option { display: inline-flex; align-items: center; min-height: 44px; gap: 8px; margin-right: 20px; cursor: pointer; font-weight: 550; }
.form-grid .actions { margin-top: 0; }
.actions { border-top: 1px solid var(--line); padding-top: 20px; }
.feedback p { margin-block: 12px; }
.feedback .button { margin: 6px; }
.feedback .icon { color: var(--success); }
@media (max-width: 650px) {
  .form-grid { grid-template-columns: minmax(0, 1fr); }
  .type-option { margin-right: 0; display: flex; }
}
</style>
