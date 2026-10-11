<template>
  <div class="min-w-0">
    <div class="activity-card mb-5 p-3 sm:p-4">
      <div class="flex flex-nowrap items-center justify-between gap-2 sm:flex-wrap sm:gap-3">
        <p class="text-xs font-bold uppercase tracking-widest text-muted-foreground">Your training</p>
        <div class="flex items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Activity views">
          <Button
v-for="view in views" :key="view.id" type="button" :variant="viewActive === view.id ? 'default' : 'ghost'" size="sm" class="h-9 w-9 px-0 sm:h-8 sm:w-auto sm:px-3"
            :aria-label="view.label + ' view'" :aria-controls="'activity-' + view.id" :aria-pressed="viewActive === view.id" @click="changeView(view.id)">
            <Icon :icon="view.icon" aria-hidden="true" /><span class="hidden sm:inline">{{ view.label }}</span>
          </Button>
        </div>
      </div>
      <div v-show="viewActive === 'table'" id="filterByType" class="mt-4 border-t border-border pt-4" />
    </div>
    <div v-show="viewActive === 'table'" id="activity-table" class="min-w-0"><ActivitiesTable :active="viewActive === 'table'" /></div>
    <div v-show="viewActive === 'calendar'" id="activity-calendar" class="min-w-0"><ActivitiesCalendar v-if="calendarLoaded" /></div>
    <div v-show="viewActive === 'charts'" id="activity-charts" class="min-w-0"><ActivitiesChart v-if="chartsLoaded" :active="viewActive === 'charts'" /></div>
  </div>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { Button } from '@/components/ui/button';
import ActivitiesTable from './ActivitiesTable.vue';
const ActivitiesCalendar = defineAsyncComponent(() => import('./ActivitiesCalendar.vue'));
const ActivitiesChart = defineAsyncComponent(() => import('./ActivitiesChart.vue'));
type ActivityView = 'table' | 'calendar' | 'charts';
const viewActive = ref<ActivityView>('table');
const calendarLoaded = ref(false);
const chartsLoaded = ref(false);
const views = [
  { id: 'table' as const, label: 'Table', icon: 'radix-icons:table' },
  { id: 'calendar' as const, label: 'Calendar', icon: 'radix-icons:calendar' },
  { id: 'charts' as const, label: 'Charts', icon: 'radix-icons:bar-chart' },
];
function changeView(view: ActivityView) {
  if (view === 'calendar') calendarLoaded.value = true;
  if (view === 'charts') chartsLoaded.value = true;
  viewActive.value = view;
}
</script>
