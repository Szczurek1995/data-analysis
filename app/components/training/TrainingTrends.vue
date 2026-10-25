<script setup lang="ts">
import { computed } from 'vue';
import type { ActivityDateRange } from '~/utils/activities/activity-filters';
import { useMediaQuery, useNow } from '@vueuse/core';
import { Line } from 'vue-chartjs';
import { Chart as ChartJS, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, type ChartOptions, type ChartData } from 'chart.js';
import type { ActivityModel } from '#shared/types/domain';
import { buildActivityChartData, type ChartPeriod } from '~/utils/activities/activity-charts';
import { activitySummary, activitiesInRange } from '~/utils/training/metrics';
import ChartDataDetails from '../charts/ChartDataDetails.vue';
import DashboardBlockHeader from '../dashboard/DashboardBlockHeader.vue';
import { matchesSport, sportDefinition } from '#shared/utils/sports';
ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip);
const motion = computed(() => props.sport !== 'all' ? sportDefinition(props.sport).motion : null);
const paceLabel = computed(() => motion.value === 'speed' ? 'Speed · km/h' : props.sport === 'Swim' ? 'Pace · seconds per 100 m' : 'Pace · seconds per km');
const props = withDefaults(defineProps<{ activities: ActivityModel[]; period: ChartPeriod; range?: ActivityDateRange; active: boolean; dark: boolean; title?: string; sport?: string }>(), { title: 'Sport trends', sport: 'all', range: undefined });
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = useNow({ interval: 60_000 });
const buckets = computed(() => buildActivityChartData(props.activities.filter(row => matchesSport(row, props.sport)), props.period, 'all', now.value, props.range).buckets.map(bucket => ({ ...bucket, ...activitySummary(activitiesInRange(props.activities, { start: bucket.start, end: bucket.end }, props.sport)) })));
const metricValue = (row: { pace: number | null; heartrate: number | null }, metric: 'pace' | 'heartrate') => metric === 'heartrate' ? row.heartrate : !motion.value || row.pace === null ? null : motion.value === 'speed' ? 3600 / row.pace : props.sport === 'Swim' ? row.pace / 10 : row.pace;
const tableBuckets = computed(() => [...buckets.value].reverse());
function format(metric: 'pace' | 'heartrate', value: number | null) { const seconds = Math.round(value ?? 0); return value === null ? '—' : metric === 'pace' && motion.value === 'speed' ? value.toFixed(1) + ' km/h' : metric === 'pace' ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} /${props.sport === 'Swim' ? '100 m' : 'km'}` : `${Math.round(value)} bpm`; }
function chart(metric: 'pace' | 'heartrate'): ChartData<'line', (number | null)[]> {
  return { labels: buckets.value.map(row => row.label), datasets: [{ label: metric === 'pace' ? paceLabel.value : 'Heart rate (bpm)', data: buckets.value.map(row => metricValue(row, metric)), borderColor: metric === 'pace' ? '#ea580c' : '#0891b2', backgroundColor: metric === 'pace' ? '#ea580c' : '#0891b2', spanGaps: false }] };
}
function options(metric: 'pace' | 'heartrate'): ChartOptions<'line'> {
  const color = props.dark ? '#cbd5e1' : '#475569';
  return { responsive: true, maintainAspectRatio: false, animation: reducedMotion.value ? false : { duration: 250 }, plugins: { tooltip: { callbacks: { label: item => format(metric, item.parsed.y ?? null) } } }, scales: { x: { ticks: { color, maxRotation: 0, maxTicksLimit: 8 } }, y: { ticks: { color, callback: value => format(metric, Number(value)) } } } };
}
</script>
<template>
  <section class="training-trends activity-card min-w-0 space-y-4 p-4 sm:p-6" :aria-label="title">
    <DashboardBlockHeader :title="title">{{ sport === 'all' ? 'All sports · select a sport in the activity filters to see pace or speed.' : sportDefinition(sport).label }} · Heart rate is weighted by training time; missing values are excluded. Terrain and workout type affect these trends.</DashboardBlockHeader>
    <div class="training-trend-plots grid gap-5"><div v-for="metric in ((motion ? ['pace', 'heartrate'] : ['heartrate']) as ('pace' | 'heartrate')[])" :key="metric" class="min-w-0"><h4 class="mb-2 text-sm font-semibold">{{ metric === 'pace' ? paceLabel : 'Average heart rate · bpm' }}</h4><div v-if="buckets.some(row => metricValue(row, metric) !== null)" class="relative h-56"><Line v-if="active" :data="chart(metric)" :options="options(metric)" role="img" :aria-label="metric === 'pace' ? paceLabel : 'Heart rate trend'" /></div><p v-else class="py-8 text-sm text-muted-foreground">No valid {{ metric === 'pace' ? 'pace' : 'heart rate' }} data in this period.</p></div></div>
    <ChartDataDetails :title="title" description="Aggregated training metrics; missing values are excluded." :active="active"><table class="activity-data-table w-full text-sm"><thead><tr><th scope="col">Period</th><th scope="col">Sessions</th><th scope="col">{{ motion ? paceLabel : 'Pace / speed unavailable' }}</th><th scope="col">Heart rate</th></tr></thead><tbody><tr v-for="row in tableBuckets" :key="row.key"><th scope="row">{{ row.label }}{{ row.partial ? ' (partial)' : '' }}</th><td>{{ row.count }}</td><td>{{ format('pace', metricValue(row, 'pace')) }}</td><td>{{ format('heartrate', row.heartrate) }}</td></tr></tbody></table></ChartDataDetails>
  </section>
</template>
<style scoped>
.training-trends { container: training-trends / inline-size; }
@container training-trends (min-width: 44rem) {
  .training-trend-plots { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
