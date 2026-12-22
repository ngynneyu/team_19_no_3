<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ApiError, api } from '../services/api.js'

const emit = defineEmits(['access-denied'])
const fields = [
  { key: 'code', label: 'Mã khách hàng', hint: 'Bỏ trống để hệ thống tự sinh mã.' },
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
    if (['invalid_csrf', 'form_expired'].includes(error.errors.reason)) {
      Object.assign(draft, emptyDraft)
      context.value = null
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
    const { data } = await api.openCustomerForm({ signal })
    if (!signal.aborted) context.value = data
  })
}

function submit(action) {
  if (!context.value) return
  return runRequest(async signal => {
    const { data } = await api.submitCustomerForm({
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
  <main class="customer-create">
    <a href="#customers">← Danh sách khách hàng</a>
    <h1>Đăng ký khách hàng</h1>
    <p v-if="message" role="alert" class="field-error">{{ message }}</p>
    <p v-if="pending" role="status">
      {{ !context ? 'Đang mở biểu mẫu…' : step === 'confirm' ? 'Đang đăng ký…' : 'Đang kiểm tra thông tin…' }}
    </p>

    <div v-if="!context">
      <button v-if="!pending" type="button" @click="openForm">Thử mở lại biểu mẫu</button>
    </div>
    <form v-else-if="step === 'input'" novalidate @submit.prevent="submit('validate')">
      <h2>Nhập thông tin</h2>
      <p v-if="errors.contact" role="alert" class="field-error">{{ errors.contact }}</p>
      <fieldset :disabled="pending">
        <div v-for="field in fields" :key="field.key" class="form-field">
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
        <button type="submit" class="primary">Xác nhận</button>
      </fieldset>
    </form>

    <section v-else-if="step === 'confirm'">
      <h2>Xác nhận thông tin</h2>
      <dl>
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
        <button type="button" class="primary" :disabled="pending" @click="submit('create')">Đăng ký</button>
      </div>
    </section>

    <section v-else>
      <h2>Hoàn tất</h2>
      <p role="status">Bạn đã đăng ký thành công khách hàng {{ result.code }}.</p>
      <a href="#home">Trở về trang chủ</a>
    </section>
  </main>
</template>

<style scoped>
.customer-create {
  box-sizing: border-box;
  max-width: 720px;
  margin: 24px auto;
  padding: clamp(16px, 4vw, 32px);
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  color: #1e293b;
  font-family: system-ui, sans-serif;
}
h1 { margin-bottom: 0.5rem; }
h2 { font-size: 1.2rem; }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
legend, .form-field > label, dt { font-weight: 600; }
.form-field { display: grid; gap: 4px; margin-bottom: 14px; }
.type-option { display: inline-flex; align-items: center; gap: 4px; margin-right: 16px; }
small { color: #475569; }
input:not([type="radio"]), textarea {
  box-sizing: border-box;
  width: 100%;
  border: 1px solid #94a3b8;
  border-radius: 6px;
  padding: 9px 12px;
  font: inherit;
}
textarea { resize: vertical; }
.field-error { margin: 0 0 4px; color: #991b1b; }
[aria-invalid="true"] { border-color: #b91c1c; }
dl > div { display: grid; gap: 3px; padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button {
  padding: 9px 14px;
  border: 1px solid #94a3b8;
  border-radius: 6px;
  background: white;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.primary { background: #1d4ed8; border-color: #1d4ed8; color: white; }
button:disabled, fieldset:disabled button { opacity: 0.6; cursor: wait; }
</style>
