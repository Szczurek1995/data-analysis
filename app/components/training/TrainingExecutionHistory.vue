<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useElementSize, useMediaQuery, useNow } from '@vueuse/core';
import { Bar } from 'vue-chartjs';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, Legend, type ChartData, type ChartOptions } from 'chart.js';
import type { ActivityModel } from '#shared/types/domain';
import type { PlannedWorkout } from '#shared/types/training';
import { sportDefinition } from '#shared/utils/sports';
import { buildExecutionHistory, EXECUTION_STATUSES, executionActual } from '~/utils/training/execution-history';
import { chartAxisTickLimit, type ChartPeriod } from '~/utils/activities/activity-charts';
import type { ActivityDateRange } from '~/utils/activities/activity-filters';
import { formatDuration, formatSportDistance } from '~/utils/formatting';
import { usePagination } from '~/composables/usePagination';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import DashboardBlockHeader from '../dashboard/DashboardBlockHeader.vue';
import ChartDataDetails from '../charts/ChartDataDetails.vue';
import StickyTableScroll from '../shared/StickyTableScroll.vue';
import TrainingStatus from './TrainingStatus.vue';
import TrainingExecutionSummary from './TrainingExecutionSummary.vue';
import WorkoutEditor from './WorkoutEditor.vue';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);
const props = withDefaults(defineProps<{ activities: ActivityModel[]; period: ChartPeriod; range?: ActivityDateRange; sport?: string; title?: string; active?: boolean; dark?: boolean }>(), { range: undefined, sport: 'all', title: 'Training plan history', active: true, dark: false });
const data = useFirestoreData(), training = data.training;
const now = useNow({ interval: 60_000 });
const history = computed(() => buildExecutionHistory(training.workouts.value, props.activities, props.period, props.sport, now.value, props.range));
const plot = ref<HTMLElement | null>(null);
const { width } = useElementSize(plot);
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const chart = computed<ChartData<'bar'>>(() => ({
  labels: history.value.weeks.map(week => `${week.range.start}${week.partial ? ' (partial)' : ''}`),
  datasets: EXECUTION_STATUSES.map((status, index) => ({ label: status, data: history.value.weeks.map(week => week.summary.statuses[status]), backgroundColor: (props.dark ? ['#4ade80', '#fb923c', '#facc15', '#94a3b8'] : ['#15803d', '#c2410c', '#a16207', '#64748b'])[index] })),
}));
const options = computed<ChartOptions<'bar'>>(() => {
  const color = props.dark ? '#cbd5e1' : '#475569';
  return {
    responsive: true, maintainAspectRatio: false, animation: reducedMotion.value ? false : { duration: 250 },
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { color } }, tooltip: { callbacks: { title: items => {
      const week = history.value.weeks[items[0]?.dataIndex ?? -1];
      return week ? `${week.range.start} – ${week.range.end}${week.partial ? ' · partial week' : ''}` : '';
    } } } },
    scales: { x: { stacked: true, ticks: { color, maxRotation: 0, maxTicksLimit: chartAxisTickLimit(width.value) }, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { color, precision: 0 }, title: { display: true, text: 'Planned workouts', color }, grid: { color: props.dark ? '#263244' : '#e2e8f0' } } },
  };
});
const selectedWeek = ref<string | null>(null);
const detailsOpen = ref(false), editorOpen = ref(false);
const editingWorkout = ref<PlannedWorkout | null>(null);
const week = computed(() => history.value.weeks.find(row => row.key === selectedWeek.value));
const entries = computed(() => week.value?.entries ?? []);
const { pageItems, currentPage, totalPages, rangeStart, rangeEnd, goToPage } = usePagination(entries);
function showWeek(key: string) { selectedWeek.value = key; goToPage(1); detailsOpen.value = true; }
function edit(workout: PlannedWorkout) { editingWorkout.value = workout; editorOpen.value = true; }
function closeDetails() { detailsOpen.value = false; editorOpen.value = false; editingWorkout.value = null; }
watch([() => props.active, () => props.sport, () => props.period, () => JSON.stringify(props.range), data.uid], closeDetails);
watch(() => training.loaded.value, loaded => { if (!loaded) closeDetails(); });
watch(week, value => { if (!value) closeDetails(); });
</script>

<template>
  <section class="activity-card min-w-0 space-y-4 p-4 sm:p-6" :aria-label="title">
    <DashboardBlockHeader :title="title">{{ sport === 'all' ? 'All sports' : sportDefinition(sport).label }} · uses activity date filters, through today. Weeks start on Monday.</DashboardBlockHeader>
    <TrainingStatus />
    <template v-if="training.loaded.value">
      <p class="text-xs text-muted-foreground">{{ history.range.start }} – {{ history.range.end }} · History reflects current saved entries; editing or deleting a workout changes past summaries.</p>
      <TrainingExecutionSummary :summary="history.summary" />
      <p class="text-xs text-muted-foreground">Planned totals include skipped and unreviewed workouts. Actual totals include only linked activities with a target for that metric; missing values are excluded. Workouts follow their planned date, even when completed on another day.</p>
      <p v-if="!history.summary.count" class="text-sm text-muted-foreground" role="status">No planned workouts in this period. Add workouts in Calendar or approve a plan in Analysis.</p>
      <div v-if="history.weeks.length" ref="plot" class="relative h-64 sm:h-72">
        <Bar v-if="active" :data="chart" :options="options" :plugins="[Legend]" role="img" aria-label="Weekly training plan status. Counts and workout details are available in View data." />
      </div>
      <ChartDataDetails v-if="history.weeks.length" :title="`${title}: weeks`" description="Weekly status counts. View workouts to review or edit the entries for a week." :active="active">
        <table class="activity-data-table w-full text-sm">
          <caption class="sr-only">Training plan history by week</caption>
          <thead><tr><th scope="col">Week</th><th scope="col">Total</th><th v-for="status in EXECUTION_STATUSES" :key="status" scope="col">{{ status }}</th><th scope="col">Completed %</th><th scope="col">Details</th></tr></thead>
          <tbody><tr v-for="item in [...history.weeks].reverse()" :key="item.key">
            <th scope="row" class="whitespace-nowrap">{{ item.range.start }} – {{ item.range.end }}{{ item.partial ? ' · partial' : '' }}</th>
            <td>{{ item.summary.count }}</td><td v-for="status in EXECUTION_STATUSES" :key="status">{{ item.summary.statuses[status] }}</td>
            <td>{{ item.summary.percent === null ? '—' : `${item.summary.percent.toFixed(1)}%` }}</td>
            <td><Button type="button" variant="outline" size="sm" :disabled="!item.summary.count" :aria-label="`View workouts for ${item.range.start} to ${item.range.end}`" @click="showWeek(item.key)">View workouts</Button></td>
          </tr></tbody>
        </table>
      </ChartDataDetails>
      <Dialog v-model:open="detailsOpen">
        <DialogContent size="xl">
          <template #header><DialogHeader><DialogTitle>{{ title }}: workouts</DialogTitle><DialogDescription>{{ week?.range.start }} – {{ week?.range.end }}{{ week?.partial ? ' · partial week' : '' }}. Review a workout to edit its plan or Strava link.</DialogDescription></DialogHeader></template>
          <template v-if="week">
            <TrainingExecutionSummary :summary="week.summary" />
            <p v-if="!entries.length" role="status" class="text-sm text-muted-foreground">No planned workouts remain in this week.</p>
            <StickyTableScroll v-else>
              <table class="activity-data-table w-full text-sm">
                <caption class="sr-only">Planned and actual workout values</caption>
                <thead><tr><th scope="col">Planned date</th><th scope="col">Workout</th><th scope="col">Sport</th><th scope="col">Status</th><th scope="col">Distance planned / actual</th><th scope="col">Time planned / actual</th><th scope="col">Linked activity</th><th scope="col">Action</th></tr></thead>
                <tbody><tr v-for="entry in pageItems" :key="entry.workout.id">
                  <td class="whitespace-nowrap">{{ entry.workout.date }}</td><th scope="row">{{ entry.workout.kind }}</th><td>{{ sportDefinition(entry.workout.sport ?? 'Run').label }}</td><td class="whitespace-nowrap">{{ entry.status }}</td>
                  <td class="whitespace-nowrap">{{ entry.workout.distance === null ? '—' : formatSportDistance(entry.workout.distance, entry.workout.sport ?? 'Run') }} / {{ executionActual(entry, 'distance') === null ? '—' : formatSportDistance(executionActual(entry, 'distance'), entry.workout.sport ?? 'Run') }}</td>
                  <td class="whitespace-nowrap">{{ entry.workout.seconds === null ? '—' : formatDuration(entry.workout.seconds) }} / {{ executionActual(entry, 'seconds') === null ? '—' : formatDuration(executionActual(entry, 'seconds')) }}</td>
                  <td>{{ entry.activity?.name || (entry.activity ? `Activity ${entry.activity.id}` : '—') }}</td>
                  <td><Button type="button" variant="outline" size="sm" :disabled="!data.ready.value || training.busy.value" :aria-label="`Review ${entry.workout.kind} on ${entry.workout.date}`" @click="edit(entry.workout)">Review workout</Button></td>
                </tr></tbody>
              </table>
            </StickyTableScroll>
            <div v-if="totalPages > 1" class="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{{ rangeStart }}–{{ rangeEnd }} of {{ entries.length }}</span><div class="flex gap-2"><Button type="button" variant="outline" size="sm" :disabled="currentPage === 1" @click="goToPage(currentPage - 1)">Previous workouts</Button><Button type="button" variant="outline" size="sm" :disabled="currentPage === totalPages" @click="goToPage(currentPage + 1)">Next workouts</Button></div></div>
          </template>
          <template #footer><Button type="button" variant="outline" @click="detailsOpen = false">Close</Button></template>
          <WorkoutEditor v-model:open="editorOpen" :workout="editingWorkout" :date="editingWorkout?.date ?? history.range.end" />
        </DialogContent>
      </Dialog>
    </template>
  </section>
</template>
