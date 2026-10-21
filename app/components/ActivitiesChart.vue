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
      <ActivityTypesChart v-else :data-chart-id="id" :class="tileClasses(id, fullWidth)" :types="data.types" :active="active" :reduced-motion="reducedMotion">
        <template #actions><ChartDragHandle chart-id="types" title="Activity types" /><ChartWidthToggle chart-id="types" title="Activity types" /></template>
      </ActivityTypesChart>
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
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import ActivityTypesChart from './charts/ActivityTypesChart.vue';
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
</script>
