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
  <main class="workspace-main">
    <header class="page-header">
      <div>
        <h1>Khách hàng</h1>
        <p>Chọn tên khách hàng để xem lịch sử chăm sóc.</p>
      </div>
      <a class="button primary" href="#customers/new">
        <span class="icon i-plus" aria-hidden="true"></span>Đăng ký khách hàng
      </a>
    </header>

    <section class="panel" aria-label="Danh sách khách hàng">
      <form class="search-form" @submit.prevent="loadCustomers(keyword.trim())">
        <div class="search-field">
          <label for="customer-keyword" class="sr-only">Từ khóa tìm khách hàng</label>
          <div class="field-icon">
            <span class="icon i-search" aria-hidden="true"></span>
            <input id="customer-keyword" v-model="keyword" type="search" maxlength="100"
              placeholder="Mã, tên, email hoặc SĐT" />
          </div>
        </div>
        <button type="submit" class="primary">Tìm kiếm</button>
        <button type="button" :disabled="!keyword && !searchedKeyword" @click="clearKeyword">Xóa từ khóa</button>
      </form>

      <p v-if="loading" class="feedback" role="status">Đang tải dữ liệu…</p>
      <div v-else-if="errorMessage" class="feedback" role="alert">
        <p>{{ errorMessage }}</p>
        <button type="button" @click="loadCustomers(searchedKeyword)">Thử lại</button>
      </div>
      <template v-else>
        <p class="result-count" role="status">{{ total }} kết quả</p>
        <p v-if="items.length === 0" class="feedback">
          <span class="icon i-users-round" aria-hidden="true"></span>
          {{ searchedKeyword ? 'Không tìm thấy khách hàng khớp với từ khóa.' : 'Bạn chưa có khách hàng nào.' }}
        </p>
        <div v-else class="table-scroll" tabindex="0" role="region" aria-label="Bảng kết quả tìm kiếm khách hàng">
          <table aria-label="Kết quả tìm kiếm khách hàng">
            <thead>
              <tr>
                <th scope="col">Họ tên</th>
                <th scope="col">Mã khách hàng</th>
                <th scope="col">Phân loại</th>
                <th scope="col">Email</th>
                <th scope="col">Số điện thoại</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="customer in items" :key="customer.id">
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
                <td><a :href="'#customers/edit?id=' + customer.id" :aria-label="'Sửa khách hàng ' + customer.name">Sửa</a></td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.search-field input { margin-top: 0; }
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
}
@media (max-width: 370px) {
  .initial { display: none; }
  .row-note { margin-left: 0; }
}
</style>
