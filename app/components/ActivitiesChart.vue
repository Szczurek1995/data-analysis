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
    <DashboardEditor v-model:open="customizeOpen" scope="charts" :types="availableTypes" />
    <div v-if="!blocks.length" class="activity-card space-y-3 p-8 text-center">
      <p class="text-sm text-muted-foreground">Your dashboard is empty. Add a block to get started.</p>
      <Button variant="outline" :disabled="!prefs.canEdit.value" @click="customizeOpen = true">Customize view</Button>
    </div>
    <DashboardGrid v-else :blocks="blocks" :filters="prefs.state.value.charts" :activities="activities" :active="active" :dark="dark" @update:blocks="prefs.update({ 'layout.blocks': $event }, true)" />
  </div>
</template>
<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import DashboardGrid from './custom/DashboardGrid.vue';
import DashboardEditor from './custom/DashboardEditor.vue';
import PreferenceResetButton from './PreferenceResetButton.vue';
import { useAppStore } from '~/utils/stores/app';
import { activityType, buildActivityChartData, type ChartPeriod } from '~/utils/activity-charts';
import { chartDashboardBlocks } from '~/utils/interface-preferences';
const props = defineProps<{ active: boolean }>();
const { activities } = storeToRefs(useAppStore());
const prefs = useInterfacePreferences();
const customizeOpen = ref(false);
const selectedType = computed({ get: () => prefs.state.value.charts.type, set: value => prefs.update({ 'charts.type': value }) });
const period = computed<ChartPeriod>({ get: () => prefs.state.value.charts.period, set: value => prefs.update({ 'charts.period': value }) });
const blocks = computed(() => chartDashboardBlocks(prefs.state.value.layout));
const typeId = useId();
const periodId = useId();
const colorMode = useColorMode();
const dark = computed(() => colorMode.value === 'dark');
const now = ref(new Date());
watch(() => props.active, active => { if (active) now.value = new Date(); });
const availableTypes = computed(() => [...new Set(activities.value.map(activityType))].sort());
const data = computed(() => buildActivityChartData(activities.value, period.value, selectedType.value, now.value));
</script>
