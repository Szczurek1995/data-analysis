<template>
  <div class="activities-main min-w-0" :data-activity-view="viewActive" :data-filters-open="filtersOpen">
    <div class="activity-card mb-5 p-3 sm:p-4">
      <button
        type="button" class="flex min-h-11 w-full items-center gap-3 text-left sm:hidden"
        :aria-expanded="filtersOpen" :aria-controls="filtersId + ' ' + savedFiltersId"
        @click="filtersOpen = !filtersOpen">
        <Icon icon="radix-icons:mixer-horizontal" class="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span class="shrink-0 text-sm font-semibold">{{ viewActive === 'calendar' ? 'Calendar controls' : 'Filters' }}</span>
        <span v-if="filterSummary" class="min-w-0 flex-1 truncate text-xs text-muted-foreground">{{ filterSummary }}</span>
        <Icon :icon="filtersOpen ? 'radix-icons:chevron-up' : 'radix-icons:chevron-down'" class="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div :id="filtersId" class="activity-filter-panel activity-toolbar flex min-w-0 max-w-full flex-wrap items-center gap-3">
          <div v-show="viewActive !== 'calendar'" class="flex min-w-0 max-w-full items-center gap-2"><ActivityFilters v-model="filters" :types="types" :disabled="!prefs.canEdit.value" /><PreferenceResetButton scope="filters" /></div>
          <div id="filterByType" class="activity-controls" />
          <div id="calendarControls" class="activity-controls" />
          <div v-show="viewActive !== 'calendar'"><SavedActivityViews quick-target="#activitySavedViews" :active="viewActive !== 'calendar'" /></div>
        </div>
        <ActivityViewTabs :active-view="viewActive" />
      </div>
      <div v-show="viewActive !== 'calendar'" :id="savedFiltersId" class="activity-filter-panel">
        <div id="activitySavedViews" />
      </div>
      <InterfacePreferencesStatus errors-only class="empty:hidden" />
    </div>
    <div id="activity-table" class="activity-view min-w-0"><ActivitiesTable :active="viewActive === 'table'" /></div>
    <div id="activity-calendar" class="activity-view min-w-0"><ActivitiesCalendar v-if="calendarLoaded" :active="viewActive === 'calendar'" /></div>
    <div id="activity-charts" class="activity-view min-w-0"><ActivitiesChart v-if="chartsLoaded" :active="viewActive === 'charts'" /></div>
    <div id="activity-custom" class="activity-view min-w-0"><ActivitiesCustom v-if="customLoaded" :active="viewActive === 'custom'" /></div>
  </div>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import ActivityViewTabs from './ActivityViewTabs.vue';
import ActivityFilters from './ActivityFilters.vue';
import SavedActivityViews from '../preferences/SavedActivityViews.vue';
import PreferenceResetButton from '../preferences/PreferenceResetButton.vue';
import { useAppStore } from '~/stores/app';
import { activityType } from '~/utils/activities/activity-charts';
import ActivitiesTable from './ActivitiesTable.vue';
import { activityViewFromPath } from '#shared/utils/activity-views';
const ActivitiesCalendar = defineAsyncComponent(() => import('./calendar/ActivitiesCalendar.vue'));
const ActivitiesChart = defineAsyncComponent(() => import('./ActivitiesChart.vue'));
const ActivitiesCustom = defineAsyncComponent(() => import('./ActivitiesCustom.vue'));
const route = useRoute();
const prefs = useInterfacePreferences();
const filtersOpen = ref(false);
const filtersId = useId();
const savedFiltersId = useId();
const viewActive = computed(() => activityViewFromPath(route.path));
const filters = computed({ get: () => prefs.state.value.activityFilters, set: value => {
  const current = prefs.state.value.activityFilters;
  const patch: Record<string, unknown> = {};
  if (value.type !== current.type) patch['activityFilters.type'] = value.type;
  if (value.period !== current.period) patch['activityFilters.period'] = value.period;
  prefs.update(patch);
} });
const store = useAppStore();
const types = computed(() => {
  const counts = new Map<string, number>();
  for (const activity of store.activities) { const type = activityType(activity); counts.set(type, (counts.get(type) ?? 0) + 1); }
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([type, count]) => ({ type, count }));
});
const filterSummary = computed(() => viewActive.value === 'calendar' ? '' :
  (filters.value.type === 'all' ? 'All activities' : filters.value.type) + ' · ' + (filters.value.period === 'all' ? 'All history' : filters.value.period + ' weeks'));
const calendarLoaded = ref(false);
const chartsLoaded = ref(false);
const customLoaded = ref(false);
watch(viewActive, view => {
  filtersOpen.value = false;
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
[data-activity-view='calendar'] #calendarControls { display: block; }
[data-activity-view='table'] > #activity-table,
[data-activity-view='calendar'] > #activity-calendar,
[data-activity-view='charts'] > #activity-charts,
[data-activity-view='custom'] > #activity-custom { display: block; }
@media (width < 640px) {
  .activities-main { padding-bottom: calc(5rem + env(safe-area-inset-bottom, 0px)); }
  .activities-main > .activity-card { padding-block: 0.25rem; }
  [data-filters-open='false'] .activity-filter-panel { display: none; }
  [data-filters-open='true'] .activity-toolbar { width: 100%; padding-block: 0.5rem; }
}
</style>
