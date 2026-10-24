<script setup lang="ts">
import { computed, defineAsyncComponent, provide, ref, watch } from 'vue';
import type { DashboardDataset } from '~/utils/dashboard-data';
import { useMediaQuery } from '@vueuse/core';
import type { ActivityModel } from '~/utils/types/types';
import { buildActivityChartData } from '~/utils/activity-charts';
import { BLOCK_LABELS, filterDashboardActivities, summaryBlockWidth, type DashboardBlock, type DashboardFilters } from '~/utils/custom-dashboard';
import { formatDistance, formatDuration } from '~/utils/ui';
import ActivityMetricChart from '../charts/ActivityMetricChart.vue';
import ActivityTypesChart from '../charts/ActivityTypesChart.vue';
import ChartSummaries from '../charts/ChartSummaries.vue';
import ActivitiesTable from '../ActivitiesTable.vue';
import DashboardBlockControls from './DashboardBlockControls.vue';
import RunningGoals from '../RunningGoals.vue';
import RunningComparison from '../RunningComparison.vue';
import RunningTrends from '../RunningTrends.vue';
import DashboardBlockHeader from './DashboardBlockHeader.vue';
import { dashboardBlockKey } from '~/composables/dashboard-controls';
const ActivityCalendarPanel = defineAsyncComponent(() => import('../ActivityCalendarPanel.vue'));
const props = defineProps<{ dataset?: DashboardDataset; block: DashboardBlock; filters: DashboardFilters; activities: ActivityModel[]; active: boolean; dark: boolean }>();
provide(dashboardBlockKey, computed(() => props.block));
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = ref(new Date());
watch(() => props.active, active => { if (active) now.value = new Date(); });
const filters = computed(() => props.filters);
const rows = computed(() => props.dataset?.rows ?? filterDashboardActivities(props.activities, filters.value, now.value));
const data = computed(() => props.dataset?.data ?? buildActivityChartData(props.activities, filters.value.period, filters.value.type, now.value));
const title = computed(() => props.block.title || BLOCK_LABELS[props.block.kind]);
const summary = computed(() => [{ label: title.value,
  value: props.block.kind === 'count' ? String(data.value.summary.count) : props.block.kind === 'distance' ? formatDistance(data.value.summary.distance) : formatDuration(data.value.summary.seconds),
  icon: props.block.kind === 'count' ? 'radix-icons:list-bullet' : props.block.kind === 'distance' ? 'radix-icons:arrow-top-right' : 'radix-icons:clock',
}]);
</script>
<template>
  <div class="min-w-0 space-y-2 rounded-xl" :data-dashboard-block="block.id">
    <ChartSummaries v-if="['count', 'distance', 'time'].includes(block.kind)" :items="summary" :compact="block.compact"><template #actions><DashboardBlockControls :block-id="block.id" :title="title" :width="block.width" :summary-width="summaryBlockWidth(block)" :compact="block.compact" /></template></ChartSummaries>
    <ActivityMetricChart v-else-if="block.kind === 'distanceChart' || block.kind === 'timeChart'" embedded :title="title" :buckets="data.buckets" :metric="block.kind === 'distanceChart' ? 'distance' : 'seconds'" :monthly="data.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion" />
    <ActivityTypesChart v-else-if="block.kind === 'types'" :title="title" :types="data.types" :active="active" :reduced-motion="reducedMotion" />
    <RunningGoals v-else-if="block.kind === 'runningGoals'" :title="title" :activities="activities" />
    <RunningComparison v-else-if="block.kind === 'runningComparison'" :title="title" :activities="activities" />
    <RunningTrends v-else-if="block.kind === 'runningTrends'" :title="title" :activities="rows" :period="filters.period" :active="active" :dark="dark" />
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
