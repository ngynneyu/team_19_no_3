<script setup>
import { computed, reactive, ref } from 'vue'
import { activityTypes, sqlTime, validateActivity } from '../services/activity.js'

const props = defineProps({
  serverTime: { type: String, required: true },
  defaultTime: { type: String, required: true },
  requestedAt: { type: Number, required: true },
  saving: Boolean,
  canSave: Boolean,
  errors: { type: Object, required: true },
})
const emit = defineEmits(['save', 'cancel'])
const form = reactive({
  activity_type: '',
  activity_at: props.defaultTime.replace(' ', 'T'),
  content: '',
  next_contact_at: '',
})
const localErrors = ref(null)
const messages = computed(() => localErrors.value ?? props.errors)

function submit(event) {
  if (props.saving || !props.canSave) return
  const data = {
    ...form,
    activity_at: sqlTime(form.activity_at),
    next_contact_at: sqlTime(form.next_contact_at),
  }
  const errors = validateActivity(data, props.serverTime, performance.now() - props.requestedAt)
  for (const field of ['activity_at', 'next_contact_at']) {
    const validity = event.target.elements[field].validity
    if (validity.badInput || validity.stepMismatch) errors[field] = 'Thời gian không hợp lệ.'
  }
  if (Object.keys(errors).length) {
    localErrors.value = errors
    return
  }
  localErrors.value = null
  emit('save', data)
}
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <fieldset :disabled="saving">
      <div>
        <label for="activity-type">Hình thức</label>
        <select id="activity-type" v-model="form.activity_type" required aria-describedby="type-error">
          <option value="">-- Chọn --</option>
          <option v-for="(label, i) in activityTypes" :key="label" :value="i + 1">{{ label }}</option>
        </select>
        <small id="type-error">{{ messages.activity_type }}</small>
      </div>
      <div>
        <label for="activity-at">Thời gian</label>
        <input id="activity-at" v-model="form.activity_at" type="datetime-local" name="activity_at"
          step="1" required aria-describedby="time-error" />
        <small id="time-error">{{ messages.activity_at }}</small>
      </div>
      <div class="content">
        <label for="activity-content">Nội dung</label>
        <textarea id="activity-content" v-model="form.content" rows="5" required aria-describedby="content-error"></textarea>
        <small id="content-error">{{ messages.content }}</small>
      </div>
      <div>
        <label for="activity-next">Hẹn chăm sóc tiếp</label>
        <input id="activity-next" v-model="form.next_contact_at" type="datetime-local" name="next_contact_at"
          step="1" aria-describedby="next-error" />
        <small id="next-error">{{ messages.next_contact_at }}</small>
      </div>
      <div class="actions">
        <button type="button" @click="emit('cancel')">Hủy</button>
        <button class="primary" type="submit" :disabled="!canSave">{{ saving ? 'Đang lưu…' : 'Lưu' }}</button>
      </div>
    </fieldset>
  </form>
</template>

<style scoped>
fieldset {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 18px;
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.content, .actions { grid-column: 1 / -1; }
label { display: block; margin-bottom: 6px; font-weight: 600; }
select, input, textarea {
  width: 100%;
  box-sizing: border-box;
  font: inherit;
  padding: 10px;
  border: 1px solid #94a3b8;
  border-radius: 6px;
  background: white;
}
textarea { resize: vertical; }
small { color: #b91c1c; }
.actions { display: flex; gap: 12px; justify-content: flex-end; }
</style>
