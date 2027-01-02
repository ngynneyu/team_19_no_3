<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import ReportCharts from './ReportCharts.vue'
import { hasReportActivity } from '../services/reportCharts.js'
import { api, ApiError } from '../services/api.js'
import { defaultPeriod, displayMonth, apiMonth, periodErrors, validReport, number, money, percent } from '../services/report.js'

const props = defineProps({ period: Object, sessionMarker: { type: String, required: true } })
const emit = defineEmits(['access-denied', 'period', 'session-changed', 'session-confirmed', 'session-unavailable'])
const defaults = defaultPeriod()
const filter = reactive({
  from: displayMonth(props.period?.from ?? defaults.from),
  to: displayMonth(props.period?.to ?? defaults.to),
})
const fields = { from: 'Từ tháng', to: 'Đến tháng' }
const picker = ref(null)
const picking = ref('from')
const year = ref(null)
const limit = ref(defaults.to)
const currentYear = computed(() => Number(limit.value.slice(0, 4)))
let rollover

function stopRollover() {
  clearTimeout(rollover)
}

function refreshLimit() {
  stopRollover()
  const now = new Date()
  limit.value = defaultPeriod(now).to
  const [y, m] = limit.value.split('-').map(Number)
  // Midnight on the first of next month in Vietnam (+07). Cap at the browser timer limit.
  const delay = Date.UTC(y, m, 1, -7) - now.getTime()
  rollover = setTimeout(refreshLimit, Math.min(Math.max(50, delay), 2147483647))
}

// Native month controls follow the browser locale even on a Vietnamese page.
async function chooseMonth(key) {
  refreshLimit()
  picking.value = key
  const selected = Number(apiMonth(filter[key]).slice(0, 4))
  year.value = Number.isInteger(selected) && selected >= 1000 && selected <= currentYear.value ? selected : currentYear.value
  await nextTick()
  picker.value?.showModal()
}

function selectMonth(month) {
  filter[picking.value] = String(month).padStart(2, '0') + '/' + year.value
  editPeriod()
  picker.value.close()
}

const cards = [
  ['total_customers', 'Tổng khách hàng', number],
  ['new_customers', 'Khách hàng mới', number],
  ['conversion', 'Tỷ lệ chuyển đổi', percent],
  ['revenue', 'Doanh thu', money],
  ['orders', 'Số đơn hàng', number],
  ['average', 'Giá trị đơn trung bình', money],
  ['debt', 'Còn phải thu', money],
]
const columns = [
  ['new_customers', 'Khách hàng mới', number], ['converted', 'Chuyển đổi', number],
  ['total_customers', 'Tổng khách lũy kế', number], ['revenue', 'Doanh thu', money],
  ['paid', 'Đã thu', money], ['orders', 'Số đơn', number],
]
const data = ref(null)
const loading = ref(false)
const failed = ref(false)
const errors = ref({})
let controller

function editPeriod() {
  invalidate()
  emit('period', { from: apiMonth(filter.from), to: apiMonth(filter.to), draft: true })
}

function invalidate() {
  controller?.abort()
  data.value = null
  loading.value = false
  failed.value = false
  errors.value = {}
}

// Another tab can replace the login cookie without a focus or storage event.
async function sameSession(signal) {
  if (signal.aborted) return false
  try {
    const { data } = await api.getSession({ signal })
    if (signal.aborted) return false
    if (data?.role === 'admin') {
      emit('access-denied', 'Vui lòng đăng nhập bằng tài khoản User.', 'wrong_role')
    } else if (data?.role !== 'user' || !/^[a-f0-9]{32}$/.test(data.session_marker)) {
      emit('session-unavailable')
    } else if (data.session_marker !== props.sessionMarker) {
      emit('session-changed')
    } else {
      emit('session-confirmed')
      return true
    }
  } catch (error) {
    if (signal.aborted) return false
    if (error instanceof ApiError && error.kind === 'http' && error.status === 401) {
      emit('access-denied', 'Vui lòng đăng nhập lại.', 'session_required')
    } else {
      emit('session-unavailable')
    }
  }
  return false
}

async function search() {
  invalidate()
  const period = { from: apiMonth(filter.from), to: apiMonth(filter.to) }
  emit('period', period)
  errors.value = periodErrors(period)
  for (const key of Object.keys(fields)) {
    filter[key] = displayMonth(period[key])
  }
  if (Object.keys(errors.value).length) return
  controller = new AbortController()
  const { signal } = controller
  loading.value = true
  try {
    const result = await api.getReport({ ...period, signal })
    if (!await sameSession(signal) || signal.aborted) return
    if (result.status !== 200 || result.code !== 200 || !validReport(result.data, period)) {
      failed.value = true
      return
    }
    data.value = result.data
  } catch (error) {
    if (!await sameSession(signal) || signal.aborted) return
    if (error instanceof ApiError && error.kind === 'http' && error.code === error.status) {
      const reason = error.errors?.reason
      if (error.status === 403 && ['wrong_role', 'session_required'].includes(reason)) {
        emit('access-denied', reason === 'wrong_role'
          ? 'Vui lòng đăng nhập bằng tài khoản User.' : 'Vui lòng đăng nhập lại.', reason)
        return
      }
      if (error.status === 422) {
        for (const key of Object.keys(fields)) {
          const message = error.errors?.[key]
          if (typeof message === 'string' && message.trim()) errors.value[key] = message
        }
        if (Object.keys(errors.value).length) return
      }
    }
    failed.value = true
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

onMounted(() => { if (!props.period?.draft) return search() })
onBeforeUnmount(() => {
  stopRollover()
  controller?.abort()
})
</script>

<template>
  <main class="workspace-main report">
    <header class="page-header">
      <div>
        <h1>Báo cáo</h1>
        <p>Chọn khoảng thời gian từ 1 đến 24 tháng.</p>
      </div>
      <form novalidate @submit.prevent="search">
        <div v-for="(label, key) in fields" :key="key">
          <label :for="key">{{ label }}</label>
          <div class="month-field">
            <input :id="key" v-model="filter[key]" :name="key" type="text" required placeholder="MM/YYYY"
              :aria-invalid="!!errors[key]" :aria-describedby="errors[key] ? key + '-error' : undefined"
              @input="editPeriod" />
            <button type="button" :aria-label="'Chọn ' + label.toLowerCase()" aria-haspopup="dialog"
              class="icon-button" @click="chooseMonth(key)">
              <span class="icon i-calendar-clock" aria-hidden="true"></span>
            </button>
          </div>
          <p v-if="errors[key]" :id="key + '-error'" class="field-error" role="alert">{{ errors[key] }}</p>
        </div>
        <button class="btn-primary" type="submit">Xem báo cáo</button>
      </form>
    </header>

    <dialog ref="picker" @close="stopRollover" aria-labelledby="month-title">
      <h2 id="month-title">{{ fields[picking] }}</h2>
      <div class="years">
        <button type="button" aria-label="Năm trước" :disabled="year <= 1000" @click="year--">‹</button>
        <strong aria-live="polite">Năm {{ year }}</strong>
        <button type="button" aria-label="Năm sau" :disabled="year >= currentYear" @click="year++">›</button>
      </div>
      <div class="months">
        <button v-for="m in 12" :key="m" type="button" @click="selectMonth(m)"
          :aria-pressed="filter[picking] === String(m).padStart(2, '0') + '/' + year"
          :disabled="year === currentYear && m > Number(limit.slice(5))">Tháng {{ m }}</button>
      </div>
      <button type="button" @click="picker.close()">Đóng</button>
    </dialog>

    <p v-if="loading" class="panel feedback" role="status">Đang tải báo cáo…</p>
    <div v-else-if="failed" class="banner banner--error" role="alert">
      Không thể tải báo cáo. Vui lòng thử lại.
      <button type="button" @click="search">Thử lại</button>
    </div>
    <template v-else-if="data">
      <p v-if="!hasReportActivity(data)" class="banner" role="status">
        Chưa có dữ liệu trong khoảng thời gian này.
      </p>
      <dl class="metrics" :class="{ 'wide-debt': String(data.kpi.debt).length > 9 }" aria-label="Tổng quan">
        <div v-for="[key, label, format] in cards" :key="key" class="panel" :data-kpi="key">
          <dt>{{ label }}</dt>
          <dd :style="format === money ? { '--digits': String(data.kpi[key]).length } : null">
            {{ format(data.kpi[key]) }}
          </dd>
          <dd v-if="key === 'conversion'">{{ number(data.kpi.converted) }} khách đã chuyển đổi</dd>
          <dd v-else-if="key === 'debt'">{{ number(data.kpi.debt_count) }} đơn còn nợ · Mọi thời điểm</dd>
          <dd v-else-if="key in data.kpi.change">
            <strong :class="{ up: data.kpi.change_direction[key] > 0, down: data.kpi.change_direction[key] < 0 }">
              {{ data.kpi.change_direction[key] > 0 ? '▲' : data.kpi.change_direction[key] < 0 ? '▼' : '' }}
              {{ percent(data.kpi.change[key]) }}
            </strong>
            so với {{ key === 'total_customers' ? 'đầu kỳ' : 'kỳ trước' }}
          </dd>
          <dd v-else>Không tính đơn hủy</dd>
        </div>
      </dl>

      <ReportCharts v-if="hasReportActivity(data)" :report="data" />

      <section class="panel">
        <h2 id="monthly">Số liệu theo tháng</h2>
        <div class="scroll" role="region" aria-labelledby="monthly" tabindex="0">
          <table aria-labelledby="monthly">
            <thead><tr>
              <th scope="col">Tháng</th>
              <th v-for="[key, label] in columns" :key="key" scope="col">{{ label }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="(month, i) in data.months" :key="month">
                <th scope="row">{{ displayMonth(month, '-') }}</th>
                <td v-for="[key, label, format] in columns" :key="key" :data-label="label">{{ format(data[key][i]) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <h2 id="ranking">Top 5 khách hàng theo doanh thu</h2>
        <p v-if="!data.top_customers.length" class="muted">Không có đơn hàng hợp lệ trong kỳ.</p>
        <div v-else class="scroll" role="region" aria-labelledby="ranking" tabindex="0">
          <table aria-labelledby="ranking">
            <thead><tr>
              <th scope="col">Mã</th><th scope="col" class="name">Tên khách hàng</th>
              <th scope="col">Số đơn</th><th scope="col">Doanh thu</th><th scope="col">Tỷ trọng</th>
            </tr></thead>
            <tbody>
              <tr v-for="c in data.top_customers" :key="c.id">
                <th scope="row">{{ c.code }}</th>
                <td class="name"><a :href="'#customer?id=' + c.id">{{ c.name.trim() || c.code }}</a></td>
                <td data-label="Số đơn">{{ number(c.orders) }}</td>
                <td data-label="Doanh thu">{{ money(c.revenue) }}</td>
                <td data-label="Tỷ trọng">{{ percent(c.share) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.report { font-variant-numeric: tabular-nums; }
form { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 12px; }
form > div { flex: 1; min-width: 150px; max-width: 210px; }
form > button { margin-top: 29px; min-height: 46px; }
.month-field { position: relative; }
.month-field input[type="text"] { padding-right: 44px; }
.month-field .icon-button { position: absolute; top: 1px; right: 1px; color: var(--muted); }
.page-header .field-error { color: var(--danger); font-size: .85rem; }
dialog { width: min(380px, 95vw); padding: 18px; border: 0; border-radius: var(--radius); color: var(--ink); }
dialog::backdrop { background: #18243c66; }
dialog h2 { padding: 0 0 14px; }
.years { display: flex; align-items: center; justify-content: space-between; }
.years button { font-size: 1.3rem; width: 44px; }
.months { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin: 14px 0; }
.months button { padding-inline: 2px; }
.months [aria-pressed="true"] { color: white; background: var(--primary); }
.metrics { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 14px; margin-top: 18px; }
.metrics > div { grid-column: span 3; padding: 18px; overflow-wrap: anywhere; container-type: inline-size; }
.metrics > div:nth-child(-n+3) { grid-column: span 2; }
@media (min-width: 1420px) {
  .metrics { grid-template-columns: repeat(24, minmax(0, 1fr)); }
  .metrics > div:nth-child(-n+3), .metrics [data-kpi="revenue"] { grid-column: span 8; }
  .metrics [data-kpi="orders"] { grid-column: span 4; }
  .metrics [data-kpi="average"] { grid-column: span 7; }
  .metrics [data-kpi="debt"] { grid-column: span 5; }
  .wide-debt [data-kpi="revenue"], .wide-debt [data-kpi="debt"] { grid-column: span 7; }
  .wide-debt [data-kpi="average"] { grid-column: span 6; }
}
dt { font-weight: 650; font-size: .93rem; }
dd:first-of-type { font-weight: 750; font-size: clamp(1.3rem, 1.8vw, 1.7rem); margin: 6px 0; }
.metrics :is([data-kpi="revenue"], [data-kpi="average"], [data-kpi="debt"]) dd:first-of-type {
  /* Budget for tabular digits, thousands separators and the currency in the card's content width. */
  font-size: min(clamp(1.3rem, 1.8vw, 1.7rem), 120cqi / var(--digits));
  white-space: nowrap;
}
dd + dd { color: var(--muted); font-size: .85rem; }
[data-kpi="revenue"] dd:first-of-type { color: var(--primary); }
.up { color: var(--success); }
.down { color: var(--danger); }
section { margin-top: 22px; }
h2 { padding: 18px 20px; }
section > p { padding: 0 20px 20px; }
.scroll { overflow: auto; border-radius: 0 0 var(--radius) var(--radius); }
table { font-size: .9rem; white-space: nowrap; }
th, td { text-align: right; padding: 12px 16px; }
th:first-child, .name { text-align: left; }
tbody th { font-weight: 650; background: transparent; color: var(--ink); }
.name { white-space: normal; overflow-wrap: anywhere; min-width: 160px; max-width: 32ch; }
@media (max-width: 760px) {
  form { width: 100%; }
  form > div { max-width: none; }
  form > button { width: 100%; margin: 0; }
  .metrics { gap: 10px; grid-template-columns: 1fr; }
  .metrics > div, .metrics > div:nth-child(-n+3) { grid-column: span 1; padding: 14px; }
  table, tbody, tr, tbody th, td { display: block; }
  thead { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
  tr { border-top: 1px solid var(--line); padding: 12px 16px; }
  th, td { white-space: normal; padding: 4px 0; border: 0; overflow-wrap: anywhere; }
  td[data-label] { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  td[data-label]::before { content: attr(data-label); color: var(--muted); }
}
</style>
