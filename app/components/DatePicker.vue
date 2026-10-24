<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { CalendarDate, DateFormatter, getLocalTimeZone, today, type DateValue } from '@internationalized/date';
import { CalendarIcon } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import Calendar from '@/components/ui/calendar/Calendar.vue';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formControlClasses } from '@/components/ui/form-control';
import { cn } from '@/lib/utils';

defineOptions({ inheritAttrs: false });

const props = defineProps<{ id?: string; disabled?: boolean; minValue?: DateValue; maxValue?: DateValue; defaultPlaceholder?: DateValue }>();
const model = defineModel<CalendarDate | null>({ required: true });
const fallbackId = useId();
const open = ref(false);
const formatter = new DateFormatter('en-GB', { dateStyle: 'short' });
const placeholder = computed(() => {
  const date = model.value ?? props.defaultPlaceholder ?? today(getLocalTimeZone());
  if (props.minValue && date.compare(props.minValue) < 0) return props.minValue;
  if (props.maxValue && date.compare(props.maxValue) > 0) return props.maxValue;
  return date;
});
function select(value: DateValue | DateValue[] | undefined) {
  if (props.disabled || !(value instanceof CalendarDate) || (props.minValue && value.compare(props.minValue) < 0) || (props.maxValue && value.compare(props.maxValue) > 0)) return;
  model.value = value;
  open.value = false;
}
</script>
<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button v-bind="$attrs" :id="id ?? fallbackId" type="button" variant="outline" :disabled="disabled" :class="cn(formControlClasses, 'h-9 justify-start gap-2 px-3 text-left font-normal hover:bg-background hover:text-foreground', { 'text-muted-foreground': !model })">
        <CalendarIcon class="size-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 truncate">{{ model ? formatter.format(model.toDate(getLocalTimeZone())) : 'Pick a date' }}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <Calendar :model-value="model ?? undefined" :default-placeholder="placeholder" :min-value="minValue" :max-value="maxValue" :disabled="disabled" :week-starts-on="0" initial-focus @update:model-value="select" />
    </PopoverContent>
  </Popover>
</template>
