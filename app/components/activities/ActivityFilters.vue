<script setup lang="ts">
import { computed, ref, watch, useId } from 'vue';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { activityPeriodLabel, validActivityRange, type ActivityFilters } from '~/utils/activities/activity-filters';
import { localDay, shiftDay } from '~/utils/training/metrics';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import ActivityDateRangePicker from './ActivityDateRangePicker.vue';
import type { ActivityTypeWithCount } from '#shared/types/domain';

import { sportDefinition, sportId } from '#shared/utils/sports';
const props = defineProps<{ modelValue: ActivityFilters; types: ActivityTypeWithCount[]; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: ActivityFilters] }>();
const id = useId();
const rangeOpen = ref(false), rangeStart = ref(''), rangeEnd = ref('');
const validRange = computed(() => validActivityRange({ start: rangeStart.value, end: rangeEnd.value }));
function openRange() {
  rangeEnd.value = props.modelValue.range?.end ?? localDay(new Date());
  rangeStart.value = props.modelValue.range?.start ?? shiftDay(rangeEnd.value, -27);
  rangeOpen.value = true;
}
function selectPeriod(value: unknown) {
  if (value === 'custom') { openRange(); return; }
  emit('update:modelValue', { type: props.modelValue.type, period: value as ActivityFilters['period'] });
}
function applyRange() {
  if (!validRange.value || props.disabled) return;
  emit('update:modelValue', { ...props.modelValue, period: 'custom', range: { start: rangeStart.value, end: rangeEnd.value } });
  rangeOpen.value = false;
}
function restorePeriodFocus(event: Event) { event.preventDefault(); document.getElementById(id + '-period')?.focus(); }
function keepRangeFocus(event: Event) { if (rangeOpen.value) event.preventDefault(); }
watch(() => props.disabled, value => { if (value) rangeOpen.value = false; });
const typeOptions = computed(() => {
  const grouped = new Map<string, number>();
  props.types.forEach(item => grouped.set(sportId(item.type), (grouped.get(sportId(item.type)) ?? 0) + item.count));
  const items = [...grouped].map(([type, count]) => ({ type, count })).map(item => ({ value: item.type, label: `${sportDefinition(item.type).label} (${item.count})` }));
  if (props.modelValue.type !== 'all' && !grouped.has(sportId(props.modelValue.type))) {
    items.unshift({ value: props.modelValue.type, label: `${sportDefinition(props.modelValue.type).label} (no activities)` });
  }
  return [{ value: 'all', label: `All (${props.types.reduce((sum, item) => sum + item.count, 0)})` }, ...items];
});
// Async options may mount after the saved value. Render the label from the same
// reactive source as the items instead of Select's mount-time text registry.
const selectedTypeLabel = computed(() => typeOptions.value.find(item => item.value === props.modelValue.type)?.label);
</script>
<template>
  <div class="grid w-96 max-w-full grid-cols-2 gap-2 sm:gap-3" data-activity-filters>
    <div class="min-w-0">
      <Label :for="id + '-type'" class="sr-only">Activity type</Label>
      <Select :model-value="modelValue.type" :disabled="disabled" @update:model-value="emit('update:modelValue', { ...modelValue, type: String($event) })">
        <SelectTrigger :id="id + '-type'"><SelectValue>{{ selectedTypeLabel }}</SelectValue></SelectTrigger>
        <SelectContent>
          <SelectItem v-for="item in typeOptions" :key="item.value" :value="item.value">{{ item.label }}</SelectItem>
        </SelectContent>
      </Select>
    </div>
    <div class="min-w-0">
      <Label :for="id + '-period'" class="sr-only">Period</Label>
      <Select :model-value="modelValue.period" :disabled="disabled" @update:model-value="selectPeriod">
        <SelectTrigger :id="id + '-period'"><SelectValue /></SelectTrigger>
        <SelectContent @close-auto-focus="keepRangeFocus"><SelectItem :value="4">4 weeks</SelectItem><SelectItem :value="12">12 weeks</SelectItem><SelectItem :value="52">52 weeks</SelectItem><SelectItem value="all">All history</SelectItem><SelectItem value="custom">Custom range</SelectItem></SelectContent>
      </Select>
    </div>
    <div v-if="modelValue.period === 'custom'" class="col-span-2 flex flex-wrap items-center gap-2 text-sm"><span>{{ activityPeriodLabel(modelValue) }}</span><Button variant="outline" size="sm" :disabled="disabled" @click="openRange">Edit range</Button></div>
    <Dialog v-model:open="rangeOpen">
      <DialogContent size="lg" @close-auto-focus="restorePeriodFocus">
        <template #header><DialogHeader><DialogTitle>Custom activity range</DialogTitle><DialogDescription>Choose inclusive dates for Table, Charts and Custom. Calendar and recurring goals use their own periods.</DialogDescription></DialogHeader></template>
        <form :id="id + '-range'" class="space-y-4" @submit.prevent="applyRange">
          <ActivityDateRangePicker v-model:start="rangeStart" v-model:end="rangeEnd" :disabled="disabled" />
          <p v-if="!validRange" role="alert" class="text-sm text-destructive">Choose both dates in order, ending today or earlier.</p>
        </form>
        <template #footer><Button variant="outline" @click="rangeOpen = false">Cancel</Button><Button type="submit" :form="id + '-range'" :disabled="disabled || !validRange">Apply</Button></template>
      </DialogContent>
    </Dialog>
  </div>
</template>
