<script setup lang="ts">
import { computed, useId } from 'vue';
import { Doughnut } from 'vue-chartjs';
import { Chart as ChartJS, ArcElement, Tooltip, type ChartOptions } from 'chart.js';
import type { ActivityChartData } from '~/utils/activity-charts';
ChartJS.register(ArcElement, Tooltip);
const props = withDefaults(defineProps<{ types: ActivityChartData['types']; active: boolean; reducedMotion: boolean; title?: string }>(), { title: 'Activity types' });
const headingId = useId(), legendId = useId();
const typeData = computed(() => ({ labels: props.types.map(type => type.type), datasets: [{ data: props.types.map(type => type.count), backgroundColor: props.types.map(type => type.color), borderWidth: 0, hoverOffset: props.reducedMotion ? 0 : 4 }] }));
const typeOptions = computed<ChartOptions<'doughnut'>>(() => ({ responsive: true, maintainAspectRatio: false, cutout: '72%', animation: props.reducedMotion ? false : { duration: 250 }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: item => {
  const type = props.types[item.dataIndex]!;
  return type.count + ' activities · ' + type.percentage.toFixed(1) + '%';
} } } } }));
</script>
<template>
      <section class="activity-types-card activity-card min-w-0 p-4 sm:p-6" :aria-labelledby="headingId">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 :id="headingId" class="text-lg font-bold tracking-tight">{{ title }}</h3>
            <p class="mt-1 text-sm text-muted-foreground">Share of activities by count in the selected period.</p>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <slot name="actions" />
          </div>
        </div>
        <div class="activity-types-content mt-5 grid min-w-0 grid-cols-1 items-center gap-6">
          <div class="relative h-56 min-w-0 w-full sm:h-64">
            <Doughnut v-if="active && types.length" :data="typeData" :options="typeOptions" role="img" aria-label="Share of activity types" :aria-describedby="legendId" />
            <p v-if="!types.length" class="flex h-full items-center justify-center text-sm text-muted-foreground" role="status">No activities in this period</p>
          </div>
          <ul :id="legendId" class="m-0 min-w-0 max-w-full list-none space-y-3 p-0" aria-label="Activity type legend">
            <li v-for="type in types" :key="type.type" class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border pb-3 text-sm">
              <span class="min-w-0 max-w-full font-medium [overflow-wrap:anywhere]"><span class="mr-2 inline-block size-2.5 rounded-full" :style="{ backgroundColor: type.color }" aria-hidden="true" />{{ type.type }}</span>
              <span class="min-w-0 max-w-full tabular-nums text-muted-foreground [overflow-wrap:anywhere]">{{ type.count }} activities · {{ type.percentage.toFixed(1) }}%</span>
            </li>
          </ul>
        </div>
      </section>
</template>
<style scoped>
.activity-types-card { container: activity-types / inline-size; }
@container activity-types (min-width: 40rem) {
  .activity-types-content { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
