<template>
  <section class="min-w-0" :class="embedded && showHeader === false ? '' : 'activity-card p-4 sm:p-6'" :aria-labelledby="headingId">
    <DashboardBlockHeader v-if="showHeader !== false" class="mb-5" :title="title" :heading-id="headingId" :description-id="descriptionId">{{ monthly ? 'Monthly' : 'Weekly' }} totals · {{ metric === 'distance' ? (sportDefinition(sport ?? 'Run').unit === 'm' ? 'Metres' : 'Kilometres') : 'Hours' }}. Missing values are excluded.</DashboardBlockHeader>
    <h4 v-if="showHeader === false" :id="headingId" class="mb-3 font-semibold">{{ title }}</h4>
    <p v-if="showHeader === false" :id="descriptionId" class="sr-only">Distance for this sport in the selected period. Missing values are excluded.</p>
    <div v-if="hasValues" ref="plot" class="relative h-64 sm:h-72">
      <Bar v-if="active" :data="chartData" :options="options" role="img" :aria-label="title" :aria-describedby="descriptionId" />
    </div>
    <p v-else class="flex h-64 items-center justify-center text-muted-foreground">{{ metric === 'distance' ? 'No distance data in this period.' : 'No time data in this period.' }}</p>
    <ChartDataDetails :title="title" :description="`${monthly ? 'Monthly' : 'Weekly'} totals · ${metric === 'distance' ? (sportDefinition(sport ?? 'Run').unit === 'm' ? 'Metres' : 'Kilometres') : 'Hours'}. Missing values are excluded.`" :active="active">
        <table class="activity-data-table w-full text-sm">
          <caption class="sr-only">{{ title }}</caption>
          <thead><tr><th scope="col">Period</th><th scope="col" class="text-right">Activities</th><th scope="col" class="text-right">{{ metric === 'distance' ? 'Distance' : 'Time' }}</th></tr></thead>
          <tbody><tr v-for="bucket in tableBuckets" :key="bucket.key">
            <th scope="row" class="text-left font-medium whitespace-nowrap">{{ bucket.label }}<span v-if="bucket.partial" class="ml-2 text-xs text-muted-foreground">(partial)</span></th>
            <td class="text-right tabular-nums">{{ bucket.count }}</td>
            <td class="text-right whitespace-nowrap tabular-nums">{{ formatValue(bucket[metric]) }}</td>
          </tr></tbody>
        </table>
    </ChartDataDetails>
  </section>
</template>
<script setup lang="ts">
import DashboardBlockHeader from '../dashboard/DashboardBlockHeader.vue';
import { computed, ref, useId } from 'vue';
import { useElementSize } from '@vueuse/core';
import { Bar } from 'vue-chartjs';
import ChartDataDetails from './ChartDataDetails.vue';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, type ChartOptions, type ChartData } from 'chart.js';
import { chartAxisTickLimit, type ActivityChartBucket } from '~/utils/activities/activity-charts';
import { formatSportDistance, formatDuration, formatActivityDate } from '~/utils/formatting';
import { sportDefinition } from '#shared/utils/sports';
ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);
const props = withDefaults(defineProps<{ buckets: ActivityChartBucket[]; metric: 'distance' | 'seconds'; title: string; monthly: boolean; active: boolean; dark: boolean; reducedMotion: boolean; sport?: string; showHeader?: boolean; embedded?: boolean }>(), { showHeader: true, sport: 'all' });
const headingId = useId();
const descriptionId = useId();
const plot = ref<HTMLElement | null>(null);
const { width: plotWidth } = useElementSize(plot);
const formatValue = (value: number | null) => props.metric === 'distance' ? formatSportDistance(value, props.sport ?? 'Run') : formatDuration(value);
const tableBuckets = computed(() => [...props.buckets].reverse());
const hasValues = computed(() => props.buckets.some(bucket => bucket.count > 0 && bucket[props.metric] !== null));
const chartData = computed<ChartData<'bar', (number | null)[]>>(() => ({
  labels: props.buckets.map(bucket => bucket.label),
  datasets: [{
    label: props.metric === 'distance' ? 'Distance (' + sportDefinition(props.sport ?? 'Run').unit + ')' : 'Training time (h)',
    data: props.buckets.map(bucket => bucket[props.metric] === null ? null : bucket[props.metric]! / (props.metric === 'distance' ? (sportDefinition(props.sport ?? 'Run').unit === 'm' ? 1 : 1000) : 3600)),
    backgroundColor: props.metric === 'distance' ? (props.dark ? '#fb923c' : '#c2410c') : (props.dark ? '#22d3ee' : '#0e7490'),
    borderRadius: 5,
    maxBarThickness: 32,
  }],
}));
const options = computed<ChartOptions<'bar'>>(() => {
  const text = props.dark ? '#94a3b8' : '#475569';
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: props.reducedMotion ? false : { duration: 250 },
    plugins: { tooltip: { callbacks: {
      title: items => {
        const bucket = props.buckets[items[0]?.dataIndex ?? 0];
        return bucket ? bucket.label + (bucket.partial ? ' (partial)' : '') + ' · ' + formatActivityDate(bucket.start + 'T12:00:00') + ' – ' + formatActivityDate(bucket.end + 'T12:00:00') : '';
      },
      label: item => formatValue(props.buckets[item.dataIndex]![props.metric]),
    } } },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: text, autoSkip: true, maxTicksLimit: chartAxisTickLimit(plotWidth.value), maxRotation: 0 } },
      y: { beginAtZero: true, border: { display: false }, grid: { color: props.dark ? '#263244' : '#e2e8f0' }, ticks: { color: text, maxTicksLimit: 5, callback: value => value + (props.metric === 'distance' ? ' ' + sportDefinition(props.sport ?? 'Run').unit : ' h') } },
    },
  };
});
</script>
