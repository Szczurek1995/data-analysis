<template>
  <div class="min-w-0" :data-activity-view="viewActive">
    <div class="activity-card mb-5 p-3 sm:p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="activity-toolbar min-w-0 max-w-full">
          <div id="filterByType" class="activity-controls" />
          <div id="calendarControls" class="activity-controls" />
          <div id="chartFilters" class="activity-controls" />
          <div id="customFilters" class="activity-controls" />
        </div>
        <ActivityViewTabs :active-view="viewActive" />
      </div>
      <div id="tableSavedViews" class="activity-controls" />
      <div id="chartSavedViews" class="activity-controls" />
      <InterfacePreferencesStatus errors-only class="empty:hidden" />
    </div>
    <div id="activity-table" class="activity-view min-w-0"><ActivitiesTable :active="viewActive === 'table'" /></div>
    <div id="activity-calendar" class="activity-view min-w-0"><ActivitiesCalendar v-if="calendarLoaded" /></div>
    <div id="activity-charts" class="activity-view min-w-0"><ActivitiesChart v-if="chartsLoaded" :active="viewActive === 'charts'" /></div>
    <div id="activity-custom" class="activity-view min-w-0"><ActivitiesCustom v-if="customLoaded" :active="viewActive === 'custom'" /></div>
  </div>
</template>
<script setup lang="ts">
import ActivityViewTabs from './ActivityViewTabs.vue';
import ActivitiesTable from './ActivitiesTable.vue';
import { activityViewFromPath } from '#shared/utils/activity-views';
const ActivitiesCalendar = defineAsyncComponent(() => import('./ActivitiesCalendar.vue'));
const ActivitiesChart = defineAsyncComponent(() => import('./ActivitiesChart.vue'));
const ActivitiesCustom = defineAsyncComponent(() => import('./ActivitiesCustom.vue'));
const route = useRoute();
const viewActive = computed(() => activityViewFromPath(route.path));
const calendarLoaded = ref(false);
const chartsLoaded = ref(false);
const customLoaded = ref(false);
watch(viewActive, view => {
  if (view === 'calendar') calendarLoaded.value = true;
  if (view === 'charts') chartsLoaded.value = true;
  if (view === 'custom') customLoaded.value = true;
}, { immediate: true });
</script>

<style scoped>
/* Switch all panels with one attribute update to avoid a transient empty
   layout that clamps the page scroll position between v-show updates. */
.activity-view { display: none; }
.activity-controls { display: none; }
[data-activity-view='table'] #filterByType,
[data-activity-view='table'] #tableSavedViews,
[data-activity-view='calendar'] #calendarControls,
[data-activity-view='charts'] #chartSavedViews,
[data-activity-view='charts'] #chartFilters,
[data-activity-view='custom'] #customFilters { display: block; }
[data-activity-view='table'] > #activity-table,
[data-activity-view='calendar'] > #activity-calendar,
[data-activity-view='charts'] > #activity-charts,
[data-activity-view='custom'] > #activity-custom { display: block; }
</style>
