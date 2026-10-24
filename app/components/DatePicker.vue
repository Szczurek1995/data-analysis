<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { CalendarDate, DateFormatter, getLocalTimeZone, today, type DateValue } from '@internationalized/date';
import { CalendarIcon } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import Calendar from '@/components/ui/calendar/Calendar.vue';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const props = defineProps<{ id?: string; disabled?: boolean; minValue?: DateValue; defaultPlaceholder?: DateValue }>();
const model = defineModel<CalendarDate | null>({ required: true });
const fallbackId = useId();
const open = ref(false);
const formatter = new DateFormatter('en-GB', { dateStyle: 'short' });
const placeholder = computed(() => model.value ?? props.defaultPlaceholder ?? today(getLocalTimeZone()));
function select(value: DateValue | DateValue[] | undefined) {
  if (!(value instanceof CalendarDate)) return;
  model.value = value;
  open.value = false;
}
</script>
<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button :id="id ?? fallbackId" type="button" variant="outline" :disabled="disabled" class="w-full min-w-0 justify-start gap-2 text-left font-normal" :class="{ 'text-muted-foreground': !model }">
        <CalendarIcon class="size-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 truncate">{{ model ? formatter.format(model.toDate(getLocalTimeZone())) : 'Pick a date' }}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <Calendar :model-value="model ?? undefined" :default-placeholder="placeholder" :min-value="minValue" :disabled="disabled" :week-starts-on="0" initial-focus @update:model-value="select" />
    </PopoverContent>
  </Popover>
</template>
