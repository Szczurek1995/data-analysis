<script setup lang="ts">
import { computed, ref } from 'vue';
import { useElementSize, useMediaQuery } from '@vueuse/core';
import { Line } from 'vue-chartjs';
import { Chart as ChartJS, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, type ChartData, type ChartOptions } from 'chart.js';
import type { ComparisonMetric, ComparisonPeriod } from '~/utils/training/period-comparison';
import { chartAxisTickLimit } from '~/utils/activities/activity-charts';
import { formatActivityDate, formatDuration, formatSportDistance } from '~/utils/formatting';
import { sportDefinition } from '#shared/utils/sports';
import ChartDataDetails from '../charts/ChartDataDetails.vue';

ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip);
const props = defineProps<{ previous: ComparisonPeriod; current: ComparisonPeriod; metric: ComparisonMetric; sport: string; active: boolean; dark: boolean }>();
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const plot = ref<HTMLElement | null>(null);
const { width } = useElementSize(plot);
const periods = computed(() => [props.previous, props.current]);
const dayCount = computed(() => Math.max(...periods.value.map(period => period.days.length)));
const label = computed(() => props.metric === 'seconds' ? 'Training time' : props.metric === 'count' ? 'Sessions' : 'Distance');
const divisor = computed(() => props.metric === 'seconds' ? 3600 : props.metric === 'distance' && sportDefinition(props.sport).unit === 'km' ? 1000 : 1);
const unit = computed(() => props.metric === 'seconds' ? 'h' : props.metric === 'count' ? 'sessions' : sportDefinition(props.sport).unit);
const dateLabel = (date: string) => formatActivityDate(date + 'T12:00:00');
function format(value: number | null) {
  return value === null ? '—' : props.metric === 'seconds' ? formatDuration(value) : props.metric === 'distance' ? formatSportDistance(value, props.sport) : String(value);
}
const data = computed<ChartData<'line', (number | null)[]>>(() => ({
  labels: Array.from({ length: dayCount.value }, (_, index) => `Day ${index + 1}`),
  datasets: periods.value.map((period, index) => ({
    label: `Period ${index === 0 ? 'A' : 'B'}`,
    data: period.days.map(day => day[props.metric] === null ? null : day[props.metric]! / divisor.value),
    borderColor: index === 0 ? (props.dark ? '#fb923c' : '#c2410c') : (props.dark ? '#22d3ee' : '#0e7490'),
    backgroundColor: index === 0 ? (props.dark ? '#fb923c' : '#c2410c') : (props.dark ? '#22d3ee' : '#0e7490'),
    borderDash: index === 0 ? [6, 4] : [],
    pointRadius: period.days.length > 90 ? 0 : 2,
    pointHitRadius: 8,
    spanGaps: false,
  })),
}));
const options = computed<ChartOptions<'line'>>(() => {
  const color = props.dark ? '#cbd5e1' : '#475569';
  return {
    responsive: true, maintainAspectRatio: false,
    animation: reducedMotion.value ? false : { duration: 250 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { labels: { color } },
      tooltip: { callbacks: {
        label: item => {
          const day = periods.value[item.datasetIndex]?.days[item.dataIndex];
          return day ? `${item.dataset.label} · ${dateLabel(day.date)}: ${format(day[props.metric])}` : '';
        },
      } },
    },
    scales: {
      x: { ticks: { color, maxRotation: 0, maxTicksLimit: chartAxisTickLimit(width.value) }, grid: { display: false } },
      y: { beginAtZero: true, title: { display: true, text: `${label.value} (${unit.value})`, color }, ticks: { color, precision: props.metric === 'count' ? 0 : undefined }, grid: { color: props.dark ? '#263244' : '#e2e8f0' } },
    },
  };
});
</script>

<template>
  <div class="min-w-0 space-y-3">
    <div ref="plot" class="relative h-64 sm:h-72">
      <Line v-if="active" :data="data" :options="options" :plugins="[Legend]" role="img" :aria-label="`${label}: daily comparison of periods A and B. Daily values are available in View data.`" />
    </div>
    <p class="text-xs text-muted-foreground">Days are aligned from each period's start. Empty days are zero; unavailable metrics leave gaps. Totals exclude missing values.</p>
    <ChartDataDetails :title="`${label}: daily comparison`" description="Daily values aligned by day number, with actual dates for periods A and B." :active="active">
      <table class="activity-data-table w-full text-sm">
        <caption class="sr-only">{{ label }} by day for periods A and B</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">Date A</th><th scope="col">A</th><th scope="col">Date B</th><th scope="col">B</th></tr></thead>
        <tbody><tr v-for="index in dayCount" :key="index">
          <th scope="row">{{ index }}</th>
          <td class="whitespace-nowrap">{{ previous.days[index - 1] ? dateLabel(previous.days[index - 1]!.date) : '—' }}</td><td class="whitespace-nowrap">{{ format(previous.days[index - 1]?.[metric] ?? null) }}</td>
          <td class="whitespace-nowrap">{{ current.days[index - 1] ? dateLabel(current.days[index - 1]!.date) : '—' }}</td><td class="whitespace-nowrap">{{ format(current.days[index - 1]?.[metric] ?? null) }}</td>
        </tr></tbody>
      </table>
    </ChartDataDetails>
  </div>
</template>
