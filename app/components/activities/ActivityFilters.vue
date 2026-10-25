<script setup lang="ts">
import { computed, useId } from 'vue';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ActivityFilters } from '~/utils/activities/activity-filters';
import type { ActivityTypeWithCount } from '#shared/types/domain';

import { sportDefinition, sportId } from '#shared/utils/sports';
const props = defineProps<{ modelValue: ActivityFilters; types: ActivityTypeWithCount[]; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: ActivityFilters] }>();
const id = useId();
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
      <Select :model-value="modelValue.period" :disabled="disabled" @update:model-value="emit('update:modelValue', { ...modelValue, period: $event as ActivityFilters['period'] })">
        <SelectTrigger :id="id + '-period'"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem :value="4">4 weeks</SelectItem><SelectItem :value="12">12 weeks</SelectItem><SelectItem :value="52">52 weeks</SelectItem><SelectItem value="all">All history</SelectItem></SelectContent>
      </Select>
    </div>
  </div>
</template>
