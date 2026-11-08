<script setup lang="ts">
import { computed, defineAsyncComponent, provide, ref, watch } from 'vue';
import type { DashboardDataset } from '~/utils/dashboard/dashboard-data';
import { useMediaQuery } from '@vueuse/core';
import type { ActivityModel } from '#shared/types/domain';
import { buildActivityChartData } from '~/utils/activities/activity-charts';
import { BLOCK_LABELS, filterDashboardActivities, summaryBlockWidth, type DashboardBlock, type DashboardFilters } from '~/utils/dashboard/custom-dashboard';
import { formatDuration, formatSportDistance } from '~/utils/formatting';
import ActivityMetricChart from '../charts/ActivityMetricChart.vue';
import ActivityTypesChart from '../charts/ActivityTypesChart.vue';
import ChartSummaries from '../charts/ChartSummaries.vue';
import DistanceSummaryValue from '../charts/DistanceSummaryValue.vue';
import ActivitiesTable from '../activities/ActivitiesTable.vue';
import DashboardBlockControls from './DashboardBlockControls.vue';
import TrainingGoals from '../training/TrainingGoals.vue';
import TrainingComparison from '../training/TrainingComparison.vue';
import TrainingTrends from '../training/TrainingTrends.vue';
import TrainingExecutionHistory from '../training/TrainingExecutionHistory.vue';
import DashboardBlockHeader from './DashboardBlockHeader.vue';
import { dashboardBlockKey } from '~/components/dashboard/context';
import { sportDefinition, matchesSport } from '#shared/utils/sports';
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from 'reka-ui';
const ActivityCalendarPanel = defineAsyncComponent(() => import('../activities/calendar/ActivityCalendarPanel.vue'));
const props = defineProps<{ dataset?: DashboardDataset; block: DashboardBlock; filters: DashboardFilters; activities: ActivityModel[]; active: boolean; dark: boolean }>();
provide(dashboardBlockKey, computed(() => props.block));
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = ref(new Date());
watch(() => props.active, active => { if (active) now.value = new Date(); });
const scope = computed(() => props.block.sport ?? props.filters.type);
const scopedActivities = computed(() => props.activities.filter(row => matchesSport(row, scope.value)));
const sportDistances = computed(() => [...new Set(rows.value.map(row => sportDefinition(row).id))]
  .map(sport => ({ sport, value: rows.value.filter(row => matchesSport(row, sport)).reduce<number | null>((sum, row) => typeof row.distance === 'number' && Number.isFinite(row.distance) && row.distance >= 0 ? (sum ?? 0) + row.distance : sum, null) })));
const distances = computed(() => sportDistances.value.filter(item => item.value !== null && item.value > 0));
const filters = computed(() => props.filters);
const rows = computed(() => props.dataset?.rows ?? filterDashboardActivities(props.activities, filters.value, now.value));
const data = computed(() => props.dataset?.data ?? buildActivityChartData(props.activities, filters.value.period, filters.value.type, now.value, filters.value.range));
const distanceSport = ref('');
watch(() => distances.value.map(item => item.sport), sports => {
  if (!sports.includes(distanceSport.value)) distanceSport.value = sports[0] ?? '';
}, { immediate: true });
const sportData = computed(() => buildActivityChartData(rows.value.filter(row => matchesSport(row, distanceSport.value)), filters.value.period, 'all', now.value, filters.value.range));
const title = computed(() => props.block.title || (props.block.kind === 'distance' && filters.value.type === 'all' && sportDistances.value.length > 1 ? 'Distance by sport' : BLOCK_LABELS[props.block.kind]));
const summary = computed(() => [{ label: title.value,
  value: props.block.kind === 'count' ? String(data.value.summary.count) : props.block.kind === 'distance' ? formatSportDistance(data.value.summary.distance, filters.value.type) : formatDuration(data.value.summary.seconds),
  icon: props.block.kind === 'count' ? 'radix-icons:list-bullet' : props.block.kind === 'distance' ? 'radix-icons:arrow-top-right' : 'radix-icons:clock',
}]);
</script>
<template>
  <div class="min-w-0 space-y-2 rounded-xl" :data-dashboard-block="block.id">
    <ChartSummaries v-if="['count', 'distance', 'time'].includes(block.kind)" :items="summary" :compact="block.compact"><template #actions><DashboardBlockControls :block-id="block.id" :title="title" :width="block.width" :summary-width="summaryBlockWidth(block)" :compact="block.compact" /></template><template #value="{ item }"><DistanceSummaryValue v-if="block.kind === 'distance'" :distances="sportDistances" :sport="filters.type" :value="item.value" /><template v-else>{{ item.value }}</template></template></ChartSummaries>
    <section v-else-if="block.kind === 'distanceChart' && filters.type === 'all'" class="activity-card space-y-4 p-4 sm:p-6">
      <DashboardBlockHeader :title="title" />
      <p v-if="!distances.length" class="text-sm text-muted-foreground">No distance data in this period.</p>
      <TabsRoot v-else v-model="distanceSport" class="min-w-0 space-y-4">
        <div class="max-w-full overflow-x-auto">
          <TabsList aria-label="Distance chart sports" class="inline-flex min-w-full items-center gap-1 rounded-lg bg-muted p-1">
            <TabsTrigger v-for="item in distances" :key="item.sport" :value="item.sport" class="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-md px-4 text-sm font-medium transition-colors hover:bg-background/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{{ sportDefinition(item.sport).label }}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent v-if="distanceSport" :key="distanceSport" :value="distanceSport">
          <ActivityMetricChart embedded :sport="distanceSport" :show-header="false" :title="sportDefinition(distanceSport).label" :buckets="sportData.buckets" metric="distance" :monthly="sportData.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion" />
        </TabsContent>
      </TabsRoot>
    </section>
    <ActivityMetricChart v-else-if="block.kind === 'distanceChart' || block.kind === 'timeChart'" embedded :sport="filters.type" :title="title" :buckets="data.buckets" :metric="block.kind === 'distanceChart' ? 'distance' : 'seconds'" :monthly="data.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion" />
    <ActivityTypesChart v-else-if="block.kind === 'types'" :title="title" :types="data.types" :active="active" :reduced-motion="reducedMotion" />
    <TrainingGoals v-else-if="block.kind === 'goals'" :title="title" :sport="scope" :activities="scopedActivities" />
    <TrainingComparison v-else-if="block.kind === 'comparison'" :title="title" :sport="scope" :activities="scopedActivities" :active="active" :dark="dark" />
    <TrainingTrends v-else-if="block.kind === 'trends'" :title="title" :sport="scope" :activities="scopedActivities" :period="filters.period" :range="filters.range" :active="active" :dark="dark" />
    <TrainingExecutionHistory v-else-if="block.kind === 'executionHistory'" :title="title" :sport="scope" :activities="activities" :period="filters.period" :range="filters.range" :active="active" :dark="dark" />
    <section v-else class="min-w-0 space-y-3" :aria-label="title">
      <DashboardBlockHeader class="px-1" :title="title" />
      <template v-if="block.kind === 'table'">
        <p v-if="!rows.length" class="activity-card p-6 text-muted-foreground" role="status">No activities in this period</p>
        <ActivitiesTable v-else embedded :active="active" :records="rows" :comparison-records="activities" :settings="{ columns: block.columns, pageSize: block.pageSize }" :filter-key="JSON.stringify(filters)" />
      </template>
      <ActivityCalendarPanel v-else-if="block.kind === 'calendar'" embedded :side-details="block.width === 2" :activities="rows" />
    </section>
  </div>
</template>
