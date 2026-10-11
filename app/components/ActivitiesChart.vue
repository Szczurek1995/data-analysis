<template>
  <div class="min-w-0 space-y-5">
    <div class="activity-card grid grid-cols-2 items-end gap-2 p-3 sm:flex sm:flex-wrap sm:gap-4 sm:p-5">
      <div class="flex min-w-0 flex-col gap-1 sm:min-w-36 sm:flex-none sm:gap-2">
        <label :for="typeId" class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Activity type</label>
        <Select v-model="selectedType">
          <SelectTrigger :id="typeId" class="w-full min-w-0 px-2 sm:w-48 sm:px-3"><SelectValue placeholder="All activities" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All activities</SelectItem><SelectItem v-for="type in availableTypes" :key="type" :value="type">{{ type }}</SelectItem></SelectContent>
        </Select>
      </div>
      <div class="flex min-w-0 flex-col gap-1 sm:min-w-36 sm:flex-none sm:gap-2">
        <label :for="periodId" class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Period</label>
        <Select v-model="period">
          <SelectTrigger :id="periodId" class="w-full min-w-0 px-2 sm:w-44 sm:px-3"><SelectValue placeholder="12 weeks" /></SelectTrigger>
          <SelectContent><SelectItem :value="4">4 weeks</SelectItem><SelectItem :value="12">12 weeks</SelectItem><SelectItem :value="52">52 weeks</SelectItem><SelectItem value="all">All history</SelectItem></SelectContent>
        </Select>
      </div>
      <p class="col-span-2 w-full text-xs text-muted-foreground sm:ml-auto sm:w-auto">{{ data.monthly ? 'Grouped by month' : 'Weeks start on Monday · current week is partial' }}</p>
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div v-for="item in summaries" :key="item.label" class="activity-card p-5 sm:p-6">
        <div class="flex items-center justify-between gap-3">
          <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{{ item.label }}</p>
          <Icon :icon="item.icon" class="size-5 text-primary" aria-hidden="true" />
        </div>
        <p class="mt-3 text-3xl font-extrabold tracking-tight tabular-nums">{{ item.value }}</p>
        <p class="mt-1 text-xs text-muted-foreground">Selected period</p>
      </div>
    </div>
    <div v-if="!data.summary.count" class="activity-card p-12 text-center text-muted-foreground" role="status">No activities in this period</div>
    <template v-else>
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ActivityMetricChart :buckets="data.buckets" metric="distance" title="Distance over time" :monthly="data.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion" />
        <ActivityMetricChart :buckets="data.buckets" metric="seconds" title="Training time" :monthly="data.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion" />
      </div>
      <section class="activity-card min-w-0 p-4 sm:p-6" aria-labelledby="activity-types-title">
        <h3 id="activity-types-title" class="text-lg font-bold tracking-tight">Activity types</h3>
        <p class="mt-1 text-sm text-muted-foreground">Share of activities by count in the selected period.</p>
        <div class="mt-5 grid min-w-0 grid-cols-1 items-center gap-6 sm:grid-cols-2">
          <div class="relative h-56 min-w-0 w-full sm:h-64">
            <Doughnut v-if="active" :data="typeData" :options="typeOptions" role="img" aria-label="Share of activity types" aria-describedby="activity-types-data" />
          </div>
          <ul class="m-0 min-w-0 max-w-full list-none space-y-3 p-0" aria-label="Activity type legend">
            <li v-for="type in data.types" :key="type.type" class="flex min-w-0 flex-col items-start gap-1 border-b border-border pb-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <span class="min-w-0 max-w-full font-medium [overflow-wrap:anywhere]"><span class="mr-2 inline-block size-2.5 rounded-full" :style="{ backgroundColor: type.color }" aria-hidden="true" />{{ type.type }}</span>
              <span class="min-w-0 max-w-full tabular-nums text-muted-foreground [overflow-wrap:anywhere]">{{ type.count }} activities · {{ type.percentage.toFixed(1) }}%</span>
            </li>
          </ul>
        </div>
        <details class="mt-5 border-t border-border pt-4">
          <summary class="cursor-pointer text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4">View data</summary>
          <div class="mt-3 min-w-0 max-w-full overflow-x-auto">
            <table id="activity-types-data" class="activity-data-table w-full text-sm">
              <caption class="sr-only">Activity types: counts and percentages</caption>
              <thead><tr><th scope="col">Type</th><th scope="col" class="text-right">Activities</th><th scope="col" class="text-right">Share</th></tr></thead>
              <tbody><tr v-for="type in data.types" :key="type.type">
                <th scope="row" class="text-left font-medium"><span class="mr-2 inline-block size-2.5 rounded-full" :style="{ backgroundColor: type.color }" aria-hidden="true" />{{ type.type }}</th>
                <td class="text-right tabular-nums">{{ type.count }}</td><td class="text-right tabular-nums">{{ type.percentage.toFixed(1) }}%</td>
              </tr></tbody>
            </table>
          </div>
        </details>
      </section>
    </template>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMediaQuery } from '@vueuse/core';
import { Icon } from '@iconify/vue';
import { Doughnut } from 'vue-chartjs';
import { Chart as ChartJS, ArcElement, Tooltip, type ChartOptions } from 'chart.js';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import ActivityMetricChart from './charts/ActivityMetricChart.vue';
import { useAppStore } from '~/utils/stores/app';
import { activityType, buildActivityChartData, type ChartPeriod } from '~/utils/activity-charts';
import { formatDistance, formatDuration } from '~/utils/ui';
ChartJS.register(ArcElement, Tooltip);
const props = defineProps<{ active: boolean }>();
const { activities } = storeToRefs(useAppStore());
const selectedType = ref('all');
const period = ref<ChartPeriod>(12);
const typeId = useId();
const periodId = useId();
const colorMode = useColorMode();
const dark = computed(() => colorMode.value === 'dark');
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = ref(new Date());
watch(() => props.active, active => { if (active) now.value = new Date(); });
const availableTypes = computed(() => [...new Set(activities.value.map(activityType))].sort());
const data = computed(() => buildActivityChartData(activities.value, period.value, selectedType.value, now.value));
const summaries = computed(() => [
  { label: 'Activities', value: String(data.value.summary.count), icon: 'radix-icons:activity-log' },
  { label: 'Distance', value: formatDistance(data.value.summary.distance), icon: 'radix-icons:arrow-top-right' },
  { label: 'Training time', value: formatDuration(data.value.summary.seconds), icon: 'radix-icons:clock' },
]);
const typeData = computed(() => ({ labels: data.value.types.map(type => type.type), datasets: [{ data: data.value.types.map(type => type.count), backgroundColor: data.value.types.map(type => type.color), borderWidth: 0, hoverOffset: reducedMotion.value ? 0 : 4 }] }));
const typeOptions = computed<ChartOptions<'doughnut'>>(() => ({ responsive: true, maintainAspectRatio: false, cutout: '72%', animation: reducedMotion.value ? false : { duration: 250 }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: item => {
  const type = data.value.types[item.dataIndex]!;
  return type.count + ' activities · ' + type.percentage.toFixed(1) + '%';
} } } } }));
</script>
