<script setup lang="ts">
import { computed } from 'vue';
import { useMediaQuery, useNow } from '@vueuse/core';
import { Line } from 'vue-chartjs';
import { Chart as ChartJS, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, type ChartOptions, type ChartData } from 'chart.js';
import type { ActivityModel } from '#shared/types/domain';
import { buildActivityChartData, type ChartPeriod } from '~/utils/activity-charts';
import { isRun, runningSummary, runsInRange } from '~/utils/running';
import ChartDataDetails from './charts/ChartDataDetails.vue';
import DashboardBlockHeader from './custom/DashboardBlockHeader.vue';
ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip);
const props = withDefaults(defineProps<{ activities: ActivityModel[]; period: ChartPeriod; active: boolean; dark: boolean; title?: string }>(), { title: 'Running pace and heart rate' });
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = useNow({ interval: 60_000 });
const buckets = computed(() => buildActivityChartData(props.activities.filter(isRun), props.period, 'all', now.value).buckets.map(bucket => ({ ...bucket, ...runningSummary(runsInRange(props.activities, { start: bucket.start, end: bucket.end })) })));
const tableBuckets = computed(() => [...buckets.value].reverse());
function format(metric: 'pace' | 'heartrate', value: number | null) { const seconds = Math.round(value ?? 0); return value === null ? '—' : metric === 'pace' ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} /km` : `${Math.round(value)} bpm`; }
function chart(metric: 'pace' | 'heartrate'): ChartData<'line', (number | null)[]> {
  return { labels: buckets.value.map(row => row.label), datasets: [{ label: metric === 'pace' ? 'Pace (seconds/km)' : 'Heart rate (bpm)', data: buckets.value.map(row => row[metric]), borderColor: metric === 'pace' ? '#ea580c' : '#0891b2', backgroundColor: metric === 'pace' ? '#ea580c' : '#0891b2', spanGaps: false }] };
}
function options(metric: 'pace' | 'heartrate'): ChartOptions<'line'> {
  const color = props.dark ? '#cbd5e1' : '#475569';
  return { responsive: true, maintainAspectRatio: false, animation: reducedMotion.value ? false : { duration: 250 }, plugins: { tooltip: { callbacks: { label: item => format(metric, item.parsed.y ?? null) } } }, scales: { x: { ticks: { color, maxRotation: 0, maxTicksLimit: 8 } }, y: { ticks: { color, callback: value => format(metric, Number(value)) } } } };
}
</script>
<template>
  <section class="running-trends activity-card min-w-0 space-y-4 p-4 sm:p-6" :aria-label="title">
    <DashboardBlockHeader :title="title">Uses the activity filters above. Pace = total moving time / total distance for valid runs. Heart rate is weighted by moving time; missing values are excluded. These trends also reflect terrain and workout type.</DashboardBlockHeader>
    <div class="running-trend-plots grid gap-5"><div v-for="metric in (['pace', 'heartrate'] as const)" :key="metric" class="min-w-0"><h4 class="mb-2 text-sm font-semibold">{{ metric === 'pace' ? 'Pace · seconds per km' : 'Average heart rate · bpm' }}</h4><div v-if="buckets.some(row => row[metric] !== null)" class="relative h-56"><Line v-if="active" :data="chart(metric)" :options="options(metric)" role="img" :aria-label="metric === 'pace' ? 'Running pace trend' : 'Running heart rate trend'" /></div><p v-else class="py-8 text-sm text-muted-foreground">No valid {{ metric === 'pace' ? 'pace' : 'heart rate' }} data in this period.</p></div></div>
    <ChartDataDetails :title="title" description="Aggregated running metrics; missing values are excluded." :active="active"><table class="activity-data-table w-full text-sm"><thead><tr><th scope="col">Period</th><th scope="col">Runs</th><th scope="col">Pace</th><th scope="col">Heart rate</th></tr></thead><tbody><tr v-for="row in tableBuckets" :key="row.key"><th scope="row">{{ row.label }}{{ row.partial ? ' (partial)' : '' }}</th><td>{{ row.count }}</td><td>{{ format('pace', row.pace) }}</td><td>{{ format('heartrate', row.heartrate) }}</td></tr></tbody></table></ChartDataDetails>
  </section>
</template>
<style scoped>
.running-trends { container: running-trends / inline-size; }
@container running-trends (min-width: 44rem) {
  .running-trend-plots { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
