<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ApiError, api } from '../services/api.js'

const emit = defineEmits(['access-denied'])
const keyword = ref('')
const searchedKeyword = ref('')
const items = ref([])
const total = ref(0)
const loading = ref(true)
const errorMessage = ref('')
const loadErrorMessage = 'Chưa thể tải danh sách khách hàng. Vui lòng thử lại.'
let activeRequest

async function loadCustomers(q) {
  activeRequest?.abort()
  const request = new AbortController()
  activeRequest = request
  searchedKeyword.value = q
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await api.searchCustomers({ q, signal: request.signal })
    if (request.signal.aborted) return

    if (!Array.isArray(data?.items) || data.total !== data.items.length
      || data.items.some(item => !Number.isInteger(item?.id))) {
      errorMessage.value = loadErrorMessage
      return
    }
    items.value = data.items
    total.value = data.total
  } catch (error) {
    if (request.signal.aborted) return

    if (error instanceof ApiError && error.kind === 'http' && error.status === 403) {
      const message = error.errors.reason === 'wrong_role'
        ? 'Vui lòng đăng nhập bằng tài khoản User.'
        : 'Vui lòng đăng nhập lại.'
      emit('access-denied', message)
      return
    }

    errorMessage.value = error instanceof ApiError && error.kind === 'http' && error.status === 422
      ? 'Từ khóa không hợp lệ. Vui lòng nhập tối đa 100 ký tự.'
      : loadErrorMessage
  } finally {
    if (activeRequest === request) {
      activeRequest = undefined
      loading.value = false
    }
  }
}

function clearKeyword() {
  keyword.value = ''
  loadCustomers('')
}

onMounted(() => loadCustomers(''))
onBeforeUnmount(() => activeRequest?.abort())
</script>

<template>
  <main class="customers-page">
    <div class="customers-layout">
      <header class="page-header">
        <a href="#home">← Về trang chủ</a>
        <h1>Khách hàng</h1>
        <a class="add-customer" href="#customers/new">+ Đăng ký khách hàng</a>
      </header>

      <section class="customers-panel" aria-label="Danh sách khách hàng">
        <form class="search-form" @submit.prevent="loadCustomers(keyword.trim())">
          <div class="search-field">
            <label for="customer-keyword">Từ khóa</label>
            <input
              id="customer-keyword"
              v-model="keyword"
              type="search"
              maxlength="100"
              placeholder="Tìm theo mã, tên, email hoặc SĐT"
            />
          </div>
          <button type="submit" class="primary">Tìm kiếm</button>
          <button type="button" :disabled="!keyword && !searchedKeyword" @click="clearKeyword">
            Xóa từ khóa
          </button>
        </form>

        <p v-if="loading" class="feedback" role="status">Đang tải dữ liệu…</p>
        <div v-else-if="errorMessage" class="feedback feedback-error" role="alert">
          <p>{{ errorMessage }}</p>
          <button type="button" @click="loadCustomers(searchedKeyword)">Thử lại</button>
        </div>
        <template v-else>
          <p class="result-count" role="status">{{ total }} kết quả</p>
          <p v-if="items.length === 0" class="feedback">
            {{ searchedKeyword ? 'Không tìm thấy khách hàng khớp với từ khóa.' : 'Bạn chưa có khách hàng nào.' }}
          </p>
          <div v-else class="table-scroll" tabindex="0" aria-label="Bảng kết quả tìm kiếm khách hàng">
            <table aria-label="Kết quả tìm kiếm khách hàng">
              <thead>
                <tr>
                  <th scope="col">Mã khách hàng</th>
                  <th scope="col">Họ tên</th>
                  <th scope="col">Phân loại</th>
                  <th scope="col">Email</th>
                  <th scope="col">Số điện thoại</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="customer in items" :key="customer.id">
                  <td class="customer-code">{{ customer.code }}</td>
                  <th scope="row">{{ customer.name }}</th>
                  <td>
                    <span :class="['customer-type', { lead: customer.customer_type === 1 }]">
                      {{ customer.customer_type === 1 ? 'Lead' : 'Khách hàng' }}
                    </span>
                  </td>
                  <td>{{ customer.email ?? '—' }}</td>
                  <td>{{ customer.phone ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.customers-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: clamp(16px, 4vw, 48px);
  background: #f5f7fb;
  color: #1f2937;
  font-family: system-ui, -apple-system, sans-serif;
}
.customers-layout {
  max-width: 1100px;
  margin: 0 auto;
}
.page-header {
  margin-bottom: 24px;
}
.page-header a {
  color: #1d4ed8;
  font-size: 0.875rem;
}
.page-header .add-customer {
  display: inline-block;
  margin-top: 10px;
  font-weight: 600;
}
.page-header h1 {
  margin: 8px 0 0;
  font-size: clamp(1.65rem, 4vw, 2.25rem);
  letter-spacing: -0.025em;
}
.customers-panel {
  padding: clamp(12px, 3vw, 24px);
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  background: #fff;
}
.search-form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 10px;
}
.search-field {
  flex: 1 1 250px;
  display: grid;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 600;
}
.search-field input,
button {
  box-sizing: border-box;
  min-height: 42px;
  padding: 9px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #fff;
  color: inherit;
  font: inherit;
}
button {
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}
button:hover:not(:disabled) {
  background: #f1f5ff;
}
button.primary {
  border-color: #1d4ed8;
  background: #2563eb;
  color: #fff;
}
button.primary:hover {
  background: #1d4ed8;
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
.result-count {
  margin: 22px 0 10px;
  color: #475569;
  font-size: 0.875rem;
}
.table-scroll {
  overflow-x: auto;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}
th,
td {
  padding: 12px 14px;
  text-align: left;
  white-space: nowrap;
}
thead {
  background: #f1f5f9;
  color: #475569;
}
tbody tr {
  border-top: 1px solid #e5e7eb;
}
tbody tr:hover {
  background: #f8fafc;
}
.customer-code {
  font-variant-numeric: tabular-nums;
  color: #475569;
}
.customer-type {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
  font-weight: 600;
}
.customer-type.lead {
  background: #ffedd5;
  color: #9a3412;
}
.feedback {
  margin: 16px 0 0;
  padding: 14px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
}
.feedback-error {
  background: #fef2f2;
  color: #991b1b;
}
.feedback-error p {
  margin: 0 0 8px;
}
</style>
