import { onScopeDispose, ref, watch, type InjectionKey } from 'vue';
import { moveItem, visibleTiles } from '~/utils/interface-preferences';

export const chartReorderingKey: InjectionKey<ReturnType<typeof useChartReordering>> = Symbol('chart-reordering');

export function useChartReordering() {
  const prefs = useInterfacePreferences();
  const grid = ref<HTMLElement | null>(null);
  const draggedId = ref<string | null>(null);
  const targetId = ref<string | null>(null);
  const announcement = ref('');
  function cancel() { draggedId.value = targetId.value = null; }
  function move(source: string, target: string) {
    if (!prefs.canEdit.value || source === target) return;
    const layout = prefs.state.value.layout.charts;
    const visible = visibleTiles(layout);
    const from = visible.indexOf(source), to = visible.indexOf(target);
    if (from < 0 || to < 0) return;
    const next = moveItem(visible, from, to);
    let index = 0;
    const order = layout.order.map(id => layout.hidden.includes(id) ? id : next[index++]!);
    prefs.update({ 'layout.charts': { ...layout, order } }, true);
    announcement.value = `Chart moved to position ${to + 1} of ${visible.length}`;
  }
  function start(event: PointerEvent, id: string) {
    if (!prefs.canEdit.value || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
    draggedId.value = targetId.value = id;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function track(event: PointerEvent) {
    if (!draggedId.value) return;
    const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-chart-id]');
    targetId.value = tile && grid.value?.contains(tile) ? tile.dataset.chartId ?? null : null;
  }
  function finish() {
    const source = draggedId.value, target = targetId.value;
    cancel();
    if (source && target) move(source, target);
  }
  function moveBy(id: string, offset: number) {
    const visible = visibleTiles(prefs.state.value.layout.charts);
    const index = visible.indexOf(id);
    const target = index >= 0 ? visible[index + offset] : undefined;
    if (target) move(id, target);
  }
  watch(prefs.canEdit, enabled => { if (!enabled) cancel(); });
  watch(grid, element => { if (!element) cancel(); });
  onScopeDispose(cancel);
  return { grid, draggedId, targetId, announcement, canEdit: prefs.canEdit, start, track, finish, cancel, moveBy };
}
