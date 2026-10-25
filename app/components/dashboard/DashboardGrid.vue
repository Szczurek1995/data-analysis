<script setup lang="ts">
import { nextTick, provide, ref, watch } from 'vue';
import { useIntervalFn } from '@vueuse/core';
import { createDashboardDatasets, dashboardFilterKey } from '~/utils/dashboard/dashboard-data';
import DashboardBlock from './DashboardBlock.vue';
import { cycleDashboardBlockWidth, dashboardBlockSpan, isSummaryKind, type DashboardBlock as Block, type DashboardFilters } from '~/utils/dashboard/custom-dashboard';
import type { ActivityModel } from '#shared/types/domain';
import { useTileReordering } from '~/composables/useTileReordering';
import { dashboardControlsKey } from '~/components/dashboard/context';
import { useDashboardMasonry } from '~/composables/useDashboardMasonry';
const props = defineProps<{ blocks: Block[]; filters: DashboardFilters; activities: ActivityModel[]; active: boolean; dark: boolean }>();
const emit = defineEmits<{ 'update:blocks': [blocks: Block[]] }>();
const prefs = useInterfacePreferences();
const now = ref(new Date());
function refreshDay() {
  const date = new Date();
  if (date.toDateString() !== now.value.toDateString()) now.value = date;
}
useIntervalFn(refreshDay, 60_000);
watch(() => props.active, active => { if (active) refreshDay(); });
const datasets = createDashboardDatasets({ activities: () => props.activities, blocks: () => props.blocks, filters: () => props.filters, now: () => now.value });
const reorder = useTileReordering({
  ids: () => props.blocks.map(block => block.id), canEdit: prefs.canEdit,
  attribute: 'data-dashboard-block', label: 'Block',
  saveOrder: ids => {
    const blocks = new Map(props.blocks.map(block => [block.id, block]));
    emit('update:blocks', ids.map(id => blocks.get(id)!));
  },
});
const grid = reorder.grid;
const masonry = useDashboardMasonry({ grid, active: () => props.active, items: () => props.blocks.map(block => `${block.id}:${dashboardBlockSpan(block)}:${block.compact}`) });
function toggleWidth(id: string) {
  if (!prefs.canEdit.value) return;
  emit('update:blocks', props.blocks.map(block => block.id === id ? cycleDashboardBlockWidth(block) : block));
}
function toggleCompact(id: string) {
  const block = props.blocks.find(block => block.id === id);
  if (!prefs.canEdit.value || !block || !isSummaryKind(block.kind)) return;
  emit('update:blocks', props.blocks.map(block => block.id === id ? { ...block, compact: !block.compact } : block));
  void nextTick(() => grid.value?.querySelector<HTMLButtonElement>(`[data-dashboard-block="${id}"] [data-compact-control]`)?.focus({ preventScroll: true }));
}
provide(dashboardControlsKey, { reorder, toggleWidth, toggleCompact });
watch(() => props.active, active => { if (!active) reorder.cancel(); });
watch(prefs.accountId, reorder.cancel);
</script>
<template>
  <div class="min-w-0">
    <div ref="grid" class="dashboard-grid grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-6" :data-masonry-ready="masonry.ready.value || undefined">
      <DashboardBlock v-for="block in blocks" :key="prefs.accountId.value + ':' + block.id" :block="block" :dataset="datasets.get(dashboardFilterKey(filters))" :filters="filters" :activities="activities" :active="active" :dark="dark" :class="[{ 2: 'xl:col-span-2', 3: 'xl:col-span-3', 6: 'xl:col-span-6' }[dashboardBlockSpan(block)], { 'ring-2 ring-primary': reorder.targetId.value === block.id, 'opacity-60': reorder.draggedId.value === block.id }]" />
    </div>
    <p class="sr-only" aria-live="polite">{{ reorder.announcement.value }}</p>
  </div>
</template>
<style scoped>
@media (min-width: 80rem) {
  .dashboard-grid[data-masonry-ready='true'] {
    grid-auto-flow: row dense;
    grid-auto-rows: 1px;
    row-gap: 0;
  }
  .dashboard-grid[data-masonry-ready='true'] > :deep([data-dashboard-block]) {
    grid-row: span var(--dashboard-row-span);
  }
}
</style>
