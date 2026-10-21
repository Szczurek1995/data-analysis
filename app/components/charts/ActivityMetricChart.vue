<template>
  <section class="activity-card p-4 sm:p-6 min-w-0" :aria-labelledby="headingId">
    <div class="mb-5 flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h3 :id="headingId" class="text-lg font-bold tracking-tight">{{ title }}</h3>
        <p :id="descriptionId" class="mt-1 text-sm text-muted-foreground">{{ monthly ? 'Monthly' : 'Weekly' }} totals · {{ metric === 'distance' ? 'Kilometres' : 'Hours' }}. Missing values are excluded.</p>
      </div>
      <div v-if="!embedded || $slots.actions" class="flex shrink-0 items-center gap-1">
        <slot name="actions">
        <ChartDragHandle :chart-id="metric === 'distance' ? 'distance' : 'time'" :title="title" />
        <ChartWidthToggle :chart-id="metric === 'distance' ? 'distance' : 'time'" :title="title" />
        </slot>
      </div>
    </div>
    <div v-if="hasValues" ref="plot" class="relative h-64 sm:h-72">
      <Bar v-if="active" :data="chartData" :options="options" role="img" :aria-label="title" :aria-describedby="descriptionId" />
    </div>
    <p v-else class="flex h-64 items-center justify-center text-muted-foreground">{{ metric === 'distance' ? 'No distance data in this period.' : 'No time data in this period.' }}</p>
    <ChartDataDetails :title="title" :description="`${monthly ? 'Monthly' : 'Weekly'} totals · ${metric === 'distance' ? 'Kilometres' : 'Hours'}. Missing values are excluded.`" :active="active">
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
import { computed, ref, useId } from 'vue';
import { useElementSize } from '@vueuse/core';
import { Bar } from 'vue-chartjs';
import ChartDataDetails from './ChartDataDetails.vue';
import ChartWidthToggle from './ChartWidthToggle.vue';
import ChartDragHandle from './ChartDragHandle.vue';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, type ChartOptions, type ChartData } from 'chart.js';
import { chartAxisTickLimit, type ActivityChartBucket } from '~/utils/activity-charts';
import { formatDistance, formatDuration, formatActivityDate } from '~/utils/ui';
ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);
const props = defineProps<{ buckets: ActivityChartBucket[]; metric: 'distance' | 'seconds'; title: string; monthly: boolean; active: boolean; dark: boolean; reducedMotion: boolean; embedded?: boolean }>();
const headingId = useId();
const descriptionId = useId();
const plot = ref<HTMLElement | null>(null);
const { width: plotWidth } = useElementSize(plot);
const formatValue = (value: number | null) => props.metric === 'distance' ? formatDistance(value) : formatDuration(value);
const tableBuckets = computed(() => [...props.buckets].reverse());
const hasValues = computed(() => props.buckets.some(bucket => bucket.count > 0 && bucket[props.metric] !== null));
const chartData = computed<ChartData<'bar', (number | null)[]>>(() => ({
  labels: props.buckets.map(bucket => bucket.label),
  datasets: [{
    label: props.metric === 'distance' ? 'Distance (km)' : 'Training time (h)',
    data: props.buckets.map(bucket => bucket[props.metric] === null ? null : bucket[props.metric]! / (props.metric === 'distance' ? 1000 : 3600)),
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
      y: { beginAtZero: true, border: { display: false }, grid: { color: props.dark ? '#263244' : '#e2e8f0' }, ticks: { color: text, maxTicksLimit: 5, callback: value => value + (props.metric === 'distance' ? ' km' : ' h') } },
    },
  };
});
</script>
