<template>
  <div class="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
    <FormField v-slot="{ controlAttrs }" label="From"><DatePicker v-bind="controlAttrs" :model-value="startDate" :disabled="disabled" :default-placeholder="endDate ?? maximumDate" :max-value="endDate ?? maximumDate" @update:model-value="selectStart" /></FormField>
    <FormField v-slot="{ controlAttrs }" label="To"><DatePicker v-bind="controlAttrs" :model-value="endDate" :disabled="disabled" :default-placeholder="startDate ?? maximumDate" :min-value="startDate ?? undefined" :max-value="maximumDate" @update:model-value="selectEnd" /></FormField>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { getLocalTimeZone, parseDate, today, type CalendarDate } from '@internationalized/date';
import FormField from '../shared/FormField.vue';
import DatePicker from '../shared/DatePicker.vue';

const props = withDefaults(defineProps<{ start: string; end: string; disabled?: boolean }>(), { disabled: false });
const emit = defineEmits<{
  'update:start': [date: string];
  'update:end': [date: string];
}>();
const maximumDate = today(getLocalTimeZone());
function calendarDate(value: string): CalendarDate | null {
  try {
    const date = value ? parseDate(value) : null;
    return date && date.compare(maximumDate) <= 0 ? date : null;
  } catch {
    return null;
  }
}
const startDate = computed(() => calendarDate(props.start));
const endDate = computed(() => calendarDate(props.end));
function selectStart(value: CalendarDate | null) {
  if (!value || value.compare(maximumDate) > 0 || (endDate.value && value.compare(endDate.value) > 0)) return;
  emit('update:start', value.toString());
}
function selectEnd(value: CalendarDate | null) {
  if (!value || value.compare(maximumDate) > 0 || (startDate.value && value.compare(startDate.value) < 0)) return;
  emit('update:end', value.toString());
}
</script>
