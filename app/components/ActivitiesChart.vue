<template>
  <div class="min-w-0 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-xs text-muted-foreground">{{ period === 'all' ? 'Grouped by month' : 'Weeks start on Monday · current week is partial' }}</p>
      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" :disabled="!prefs.canEdit.value" @click="customizeOpen = true">Customize view</Button>
        <PreferenceResetButton scope="layout" />
      </div>
    </div>
    <DashboardEditor v-model:open="customizeOpen" scope="charts" />
    <div v-if="!blocks.length" class="activity-card space-y-3 p-8 text-center">
      <p class="text-sm text-muted-foreground">Your dashboard is empty. Add a block to get started.</p>
      <Button variant="outline" :disabled="!prefs.canEdit.value" @click="customizeOpen = true">Customize view</Button>
    </div>
    <DashboardGrid v-else :blocks="blocks" :filters="prefs.state.value.activityFilters" :activities="activities" :active="active" :dark="dark" @update:blocks="prefs.update({ 'layout.blocks': $event }, true)" />
    <RunningComparison :activities="activities" />
    <RunningGoals :activities="activities" />
    <RunningTrends :activities="filteredActivities" :period="period" :active="active" :dark="dark" />
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { Button } from '@/components/ui/button';
import DashboardGrid from './custom/DashboardGrid.vue';
import DashboardEditor from './custom/DashboardEditor.vue';
import PreferenceResetButton from './PreferenceResetButton.vue';
import RunningComparison from './RunningComparison.vue';
import RunningGoals from './RunningGoals.vue';
import RunningTrends from './RunningTrends.vue';
import { useAppStore } from '~/utils/stores/app';
import { chartDashboardBlocks } from '~/utils/interface-preferences';
import { filterActivitiesByPeriod } from '~/utils/activity-charts';
import { useNow } from '@vueuse/core';
defineProps<{ active: boolean }>();
const { activities } = storeToRefs(useAppStore());
const prefs = useInterfacePreferences();
const customizeOpen = ref(false);
const period = computed(() => prefs.state.value.activityFilters.period);
const now = useNow({ interval: 60_000 });
const filteredActivities = computed(() => filterActivitiesByPeriod(activities.value, period.value, prefs.state.value.activityFilters.type, now.value));
const blocks = computed(() => chartDashboardBlocks(prefs.state.value.layout));
const colorMode = useColorMode();
const dark = computed(() => colorMode.value === 'dark');
</script>
