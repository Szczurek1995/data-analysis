<script setup lang="ts">
import { computed, reactive, useId } from 'vue';
import type { ActivityModel } from '#shared/types/domain';
import { comparisonPreset, difference, localDay, runningSummary, runsInRange, validRange } from '~/utils/running';
import { formatDistance, formatDuration } from '~/utils/ui';
import { Button } from '@/components/ui/button';
const props = defineProps<{ activities: ActivityModel[] }>();
const id = useId();
const ranges = reactive(comparisonPreset('weeks'));
function preset(value: 'weeks' | 'months') { Object.assign(ranges, comparisonPreset(value)); }
const valid = computed(() => validRange(ranges.current) && validRange(ranges.previous) && ranges.current.end <= localDay(new Date()) && ranges.previous.end <= localDay(new Date()));
const metrics = computed(() => {
  if (!valid.value) return [];
  const current = runningSummary(runsInRange(props.activities, ranges.current));
  const previous = runningSummary(runsInRange(props.activities, ranges.previous));
  return ([['distance', 'Distance'], ['seconds', 'Moving time'], ['count', 'Runs'], ['elevation', 'Elevation gain'], ['averageDistance', 'Average run distance']] as const).map(([key, label]) => ({ key, label, current: current[key], previous: previous[key], ...difference(current[key], previous[key]) }));
});
function format(key: string, value: number | null): string {
  if (value === null) return '—';
  if (key === 'distance' || key === 'averageDistance') return formatDistance(value);
  if (key === 'seconds') return formatDuration(value);
  return `${Math.round(value * 10) / 10}${key === 'elevation' ? ' m' : ''}`;
}
function delta(key: string, value: number | null) { return value === null ? '—' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${format(key, Math.abs(value))}`; }
</script>
<template>
  <section class="activity-card min-w-0 space-y-4 p-4 sm:p-6" aria-label="Running period comparison">
    <div><h3 class="text-lg font-bold">Running period comparison</h3><p class="mt-1 text-sm text-muted-foreground">Running only · uses the dates below independently of activity filters. Higher volume does not necessarily mean better fitness.</p></div>
    <div class="flex flex-wrap gap-2"><Button size="sm" variant="outline" @click="preset('weeks')">Last 4 full weeks</Button><Button size="sm" variant="outline" @click="preset('months')">Last full month</Button></div>
    <div class="grid gap-4 md:grid-cols-2">
      <fieldset v-for="key in (['previous', 'current'] as const)" :key="key" class="min-w-0 rounded-lg border border-border p-3">
        <legend class="px-1 text-sm font-medium">{{ key === 'current' ? 'Period B' : 'Period A' }}</legend>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label v-for="edge in (['start', 'end'] as const)" :key="edge" :for="`${id}-${key}-${edge}`" class="min-w-0 text-sm">{{ edge === 'start' ? 'From' : 'To' }}<input :id="`${id}-${key}-${edge}`" v-model="ranges[key][edge]" type="date" :max="localDay(new Date())" class="mt-1 block w-full min-w-0 rounded-md border border-border bg-background p-2"></label>
        </div>
      </fieldset>
    </div>
    <p v-if="!valid" role="alert" class="text-sm text-destructive">Choose valid date ranges on or before today.</p>
    <div v-else class="overflow-x-auto">
      <table class="activity-data-table w-full text-sm"><caption class="sr-only">Running metrics for periods A and B</caption><thead><tr><th scope="col">Metric</th><th scope="col">A</th><th scope="col">B</th><th scope="col">B − A</th><th scope="col">Change</th></tr></thead>
        <tbody><tr v-for="metric in metrics" :key="metric.key"><th scope="row" class="text-left">{{ metric.label }}</th><td class="whitespace-nowrap">{{ format(metric.key, metric.previous) }}</td><td class="whitespace-nowrap">{{ format(metric.key, metric.current) }}</td><td class="whitespace-nowrap">{{ delta(metric.key, metric.absolute) }}</td><td>{{ metric.percent === null ? '—' : `${metric.percent > 0 ? '+' : ''}${metric.percent.toFixed(1)}%` }}</td></tr></tbody>
      </table>
    </div>
    <p class="text-xs text-muted-foreground">Percentage is unavailable when period A is zero. Missing metrics are excluded; empty periods have zero totals.</p>
  </section>
</template>
