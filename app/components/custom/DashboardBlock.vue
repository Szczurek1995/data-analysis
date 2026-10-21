<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import type { DashboardDataset } from '~/utils/dashboard-data';
import { useMediaQuery } from '@vueuse/core';
import type { ActivityModel } from '~/utils/types/types';
import { buildActivityChartData } from '~/utils/activity-charts';
import { BLOCK_LABELS, effectiveBlockFilters, filterDashboardActivities, summaryBlockWidth, type DashboardBlock, type DashboardFilters } from '~/utils/custom-dashboard';
import { formatDistance, formatDuration } from '~/utils/ui';
import ActivityMetricChart from '../charts/ActivityMetricChart.vue';
import ActivityTypesChart from '../charts/ActivityTypesChart.vue';
import ChartSummaries from '../charts/ChartSummaries.vue';
import ActivitiesTable from '../ActivitiesTable.vue';
import DashboardBlockControls from './DashboardBlockControls.vue';
const ActivityCalendarPanel = defineAsyncComponent(() => import('../ActivityCalendarPanel.vue'));
const props = defineProps<{ dataset?: DashboardDataset; block: DashboardBlock; filters: DashboardFilters; activities: ActivityModel[]; active: boolean; dark: boolean }>();
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = ref(new Date());
watch(() => props.active, active => { if (active) now.value = new Date(); });
const filters = computed(() => effectiveBlockFilters(props.block, props.filters));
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
    <p v-if="!block.inheritFilters" class="px-1 text-xs text-muted-foreground">Custom filters: {{ filters.type === 'all' ? 'All activities' : filters.type }} · {{ filters.period === 'all' ? 'All history' : filters.period + ' weeks' }}</p>
    <ChartSummaries v-if="['count', 'distance', 'time'].includes(block.kind)" :items="summary" :compact="block.compact"><template #actions><DashboardBlockControls :block-id="block.id" :title="title" :width="block.width" :summary-width="summaryBlockWidth(block)" :compact="block.compact" /></template></ChartSummaries>
    <ActivityMetricChart v-else-if="block.kind === 'distanceChart' || block.kind === 'timeChart'" embedded :title="title" :buckets="data.buckets" :metric="block.kind === 'distanceChart' ? 'distance' : 'seconds'" :monthly="data.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion"><template #actions><DashboardBlockControls :block-id="block.id" :title="title" :width="block.width" /></template></ActivityMetricChart>
    <ActivityTypesChart v-else-if="block.kind === 'types'" :title="title" :types="data.types" :active="active" :reduced-motion="reducedMotion"><template #actions><DashboardBlockControls :block-id="block.id" :title="title" :width="block.width" /></template></ActivityTypesChart>
    <section v-else class="min-w-0 space-y-3" :aria-label="title">
      <div class="flex items-start justify-between gap-3 px-1"><h3 class="text-lg font-semibold">{{ title }}</h3><DashboardBlockControls :block-id="block.id" :title="title" :width="block.width" /></div>
      <template v-if="block.kind === 'table'">
        <p v-if="!rows.length" class="activity-card p-6 text-muted-foreground" role="status">No activities in this period</p>
        <ActivitiesTable v-else embedded :active="active" :records="rows" :settings="{ type: filters.type, columns: block.columns, pageSize: block.pageSize }" :filter-key="JSON.stringify(filters)" />
      </template>
      <ActivityCalendarPanel v-else-if="block.kind === 'calendar'" embedded :side-details="block.width === 2" :activities="rows" />
    </section>
  </div>
</template>
