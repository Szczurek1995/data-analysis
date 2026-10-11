<template>
  <div class="grid grid-cols-2 gap-3">
    <div class="grid gap-2">
      <Label :for="startId">From</Label>
      <Popover v-model:open="startOpen">
        <PopoverTrigger as-child>
          <Button
              :id="startId" type="button" variant="outline" :disabled="disabled"
            class="w-full justify-start gap-2 text-left font-normal">
            <CalendarIcon class="size-4 shrink-0" />
            {{ startDate ? formatter.format(startDate.toDate(getLocalTimeZone())) : 'Pick a date' }}
          </Button>
        </PopoverTrigger>
        <PopoverContent class="w-auto p-0" align="start">
          <Calendar
              :model-value="startDate" :default-placeholder="startDate ?? endDate ?? maximumDate"
            :max-value="endDate ?? maximumDate" :disabled="disabled" :week-starts-on="0" initial-focus
            @update:model-value="selectStart" />
        </PopoverContent>
      </Popover>
    </div>
    <div class="grid gap-2">
      <Label :for="endId">To</Label>
      <Popover v-model:open="endOpen">
        <PopoverTrigger as-child>
          <Button
              :id="endId" type="button" variant="outline" :disabled="disabled"
            class="w-full justify-start gap-2 text-left font-normal">
            <CalendarIcon class="size-4 shrink-0" />
            {{ endDate ? formatter.format(endDate.toDate(getLocalTimeZone())) : 'Pick a date' }}
          </Button>
        </PopoverTrigger>
        <PopoverContent class="w-auto p-0" align="start">
          <Calendar
              :model-value="endDate" :default-placeholder="endDate ?? startDate ?? maximumDate"
            :min-value="startDate" :max-value="maximumDate" :disabled="disabled" :week-starts-on="0" initial-focus
            @update:model-value="selectEnd" />
        </PopoverContent>
      </Popover>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { CalendarDate, DateFormatter, getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date';
import { CalendarIcon } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import Calendar from '@/components/ui/calendar/Calendar.vue';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const props = defineProps<{ start: string; end: string; disabled: boolean }>();
const emit = defineEmits<{
  'update:start': [date: string];
  'update:end': [date: string];
}>();
const startOpen = ref(false);
const endOpen = ref(false);
const startId = useId();
const endId = useId();
const maximumDate = today(getLocalTimeZone());
const formatter = new DateFormatter('en-GB', { dateStyle: 'short' });
function calendarDate(value: string): CalendarDate | undefined {
  try {
    const date = value ? parseDate(value) : undefined;
    return date && date.compare(maximumDate) <= 0 ? date : undefined;
  } catch {
    return undefined;
  }
}
const startDate = computed(() => calendarDate(props.start));
const endDate = computed(() => calendarDate(props.end));
function selectStart(value: DateValue | DateValue[] | undefined) {
  if (!(value instanceof CalendarDate) || value.compare(maximumDate) > 0) return;
  emit('update:start', value.toString());
  startOpen.value = false;
}
function selectEnd(value: DateValue | DateValue[] | undefined) {
  if (!(value instanceof CalendarDate) || value.compare(maximumDate) > 0) return;
  emit('update:end', value.toString());
  endOpen.value = false;
}
</script>