<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ApiError, api } from '../services/api.js'

const emit = defineEmits(['access-denied'])
const filters = reactive({ q: '', types: [], createdFrom: '', createdTo: '', needsCare: false })
const applied = ref({ ...filters, page: 1, perPage: 10 })
const items = ref([])
const total = ref(0)
const page = ref(1)
const today = ref('')
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / applied.value.perPage)))
const filtered = computed(() => {
  const { q, types, createdFrom, createdTo, needsCare } = applied.value
  return q || types.length || createdFrom || createdTo || needsCare
})
const money = new Intl.NumberFormat('vi-VN')
const loading = ref(true)
const deleting = ref(false)
const fieldErrors = ref({})
const errorMessage = ref('')
const deleteMessage = ref('')
const loadErrorMessage = 'Chưa thể tải danh sách khách hàng. Vui lòng thử lại.'
let activeRequest
let activeDelete

function redirectIfDenied(error) {
  if (error instanceof ApiError && error.kind === 'http' && error.status === 403
    && ['session_required', 'wrong_role'].includes(error.errors.reason)) {
    emit('access-denied', error.message)
    return true
  }
  return false
}

async function loadCustomers(next = applied.value) {
  activeRequest?.abort()
  const request = new AbortController()
  activeRequest = request
  applied.value = next
  loading.value = true
  errorMessage.value = ''
  fieldErrors.value = {}

  try {
    const { data } = await api.searchCustomers({ ...next, signal: request.signal })
    if (request.signal.aborted) return

    if (!Array.isArray(data?.items) || !Number.isInteger(data.total) || data.total < data.items.length
      || !Number.isInteger(data.page) || data.page < 1 || data.per_page !== next.perPage
      || !/^\d{4}-\d{2}-\d{2}$/.test(data.today)
      || data.items.some(item => !Number.isInteger(item?.id))) {
      errorMessage.value = loadErrorMessage
      return
    }
    items.value = data.items
    total.value = data.total
    page.value = data.page
    today.value = data.today
  } catch (error) {
    if (request.signal.aborted) return

    if (redirectIfDenied(error)) return
    if (error instanceof ApiError && error.kind === 'http' && error.status === 422) {
      fieldErrors.value = error.errors
      errorMessage.value = error.message
    } else {
      errorMessage.value = loadErrorMessage
    }
  } finally {
    if (activeRequest === request) {
      activeRequest = undefined
      loading.value = false
    }
  }
}

function search() {
  deleteMessage.value = ''
  loadCustomers({ ...filters, types: [...filters.types], q: filters.q.trim(), page: 1, perPage: applied.value.perPage })
}

function clearKeyword() {
  filters.q = ''
  search()
}

function changePage(nextPage, perPage = applied.value.perPage) {
  deleteMessage.value = ''
  loadCustomers({ ...applied.value, page: nextPage, perPage })
}

function facebookLink(value) {
  return /^https:\/\/(facebook\.com|www\.facebook\.com|fb\.com)\//.test(value ?? '') ? value : null
}

async function removeCustomer(customer) {
  if (deleting.value || loading.value
    || !window.confirm(`Bạn có chắc chắn muốn xóa khách hàng ${customer.code} – ${customer.name}?`)) return
  deleteMessage.value = ''
  const request = new AbortController()
  activeDelete = request
  deleting.value = true
  try {
    const { data } = await api.getCsrfToken({ signal: request.signal })
    if (request.signal.aborted) return
    if (!data?.csrf_token) throw new Error('Missing CSRF token')
    await api.deleteCustomer(customer.id, { csrfToken: data.csrf_token, signal: request.signal })
    if (request.signal.aborted) return
    await loadCustomers({ ...applied.value, page: page.value })
  } catch (error) {
    if (request.signal.aborted || redirectIfDenied(error)) return
    if (error instanceof ApiError && error.kind === 'http' && [404, 409].includes(error.status)) {
      deleteMessage.value = error.message
      if (error.status === 404) await loadCustomers({ ...applied.value, page: page.value })
    } else {
      deleteMessage.value = 'Chưa xác nhận được kết quả xóa. Đang kiểm tra lại danh sách.'
      await loadCustomers({ ...applied.value, page: page.value })
      if (!request.signal.aborted) deleteMessage.value = 'Chưa xác nhận được kết quả xóa. Vui lòng kiểm tra danh sách và thử lại nếu khách vẫn còn.'
    }
  } finally {
    if (activeDelete === request) {
      activeDelete = undefined
      deleting.value = false
    }
  }
}

onMounted(() => loadCustomers())
onBeforeUnmount(() => {
  activeRequest?.abort()
  activeDelete?.abort()
})
</script>

<template>
  <main class="workspace-main">
    <header class="page-header">
      <div>
        <h1>Khách hàng</h1>
      </div>
      <a class="button primary" href="#customers/new">
        <span class="icon i-plus" aria-hidden="true"></span>Đăng ký khách hàng
      </a>
    </header>

    <section class="panel" aria-label="Danh sách khách hàng">
      <form @submit.prevent="search">
        <fieldset class="search-form" :disabled="deleting">
          <div class="search-field">
            <label for="customer-keyword">Từ khóa tìm khách hàng</label>
            <div class="field-icon">
              <span class="icon i-search" aria-hidden="true"></span>
              <input id="customer-keyword" v-model="filters.q" type="search" maxlength="100"
                placeholder="Mã, tên, email hoặc SĐT" :aria-invalid="Boolean(fieldErrors.q)" />
            </div>
            <small v-if="fieldErrors.q" class="field-error">{{ fieldErrors.q }}</small>
          </div>
          <fieldset class="types">
            <legend>Phân loại</legend>
            <label><input v-model="filters.types" type="checkbox" value="1" /> Lead</label>
            <label><input v-model="filters.types" type="checkbox" value="2" /> Khách hàng</label>
            <small v-if="fieldErrors.types" class="field-error">{{ fieldErrors.types }}</small>
          </fieldset>
          <label>Ngày tạo từ
            <input v-model="filters.createdFrom" type="date" :aria-invalid="Boolean(fieldErrors.created_from)" />
            <small v-if="fieldErrors.created_from" class="field-error">{{ fieldErrors.created_from }}</small>
          </label>
          <label>Ngày tạo đến
            <input v-model="filters.createdTo" type="date" :aria-invalid="Boolean(fieldErrors.created_to)" />
            <small v-if="fieldErrors.created_to" class="field-error">{{ fieldErrors.created_to }}</small>
          </label>
          <label class="care"><input v-model="filters.needsCare" type="checkbox" /> Cần chăm sóc</label>
          <button type="submit" class="primary">Tìm kiếm</button>
          <button type="button" :disabled="!filters.q && !applied.q" @click="clearKeyword">Xóa từ khóa</button>
        </fieldset>
      </form>

      <p v-if="deleteMessage" class="banner banner--error" role="alert">{{ deleteMessage }}</p>
      <p v-if="loading" class="feedback" role="status">Đang tải dữ liệu…</p>
      <div v-else-if="errorMessage" class="feedback" role="alert">
        <p>{{ errorMessage }}</p>
        <button v-if="Object.keys(fieldErrors).length === 0" type="button" :disabled="deleting" @click="loadCustomers()">Thử lại</button>
      </div>
      <template v-else>
        <p class="result-count" role="status">{{ total }} kết quả</p>
        <p v-if="items.length === 0" class="feedback">
          <span class="icon i-users-round" aria-hidden="true"></span>
          {{ filtered ? 'Không tìm thấy khách hàng khớp với bộ lọc.' : 'Bạn chưa có khách hàng nào.' }}
        </p>
        <div v-else class="table-scroll" tabindex="0" role="region" aria-label="Bảng kết quả tìm kiếm khách hàng">
          <table aria-label="Kết quả tìm kiếm khách hàng">
            <thead>
              <tr>
                <th scope="col">STT</th>
                <th scope="col">Họ tên</th>
                <th scope="col">Mã khách hàng</th>
                <th scope="col">Phân loại</th>
                <th scope="col">Email</th>
                <th scope="col">Số điện thoại</th>
                <th scope="col">Facebook</th>
                <th scope="col">Số đơn</th>
                <th scope="col">Doanh thu</th>
                <th scope="col">Hẹn chăm sóc</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(customer, index) in items" :key="customer.id">
                <td data-label="STT">{{ (page - 1) * applied.perPage + index + 1 }}</td>
                <th scope="row">
                  <a :href="'#customer?id=' + customer.id">
                    <span class="initial" aria-hidden="true">{{ customer.name.trim().charAt(0).toUpperCase() }}</span>
                    {{ customer.name }}
                  </a>
                </th>
                <td class="row-note">{{ customer.code }}</td>
                <td class="row-status">
                  <span :class="['badge', { lead: customer.customer_type === 1 }]">
                    {{ customer.customer_type === 1 ? 'Lead' : 'Khách hàng' }}
                  </span>
                </td>
                <td data-label="Email">{{ customer.email ?? '—' }}</td>
                <td data-label="Điện thoại">{{ customer.phone ?? '—' }}</td>
                <td data-label="Facebook">
                  <a v-if="facebookLink(customer.facebook_url)" :href="facebookLink(customer.facebook_url)"
                    target="_blank" rel="noopener">Mở ↗</a>
                  <span v-else>—</span>
                </td>
                <td data-label="Số đơn">{{ customer.order_count }}</td>
                <td data-label="Doanh thu">{{ Number(customer.revenue) ? money.format(customer.revenue) + ' đ' : '—' }}</td>
                <td data-label="Hẹn chăm sóc">
                  <span :class="{ overdue: customer.next_contact_at && customer.next_contact_at.slice(0, 10) <= today }">
                    {{ customer.next_contact_at?.slice(0, 10) || '—' }}
                  </span>
                </td>
                <td class="row-actions">
                  <a :href="'#customers/edit?id=' + customer.id" :aria-label="'Sửa khách hàng ' + customer.name">Sửa</a>
                  <button type="button" class="delete-button" :disabled="deleting"
                    :aria-label="'Xóa khách hàng ' + customer.name" @click="removeCustomer(customer)">Xóa</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <nav class="pagination" aria-label="Phân trang khách hàng">
          <label>Dòng mỗi trang
            <select :value="applied.perPage" :disabled="deleting" @change="changePage(1, Number($event.target.value))">
              <option :value="10">10</option>
              <option :value="20">20</option>
            </select>
          </label>
          <button type="button" :disabled="deleting || page <= 1" @click="changePage(page - 1)">Trước</button>
          <span>Trang {{ page }} / {{ pageCount }}</span>
          <button type="button" :disabled="deleting || page >= pageCount" @click="changePage(page + 1)">Sau</button>
        </nav>
      </template>
    </section>
  </main>
</template>

<style scoped>
.search-field input { margin-top: 0; }
.search-form .types, .search-form .care { flex: initial; }
.search-form input[type="checkbox"] { width: auto; min-height: 0; margin: 0; }
.types label, .care, .row-actions, .pagination, .pagination label { display: flex; align-items: center; gap: 8px; }
.types label { min-height: 22px; }
.care { min-height: 44px; }
.overdue { color: var(--danger); background: #ffeded; border-radius: 6px; padding: 3px 6px; }
.row-actions { white-space: nowrap; }
.delete-button { color: var(--danger); }
.pagination { justify-content: flex-end; flex-wrap: wrap; padding: 16px 24px; }
.pagination select { width: auto; }
tbody a { display: inline-flex; align-items: center; gap: 11px; color: var(--ink); font-weight: 700; min-height: 44px; }
tbody a:hover { color: var(--primary); }
.initial { display: grid; place-items: center; background: #e2eeff; color: var(--primary); width: 35px; height: 35px; border-radius: 50%; }
tr:nth-child(3n + 2) .initial { background: #dff6ee; color: var(--success); }
tr:nth-child(3n) .initial { background: #fff0d7; color: #995203; }
tbody th { padding-block: 9px; }
@media (max-width: 700px) {
  tbody a { font-size: .95rem; }
  .initial { flex: none; }
  .row-note { margin: -6px 0 5px 46px; font-size: .8rem; }
  .table-scroll .row-status, .table-scroll .row-note { grid-column: 1 / -1; grid-row: auto; margin: 0; text-align: start; }
}
@media (max-width: 370px) {
  .initial { display: none; }
  .row-note { margin-left: 0; }
}
</style>
