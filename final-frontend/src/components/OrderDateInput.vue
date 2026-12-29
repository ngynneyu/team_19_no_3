<script setup>
import { ref } from 'vue'
import { formatOrderDate, parseOrderDate } from '../services/order.js'

defineProps({ id: String, label: String, invalid: Boolean })
const text = defineModel({ type: String, required: true })
const calendar = ref(null)
</script>

<template>
  <div class="order-date">
    <input :id="id" v-model="text" type="text" placeholder="dd-mm-yyyy" :aria-invalid="invalid"
      aria-description="dd-mm-yyyy" autocomplete="off" />
    <input ref="calendar" type="date" tabindex="-1" aria-hidden="true"
      :value="parseOrderDate(text) || ''" @input="text = formatOrderDate($event.target.value)" />
    <button type="button" :aria-label="'Chọn lịch cho ' + label" @click="calendar.showPicker()">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 2v6m10-6v6M3 11h18" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.order-date { position: relative; }
.order-date input[type="text"] { padding-right: 42px; }
.order-date input[type="date"], .order-date button {
  position: absolute;
  inset: 1px 1px 1px auto;
  width: 38px;
  min-height: 0;
  padding: 0;
  margin: 0;
}
.order-date input[type="date"] { opacity: 0; pointer-events: none; }
.order-date button { display: grid; place-items: center; background: transparent; color: #52647d; border: 0; }
.order-date button:hover { color: var(--primary); }
</style>
