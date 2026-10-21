<script setup lang="ts">
import { useId } from 'vue';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { DashboardFilters } from '~/utils/custom-dashboard';
defineProps<{ modelValue: DashboardFilters; types: string[]; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: DashboardFilters] }>();
const id = useId();
</script>
<template>
  <div class="grid w-96 max-w-full grid-cols-2 gap-2 sm:gap-3">
    <div class="min-w-0">
      <label :for="id + '-type'" class="sr-only">Activity type</label>
      <Select :model-value="modelValue.type" :disabled="disabled" @update:model-value="emit('update:modelValue', { ...modelValue, type: String($event) })">
        <SelectTrigger :id="id + '-type'" class="w-full min-w-0"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">All activities</SelectItem><SelectItem v-if="modelValue.type !== 'all' && !types.includes(modelValue.type)" :value="modelValue.type">{{ modelValue.type }} (no activities)</SelectItem><SelectItem v-for="type in types" :key="type" :value="type">{{ type }}</SelectItem></SelectContent>
      </Select>
    </div>
    <div class="min-w-0">
      <label :for="id + '-period'" class="sr-only">Period</label>
      <Select :model-value="modelValue.period" :disabled="disabled" @update:model-value="emit('update:modelValue', { ...modelValue, period: $event as DashboardFilters['period'] })">
        <SelectTrigger :id="id + '-period'" class="w-full min-w-0"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem :value="4">4 weeks</SelectItem><SelectItem :value="12">12 weeks</SelectItem><SelectItem :value="52">52 weeks</SelectItem><SelectItem value="all">All history</SelectItem></SelectContent>
      </Select>
    </div>
  </div>
</template>
