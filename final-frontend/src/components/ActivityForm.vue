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
  <form class="panel panel-body" novalidate @submit.prevent="submit">
    <fieldset :disabled="saving">
      <div>
        <label for="activity-type">Hình thức</label>
        <select id="activity-type" :aria-invalid="!!messages.activity_type" v-model="form.activity_type" required aria-describedby="type-error">
          <option value="">-- Chọn --</option>
          <option v-for="(label, i) in activityTypes" :key="label" :value="i + 1">{{ label }}</option>
        </select>
        <small id="type-error" class="error">{{ messages.activity_type }}</small>
      </div>
      <div>
        <label for="activity-at">Thời gian</label>
        <input id="activity-at" :aria-invalid="!!messages.activity_at" v-model="form.activity_at" type="datetime-local" name="activity_at"
          step="1" required aria-describedby="time-error" />
        <small id="time-error" class="error">{{ messages.activity_at }}</small>
      </div>
      <div class="content">
        <label for="activity-content">Nội dung</label>
        <textarea id="activity-content" :aria-invalid="!!messages.content" v-model="form.content" rows="5" required aria-describedby="content-error"></textarea>
        <small id="content-error" class="error">{{ messages.content }}</small>
      </div>
      <div>
        <label for="activity-next">Hẹn chăm sóc tiếp</label>
        <input id="activity-next" :aria-invalid="!!messages.next_contact_at" v-model="form.next_contact_at" type="datetime-local" name="next_contact_at"
          step="1" aria-describedby="next-error" />
        <small id="next-error" class="error">{{ messages.next_contact_at }}</small>
      </div>
      <div class="actions">
        <button type="button" @click="emit('cancel')">Hủy</button>
        <button class="primary" type="submit" :disabled="!canSave">{{ saving ? 'Đang lưu…' : 'Lưu' }}</button>
      </div>
    </fieldset>
  </form>
</template>

<style scoped>
fieldset { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.content, .actions { grid-column: 1 / -1; }
.actions { margin: 4px 0 0; padding-top: 18px; border-top: 1px solid var(--line); }
.actions button { min-width: 100px; }
fieldset > div { min-width: 0; }
@media (max-width: 700px) {
  fieldset { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 420px) {
  input[type="datetime-local"] { font-size: .875rem; padding-inline: 8px; }
}
</style>
