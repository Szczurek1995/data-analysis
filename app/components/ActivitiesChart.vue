<template>
  <div class="min-w-0 space-y-5">
    <Teleport defer to="#chartFilters">
    <div class="flex flex-wrap items-center gap-2 sm:gap-3">
    <div class="grid w-96 max-w-full grid-cols-2 items-center gap-2 sm:gap-3">
      <div class="min-w-0">
        <label :for="typeId" class="sr-only">Activity type</label>
        <Select v-model="selectedType" :disabled="!prefs.canEdit.value">
          <SelectTrigger :id="typeId" class="w-full min-w-0 px-2 sm:px-3"><SelectValue placeholder="All activities" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All activities</SelectItem><SelectItem v-if="selectedType !== 'all' && !availableTypes.includes(selectedType)" :value="selectedType">{{ selectedType }} (no activities)</SelectItem><SelectItem v-for="type in availableTypes" :key="type" :value="type">{{ type }}</SelectItem></SelectContent>
        </Select>
      </div>
      <div class="min-w-0">
        <label :for="periodId" class="sr-only">Period</label>
        <Select v-model="period" :disabled="!prefs.canEdit.value">
          <SelectTrigger :id="periodId" class="w-full min-w-0 px-2 sm:px-3"><SelectValue placeholder="12 weeks" /></SelectTrigger>
          <SelectContent><SelectItem :value="4">4 weeks</SelectItem><SelectItem :value="12">12 weeks</SelectItem><SelectItem :value="52">52 weeks</SelectItem><SelectItem value="all">All history</SelectItem></SelectContent>
        </Select>
      </div>
    </div>
    <SavedActivityViews view="charts" quick-target="#chartSavedViews" />
    </div>
    </Teleport>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-xs text-muted-foreground">{{ data.monthly ? 'Grouped by month' : 'Weeks start on Monday · current week is partial' }}</p>
      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" :disabled="!prefs.canEdit.value" @click="customizeOpen = true">Customize view</Button>
        <PreferenceResetButton scope="layout" />
      </div>
    </div>
    <ChartLayoutEditor v-model:open="customizeOpen" />
    <ChartSummaries :items="summaries" :compact="prefs.state.value.layout.summaries.compact" />
    <div v-if="!summaries.length && !chartIds.length" class="activity-card space-y-3 p-8 text-center">
      <p class="text-sm text-muted-foreground">All tiles are hidden.</p>
      <Button variant="outline" :disabled="!prefs.canEdit.value" @click="customizeOpen = true">Customize view</Button>
    </div>
    <div v-if="!data.summary.count" class="activity-card p-12 text-center text-muted-foreground" role="status">No activities in this period</div>
    <template v-else>
      <div ref="chartGrid" class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <template v-for="{ id, fullWidth } in chartTiles" :key="id">
        <ActivityMetricChart v-if="id !== 'types'" :data-chart-id="id" :class="tileClasses(id, fullWidth)" :buckets="data.buckets" :metric="id === 'distance' ? 'distance' : 'seconds'" :title="id === 'distance' ? 'Distance over time' : 'Training time'" :monthly="data.monthly" :active="active" :dark="dark" :reduced-motion="reducedMotion" />
      <section v-else :data-chart-id="id" class="activity-types-card activity-card min-w-0 p-4 sm:p-6" :class="tileClasses(id, fullWidth)" aria-labelledby="activity-types-title">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 id="activity-types-title" class="text-lg font-bold tracking-tight">Activity types</h3>
            <p class="mt-1 text-sm text-muted-foreground">Share of activities by count in the selected period.</p>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <ChartDragHandle chart-id="types" title="Activity types" />
            <ChartWidthToggle chart-id="types" title="Activity types" />
          </div>
        </div>
        <div class="activity-types-content mt-5 grid min-w-0 grid-cols-1 items-center gap-6">
          <div class="relative h-56 min-w-0 w-full sm:h-64">
            <Doughnut v-if="active" :data="typeData" :options="typeOptions" role="img" aria-label="Share of activity types" aria-describedby="activity-types-data" />
          </div>
          <ul id="activity-types-data" class="m-0 min-w-0 max-w-full list-none space-y-3 p-0" aria-label="Activity type legend">
            <li v-for="type in data.types" :key="type.type" class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border pb-3 text-sm">
              <span class="min-w-0 max-w-full font-medium [overflow-wrap:anywhere]"><span class="mr-2 inline-block size-2.5 rounded-full" :style="{ backgroundColor: type.color }" aria-hidden="true" />{{ type.type }}</span>
              <span class="min-w-0 max-w-full tabular-nums text-muted-foreground [overflow-wrap:anywhere]">{{ type.count }} activities · {{ type.percentage.toFixed(1) }}%</span>
            </li>
          </ul>
        </div>
      </section>
      </template>
      </div>
    </template>
    <p class="sr-only" aria-live="polite">{{ reordering.announcement.value }}</p>
  </div>
</template>
<script setup lang="ts">
import { computed, provide, ref, useId, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMediaQuery } from '@vueuse/core';
import { Doughnut } from 'vue-chartjs';
import { Chart as ChartJS, ArcElement, Tooltip, type ChartOptions } from 'chart.js';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import ActivityMetricChart from './charts/ActivityMetricChart.vue';
import ChartSummaries from './charts/ChartSummaries.vue';
import ChartWidthToggle from './charts/ChartWidthToggle.vue';
import ChartDragHandle from './charts/ChartDragHandle.vue';
import PreferenceResetButton from './PreferenceResetButton.vue';
import { chartReorderingKey, useChartReordering } from '~/composables/useChartReordering';
import { useAppStore } from '~/utils/stores/app';
import { activityType, buildActivityChartData, type ChartPeriod } from '~/utils/activity-charts';
import { formatDistance, formatDuration } from '~/utils/ui';
import { Button } from '@/components/ui/button';
import { chartTileLayout, visibleTiles } from '~/utils/interface-preferences';
ChartJS.register(ArcElement, Tooltip);
const props = defineProps<{ active: boolean }>();
const { activities } = storeToRefs(useAppStore());
const prefs = useInterfacePreferences();
const reordering = useChartReordering();
const chartGrid = reordering.grid;
provide(chartReorderingKey, reordering);
watch(() => props.active, active => { if (!active) reordering.cancel(); });
function tileClasses(id: string, fullWidth: boolean) {
  return { 'xl:col-span-2': fullWidth, 'ring-2 ring-primary': reordering.targetId.value === id, 'opacity-60': reordering.draggedId.value === id };
}
const customizeOpen = ref(false);
const selectedType = computed({ get: () => prefs.state.value.charts.type, set: value => prefs.update({ 'charts.type': value }) });
const period = computed<ChartPeriod>({ get: () => prefs.state.value.charts.period, set: value => prefs.update({ 'charts.period': value }) });
const chartIds = computed(() => visibleTiles(prefs.state.value.layout.charts));
const chartTiles = computed(() => chartTileLayout(prefs.state.value.layout.charts));
const typeId = useId();
const periodId = useId();
const colorMode = useColorMode();
const dark = computed(() => colorMode.value === 'dark');
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const now = ref(new Date());
watch(() => props.active, active => { if (active) now.value = new Date(); });
const availableTypes = computed(() => [...new Set(activities.value.map(activityType))].sort());
const data = computed(() => buildActivityChartData(activities.value, period.value, selectedType.value, now.value));
const summaryDefinitions = computed(() => ({
  activities: { label: 'Activities', value: String(data.value.summary.count), icon: 'radix-icons:activity-log' },
  distance: { label: 'Distance', value: formatDistance(data.value.summary.distance), icon: 'radix-icons:arrow-top-right' },
  time: { label: 'Training time', value: formatDuration(data.value.summary.seconds), icon: 'radix-icons:clock' },
}));
const summaries = computed(() => visibleTiles(prefs.state.value.layout.summaries).map(id => summaryDefinitions.value[id as keyof typeof summaryDefinitions.value]));
const typeData = computed(() => ({ labels: data.value.types.map(type => type.type), datasets: [{ data: data.value.types.map(type => type.count), backgroundColor: data.value.types.map(type => type.color), borderWidth: 0, hoverOffset: reducedMotion.value ? 0 : 4 }] }));
const typeOptions = computed<ChartOptions<'doughnut'>>(() => ({ responsive: true, maintainAspectRatio: false, cutout: '72%', animation: reducedMotion.value ? false : { duration: 250 }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: item => {
  const type = data.value.types[item.dataIndex]!;
  return type.count + ' activities · ' + type.percentage.toFixed(1) + '%';
} } } } }));
</script>

<style scoped>
.activity-types-card { container: activity-types / inline-size; }
@container activity-types (min-width: 40rem) {
  .activity-types-content { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
