<script setup lang="ts">
import { computed, reactive } from 'vue';
import type { ActivityModel } from '#shared/types/domain';
import { comparisonPreset, difference, localDay, activitySummary, activitiesInRange, validRange } from '~/utils/training/metrics';
import { formatSportDistance, formatDuration } from '~/utils/formatting';
import { Button } from '@/components/ui/button/index';
import ActivityDateRangePicker from '../activities/ActivityDateRangePicker.vue';
import DashboardBlockHeader from '../dashboard/DashboardBlockHeader.vue';
import { sportDefinition } from '#shared/utils/sports';
const props = withDefaults(defineProps<{ activities: ActivityModel[]; title?: string; sport?: string }>(), { title: 'Period comparison', sport: 'all' });
const ranges = reactive(comparisonPreset('weeks'));
function preset(value: 'weeks' | 'months') { Object.assign(ranges, comparisonPreset(value)); }
const valid = computed(() => validRange(ranges.current) && validRange(ranges.previous) && ranges.current.end <= localDay(new Date()) && ranges.previous.end <= localDay(new Date()));
const metrics = computed(() => {
  if (!valid.value) return [];
  const current = activitySummary(activitiesInRange(props.activities, ranges.current, props.sport));
  const previous = activitySummary(activitiesInRange(props.activities, ranges.previous, props.sport));
  return ([['distance', 'Distance'], ['seconds', 'Training time'], ['count', 'Sessions'], ['elevation', 'Elevation gain'], ['averageDistance', 'Average session distance']] as const).filter(([key]) => props.sport === 'all' ? ['seconds', 'count'].includes(key) : sportDefinition(props.sport).distance || !['distance', 'averageDistance', 'elevation'].includes(key)).map(([key, label]) => ({ key, label, current: current[key], previous: previous[key], ...difference(current[key], previous[key]) }));
});
function format(key: string, value: number | null): string {
  if (value === null) return '—';
  if (key === 'distance' || key === 'averageDistance') return formatSportDistance(value, props.sport);
  if (key === 'seconds') return formatDuration(value);
  return `${Math.round(value * 10) / 10}${key === 'elevation' ? ' m' : ''}`;
}
function delta(key: string, value: number | null) { return value === null ? '—' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${format(key, Math.abs(value))}`; }
</script>
<template>
  <section class="activity-card min-w-0 space-y-4 p-4 sm:p-6" :aria-label="title">
    <DashboardBlockHeader :title="title">{{ sport === 'all' ? 'All sports' : sportDefinition(sport).label }} · uses the dates below independently of activity filters. Higher volume does not necessarily mean better fitness.</DashboardBlockHeader>
    <div class="flex flex-wrap gap-2"><Button size="sm" variant="outline" @click="preset('weeks')">Last 4 full weeks</Button><Button size="sm" variant="outline" @click="preset('months')">Last full month</Button></div>
    <div class="grid gap-4 md:grid-cols-2">
      <fieldset v-for="key in (['previous', 'current'] as const)" :key="key" class="min-w-0 rounded-lg border border-border p-3">
        <legend class="px-1 text-sm font-medium">{{ key === 'current' ? 'Period B' : 'Period A' }}</legend>
        <ActivityDateRangePicker :start="ranges[key].start" :end="ranges[key].end" @update:start="ranges[key].start = $event" @update:end="ranges[key].end = $event" />
      </fieldset>
    </div>
    <p v-if="!valid" role="alert" class="text-sm text-destructive">Choose valid date ranges on or before today.</p>
    <div v-else class="overflow-x-auto">
      <table class="activity-data-table w-full text-sm"><caption class="sr-only">Training metrics for periods A and B</caption><thead><tr><th scope="col">Metric</th><th scope="col">A</th><th scope="col">B</th><th scope="col">B − A</th><th scope="col">Change</th></tr></thead>
        <tbody><tr v-for="metric in metrics" :key="metric.key"><th scope="row" class="text-left">{{ metric.label }}</th><td class="whitespace-nowrap">{{ format(metric.key, metric.previous) }}</td><td class="whitespace-nowrap">{{ format(metric.key, metric.current) }}</td><td class="whitespace-nowrap">{{ delta(metric.key, metric.absolute) }}</td><td>{{ metric.percent === null ? '—' : `${metric.percent > 0 ? '+' : ''}${metric.percent.toFixed(1)}%` }}</td></tr></tbody>
      </table>
    </div>
    <p class="text-xs text-muted-foreground">Percentage is unavailable when period A is zero. Missing metrics are excluded; empty periods have zero totals.</p>
  </section>
</template>
