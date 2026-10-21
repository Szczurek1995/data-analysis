<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { Button } from '@/components/ui/button';
import { useAppStore } from '~/utils/stores/app';
import { activityType } from '~/utils/activity-charts';
import DashboardFilters from './custom/DashboardFilters.vue';
import DashboardGrid from './custom/DashboardGrid.vue';
import DashboardEditor from './custom/DashboardEditor.vue';
const props = defineProps<{ active: boolean }>();
const prefs = useInterfacePreferences();
const { activities } = storeToRefs(useAppStore());
const types = computed(() => [...new Set(activities.value.map(activityType))].sort());
const filters = computed({ get: () => prefs.state.value.custom.filters, set: value => prefs.update({ 'custom.filters': value }) });
const editOpen = ref(false);
const root = ref<HTMLElement>();
function restoreEditorFocus(event: Event) {
  event.preventDefault();
  root.value?.querySelector<HTMLButtonElement>('[data-edit-dashboard]')?.focus();
}
const theme = useColorMode();
const dark = computed(() => theme.value === 'dark');
</script>
<template>
  <div ref="root" class="min-w-0 space-y-5">
    <Teleport defer to="#customFilters"><DashboardFilters v-model="filters" :types="types" :disabled="!prefs.canEdit.value" /></Teleport>
    <div class="flex flex-wrap items-center justify-between gap-3"><p class="text-xs text-muted-foreground">Your dashboard · blocks can use their own filters</p><Button data-edit-dashboard variant="outline" size="sm" :disabled="!prefs.canEdit.value" @click="editOpen = true">Edit dashboard</Button></div>
    <div v-if="!prefs.state.value.custom.blocks.length" class="activity-card space-y-3 p-8 text-center"><h3 class="text-lg font-semibold">Build your own dashboard</h3><p class="text-sm text-muted-foreground">Choose summaries, charts, tables and calendars to see your training your way.</p><Button :disabled="!prefs.canEdit.value" @click="editOpen = true">Add block</Button></div>
    <DashboardGrid v-else :blocks="prefs.state.value.custom.blocks" :filters="filters" :activities="activities" :active="props.active" :dark="dark" @update:blocks="prefs.update({ 'custom.blocks': $event }, true)" />
    <DashboardEditor v-model:open="editOpen" :types="types" @close-auto-focus="restoreEditorFocus" />
  </div>
</template>
