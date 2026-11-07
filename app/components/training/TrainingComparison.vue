<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { ActivityModel } from '#shared/types/domain';
import { comparisonPreset, difference, localDay, validRange } from '~/utils/training/metrics';
import { buildComparisonPeriod, type ComparisonMetric } from '~/utils/training/period-comparison';
import { formatSportDistance, formatDuration } from '~/utils/formatting';
import { Button } from '@/components/ui/button/index';
import ActivityDateRangePicker from '../activities/ActivityDateRangePicker.vue';
import DashboardBlockHeader from '../dashboard/DashboardBlockHeader.vue';
import { sportDefinition } from '#shared/utils/sports';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from 'reka-ui';
import FormField from '../shared/FormField.vue';
import ActivitiesTable from '../activities/ActivitiesTable.vue';
import PeriodComparisonChart from './PeriodComparisonChart.vue';
const props = withDefaults(defineProps<{ activities: ActivityModel[]; title?: string; sport?: string; active?: boolean; dark?: boolean }>(), { title: 'Period comparison', sport: 'all', active: true, dark: false });
const ranges = reactive(comparisonPreset('weeks'));
const selectedMetric = ref<ComparisonMetric>('seconds');
const detailsOpen = ref(false);
const detailsPeriod = ref('previous');
const distanceAvailable = computed(() => props.sport !== 'all' && sportDefinition(props.sport).distance);
const chartMetrics = computed(() => [
  { value: 'seconds', label: 'Training time' }, { value: 'count', label: 'Sessions' },
  ...(distanceAvailable.value ? [{ value: 'distance', label: 'Distance' }] : []),
]);
watch(distanceAvailable, available => { if (!available && selectedMetric.value === 'distance') selectedMetric.value = 'seconds'; });
watch([() => props.active, () => props.sport], () => { detailsOpen.value = false; });
watch(detailsOpen, open => { if (open) detailsPeriod.value = 'previous'; });
function preset(value: 'weeks' | 'months') { Object.assign(ranges, comparisonPreset(value)); }
const valid = computed(() => validRange(ranges.current) && validRange(ranges.previous) && ranges.current.end <= localDay(new Date()) && ranges.previous.end <= localDay(new Date()));
watch(valid, value => { if (!value) detailsOpen.value = false; });
const periods = computed(() => ({
  previous: buildComparisonPeriod(props.activities, valid.value ? ranges.previous : { start: '', end: '' }, props.sport),
  current: buildComparisonPeriod(props.activities, valid.value ? ranges.current : { start: '', end: '' }, props.sport),
}));
const detailSettings = { columns: ['date', 'type', 'distance', 'time', 'pace', 'avg_max_hr', 'elev_gain'], pageSize: '20' };
const metrics = computed(() => {
  if (!valid.value) return [];
  const current = periods.value.current.summary;
  const previous = periods.value.previous.summary;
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
  <section class="training-comparison activity-card min-w-0 space-y-4 p-4 sm:p-6" :aria-label="title">
    <DashboardBlockHeader :title="title">{{ sport === 'all' ? 'All sports' : sportDefinition(sport).label }} · uses the dates below independently of activity filters. Higher volume does not necessarily mean better fitness.</DashboardBlockHeader>
    <div class="flex flex-wrap gap-2"><Button size="sm" variant="outline" @click="preset('weeks')">Last 4 full weeks</Button><Button size="sm" variant="outline" @click="preset('months')">Last full month</Button></div>
    <div class="comparison-ranges grid gap-4">
      <fieldset v-for="key in (['previous', 'current'] as const)" :key="key" class="min-w-0 rounded-lg border border-border p-3">
        <legend class="px-1 text-sm font-medium">{{ key === 'current' ? 'Period B' : 'Period A' }}</legend>
        <ActivityDateRangePicker :start="ranges[key].start" :end="ranges[key].end" @update:start="ranges[key].start = $event" @update:end="ranges[key].end = $event" />
      </fieldset>
    </div>
    <p v-if="!valid" role="alert" class="text-sm text-destructive">Choose valid date ranges on or before today.</p>
    <template v-else>
    <p class="text-sm text-muted-foreground">Period A: {{ periods.previous.days.length }} {{ periods.previous.days.length === 1 ? 'day' : 'days' }} · Period B: {{ periods.current.days.length }} {{ periods.current.days.length === 1 ? 'day' : 'days' }}</p>
    <p v-if="periods.previous.days.length !== periods.current.days.length" role="status" class="text-sm text-muted-foreground">The periods have different lengths. Totals are compared as recorded, without daily normalization.</p>
    <FormField v-slot="{ controlAttrs }" label="Comparison metric" class="w-64 max-w-full">
      <Select v-model="selectedMetric"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem v-for="metric in chartMetrics" :key="metric.value" :value="metric.value">{{ metric.label }}</SelectItem></SelectContent></Select>
    </FormField>
    <PeriodComparisonChart :previous="periods.previous" :current="periods.current" :metric="selectedMetric" :sport="sport" :active="active" :dark="dark" />
    <div class="overflow-x-auto">
      <table class="activity-data-table w-full text-sm"><caption class="sr-only">Training metrics for periods A and B</caption><thead><tr><th scope="col">Metric</th><th scope="col">A</th><th scope="col">B</th><th scope="col">B − A</th><th scope="col">Change</th></tr></thead>
        <tbody><tr v-for="metric in metrics" :key="metric.key"><th scope="row" class="text-left">{{ metric.label }}</th><td class="whitespace-nowrap">{{ format(metric.key, metric.previous) }}</td><td class="whitespace-nowrap">{{ format(metric.key, metric.current) }}</td><td class="whitespace-nowrap">{{ delta(metric.key, metric.absolute) }}</td><td>{{ metric.percent === null ? '—' : `${metric.percent > 0 ? '+' : ''}${metric.percent.toFixed(1)}%` }}</td></tr></tbody>
      </table>
    </div>
    <Dialog v-model:open="detailsOpen">
      <DialogTrigger as-child><Button type="button" variant="outline">View activities</Button></DialogTrigger>
      <DialogContent size="xl">
        <template #header><DialogHeader><DialogTitle>{{ title }}: activities</DialogTitle><DialogDescription>Activities included in each period for {{ sport === 'all' ? 'all sports' : sportDefinition(sport).label }}. Search affects this list only.</DialogDescription></DialogHeader></template>
        <TabsRoot v-model="detailsPeriod" class="min-w-0 space-y-4">
          <TabsList aria-label="Comparison periods" class="flex gap-2">
            <TabsTrigger v-for="key in (['previous', 'current'] as const)" :key="key" :value="key" as-child>
              <Button type="button" :variant="detailsPeriod === key ? 'default' : 'outline'">Period {{ key === 'previous' ? 'A' : 'B' }} ({{ periods[key].rows.length }})</Button>
            </TabsTrigger>
          </TabsList>
          <TabsContent v-for="key in (['previous', 'current'] as const)" :key="key" :value="key" class="min-w-0">
            <p class="mb-3 text-sm text-muted-foreground">{{ ranges[key].start }} – {{ ranges[key].end }}</p>
            <ActivitiesTable embedded :active="active && detailsOpen && detailsPeriod === key" :records="periods[key].rows" :comparison-records="activities" :sport="sport" :settings="detailSettings" :filter-key="JSON.stringify(ranges[key])" />
          </TabsContent>
        </TabsRoot>
        <template #footer><DialogClose as-child><Button type="button" variant="outline">Close</Button></DialogClose></template>
      </DialogContent>
    </Dialog>
    </template>
    <p class="text-xs text-muted-foreground">Percentage is unavailable when period A is zero. Missing metrics are excluded; empty periods have zero totals.</p>
  </section>
</template>

<style scoped>
.training-comparison { container: training-comparison / inline-size; }
@container training-comparison (min-width: 44rem) {
  .comparison-ranges { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
