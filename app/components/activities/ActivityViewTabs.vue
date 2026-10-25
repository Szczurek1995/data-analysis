<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, useId, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { Button } from '@/components/ui/button';
import { activityViewPaths, type ActivityView } from '#shared/utils/activity-views';
import { moveItem } from '~/utils/preferences/interface-preferences';

const props = defineProps<{ activeView: ActivityView }>();
const prefs = useInterfacePreferences();
const group = ref<HTMLElement | null>(null);
const draggedId = ref<ActivityView | null>(null);
const targetId = ref<ActivityView | null>(null);
const announcement = ref('');
const instructionsId = useId();
const definitions = {
  custom: { label: 'Custom', icon: 'radix-icons:dashboard' },
  table: { label: 'Table', icon: 'radix-icons:table' },
  calendar: { label: 'Calendar', icon: 'radix-icons:calendar' },
  charts: { label: 'Charts', icon: 'radix-icons:bar-chart' },
};
const views = computed(() => prefs.state.value.tabs.order.map(id => ({ id, ...definitions[id] })));
let press: { id: ActivityView; x: number; y: number; pointerId: number; element: HTMLElement } | null = null;
let suppressClick = false;
let clickTimer: ReturnType<typeof setTimeout> | undefined;
function blockDragClick() {
  suppressClick = true;
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => { suppressClick = false; }, 0);
}
function cancel() {
  if (draggedId.value) blockDragClick();
  press = null;
  draggedId.value = targetId.value = null;
}
function move(source: ActivityView, target: ActivityView) {
  if (!prefs.canEdit.value || source === target) return;
  const order = prefs.state.value.tabs.order;
  const from = order.indexOf(source), to = order.indexOf(target);
  if (from < 0 || to < 0) return;
  const focused = document.activeElement instanceof HTMLElement && group.value?.contains(document.activeElement)
    ? document.activeElement.dataset.activityTab : undefined;
  prefs.update({ 'tabs.order': moveItem(order, from, to) }, true);
  announcement.value = `${definitions[source].label}: position ${to + 1} of ${order.length}`;
  if (focused) void nextTick(() => group.value?.querySelector<HTMLElement>(`[data-activity-tab="${focused}"]`)?.focus({ preventScroll: true }));
}
function start(event: PointerEvent, id: ActivityView) {
  if (!prefs.canEdit.value || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  press = { id, x: event.clientX, y: event.clientY, pointerId: event.pointerId, element: event.currentTarget as HTMLElement };
}
function track(event: PointerEvent) {
  if (!press || event.pointerId !== press.pointerId) return;
  if (!draggedId.value) {
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6) return;
    draggedId.value = press.id;
    press.element.setPointerCapture(press.pointerId);
  }
  const tab = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-activity-tab]');
  targetId.value = tab && group.value?.contains(tab) ? tab.dataset.activityTab as ActivityView : null;
}
function finish(event: PointerEvent) {
  if (!press || event.pointerId !== press.pointerId) return;
  const source = draggedId.value, target = targetId.value;
  cancel();
  if (source && target) move(source, target);
}
function click(event: MouseEvent) {
  if (!suppressClick) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  suppressClick = false;
}
function keydown(event: KeyboardEvent, id: ActivityView) {
  if (event.key === 'Escape') { cancel(); return; }
  if (!event.altKey || !event.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const order = prefs.state.value.tabs.order;
  const target = order[order.indexOf(id) + (event.key === 'ArrowLeft' ? -1 : 1)];
  if (target) move(id, target);
}
watch(() => props.activeView, cancel);
watch(prefs.canEdit, enabled => { if (!enabled) cancel(); });
onScopeDispose(() => { clearTimeout(clickTimer); });
</script>

<template>
  <div ref="group" class="activity-view-tabs ml-auto flex shrink-0 items-center gap-1 rounded-lg bg-muted p-1 xl:w-96" role="group" aria-label="Activity views" @click.capture="click">
    <Button v-for="view in views" :key="view.id" as-child :variant="activeView === view.id ? 'default' : 'ghost'" size="sm" class="h-12 min-w-0 flex-1 touch-pan-y select-none flex-col gap-1 px-1 text-[11px] sm:h-8 sm:w-auto sm:flex-none sm:flex-row sm:gap-2 sm:px-3 sm:text-sm xl:flex-1" :class="{ 'cursor-pointer': !draggedId, 'cursor-grabbing': !!draggedId, 'opacity-60': draggedId === view.id, 'ring-2 ring-ring': targetId === view.id }">
      <NuxtLink
        :to="activityViewPaths[view.id]" :data-activity-tab="view.id" :aria-label="view.label + ' view'" :aria-controls="'activity-' + view.id" :aria-current="activeView === view.id ? 'page' : undefined"
        :aria-describedby="instructionsId" :title="view.label + ' — drag to reorder'" :draggable="false"
        @pointerdown="start($event, view.id)" @pointermove="track" @pointerup="finish" @pointercancel="cancel" @lostpointercapture="cancel" @dragstart.prevent @keydown="keydown($event, view.id)">
        <Icon :icon="view.icon" aria-hidden="true" /><span>{{ view.label }}</span>
      </NuxtLink>
    </Button>
    <span :id="instructionsId" class="sr-only">Click to open a view. Drag to reorder, or press Alt + Shift + Left or Right arrow. Escape cancels dragging.</span>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style scoped>
@media (width < 640px) {
  .activity-view-tabs {
    position: fixed;
    inset: auto 0 0;
    z-index: 30;
    width: 100%;
    border-top: 1px solid hsl(var(--border));
    border-radius: 0;
    background: hsl(var(--card));
    padding: 0.5rem 0.75rem calc(0.5rem + env(safe-area-inset-bottom, 0px));
    box-shadow: 0 -4px 16px rgb(0 0 0 / 0.08);
  }
}
</style>
