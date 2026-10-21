<script setup lang="ts">
import { computed, nextTick, provide, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Button } from '@/components/ui/button';
import { useAppStore } from '~/utils/stores/app';
import { activityType } from '~/utils/activity-charts';
import { cycleDashboardBlockWidth, dashboardBlockSpan, isSummaryKind } from '~/utils/custom-dashboard';
import { useTileReordering } from '~/composables/useTileReordering';
import { dashboardControlsKey } from '~/composables/dashboard-controls';
import DashboardFilters from './custom/DashboardFilters.vue';
import DashboardBlock from './custom/DashboardBlock.vue';
import DashboardEditor from './custom/DashboardEditor.vue';
const props = defineProps<{ active: boolean }>();
const prefs = useInterfacePreferences();
const reorder = useTileReordering({
  ids: () => prefs.state.value.custom.blocks.map(block => block.id), canEdit: prefs.canEdit,
  attribute: 'data-dashboard-block', label: 'Block',
  saveOrder: ids => {
    const blocks = new Map(prefs.state.value.custom.blocks.map(block => [block.id, block]));
    prefs.update({ 'custom.blocks': ids.map(id => blocks.get(id)!) }, true);
  },
});
const grid = reorder.grid;
function toggleWidth(id: string) {
  if (!prefs.canEdit.value) return;
  prefs.update({ 'custom.blocks': prefs.state.value.custom.blocks.map(block => block.id === id ? cycleDashboardBlockWidth(block) : block) }, true);
}
function toggleCompact(id: string) {
  const block = prefs.state.value.custom.blocks.find(block => block.id === id);
  if (!prefs.canEdit.value || !block || !isSummaryKind(block.kind)) return;
  prefs.update({ 'custom.blocks': prefs.state.value.custom.blocks.map(block => block.id === id ? { ...block, compact: !block.compact } : block) }, true);
  void nextTick(() => root.value?.querySelector<HTMLButtonElement>(`[data-dashboard-block="${id}"] [data-compact-control]`)?.focus({ preventScroll: true }));
}
provide(dashboardControlsKey, { reorder, toggleWidth, toggleCompact });
watch(() => props.active, active => { if (!active) reorder.cancel(); });
watch(prefs.accountId, reorder.cancel);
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
    <div v-else ref="grid" class="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-6">
      <DashboardBlock v-for="block in prefs.state.value.custom.blocks" :key="prefs.accountId.value + ':' + block.id" :block="block" :filters="filters" :activities="activities" :active="props.active" :dark="dark" :class="[{ 2: 'xl:col-span-2', 3: 'xl:col-span-3', 6: 'xl:col-span-6' }[dashboardBlockSpan(block)], { 'ring-2 ring-primary': reorder.targetId.value === block.id, 'opacity-60': reorder.draggedId.value === block.id }]" />
    </div>
    <p class="sr-only" aria-live="polite">{{ reorder.announcement.value }}</p>
    <DashboardEditor v-model:open="editOpen" :types="types" @close-auto-focus="restoreEditorFocus" />
  </div>
</template>
