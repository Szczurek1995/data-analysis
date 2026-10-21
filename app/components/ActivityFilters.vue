<script setup lang="ts">
import { useId } from 'vue';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ActivityFilters } from '~/utils/activity-filters';
import type { ActivityTypeWithCount } from '~/utils/types/types';

defineProps<{ modelValue: ActivityFilters; types: ActivityTypeWithCount[]; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: ActivityFilters] }>();
const id = useId();
</script>
<template>
  <div class="grid w-96 max-w-full grid-cols-2 gap-2 sm:gap-3" data-activity-filters>
    <div class="min-w-0">
      <label :for="id + '-type'" class="sr-only">Activity type</label>
      <Select :model-value="modelValue.type" :disabled="disabled" @update:model-value="emit('update:modelValue', { ...modelValue, type: String($event) })">
        <SelectTrigger :id="id + '-type'" class="w-full min-w-0 px-2 sm:px-3"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All ({{ types.reduce((sum, item) => sum + item.count, 0) }})</SelectItem>
          <SelectItem v-if="modelValue.type !== 'all' && !types.some(item => item.type === modelValue.type)" :value="modelValue.type">{{ modelValue.type }} (no activities)</SelectItem>
          <SelectItem v-for="item in types" :key="item.type" :value="item.type">{{ item.type }} ({{ item.count }})</SelectItem>
        </SelectContent>
      </Select>
    </div>
    <div class="min-w-0">
      <label :for="id + '-period'" class="sr-only">Period</label>
      <Select :model-value="modelValue.period" :disabled="disabled" @update:model-value="emit('update:modelValue', { ...modelValue, period: $event as ActivityFilters['period'] })">
        <SelectTrigger :id="id + '-period'" class="w-full min-w-0 px-2 sm:px-3"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem :value="4">4 weeks</SelectItem><SelectItem :value="12">12 weeks</SelectItem><SelectItem :value="52">52 weeks</SelectItem><SelectItem value="all">All history</SelectItem></SelectContent>
      </Select>
    </div>
  </div>
</template>
