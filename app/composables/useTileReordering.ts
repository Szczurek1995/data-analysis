import { nextTick, onScopeDispose, ref, watch, type Ref } from 'vue';
import { moveItem } from '~/utils/preferences/interface-preferences';

export function useTileReordering(options: {
  ids: () => string[]; canEdit: Ref<boolean>; saveOrder: (order: string[]) => void;
  attribute: string; label: string;
}) {
  const grid = ref<HTMLElement | null>(null);
  const draggedId = ref<string | null>(null), targetId = ref<string | null>(null);
  const announcement = ref('');
  function cancel() { draggedId.value = targetId.value = null; }
  function move(source: string, target: string) {
    if (!options.canEdit.value || source === target) return;
    const ids = options.ids(), from = ids.indexOf(source), to = ids.indexOf(target);
    if (from < 0 || to < 0) return;
    const focused = document.activeElement;
    options.saveOrder(moveItem(ids, from, to));
    announcement.value = `${options.label} moved to position ${to + 1} of ${ids.length}`;
    if (focused instanceof HTMLElement && grid.value?.contains(focused)) void nextTick(() => { if (focused.isConnected) focused.focus({ preventScroll: true }); });
  }
  function start(event: PointerEvent, id: string) {
    if (!options.canEdit.value || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
    draggedId.value = targetId.value = id;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function track(event: PointerEvent) {
    if (!draggedId.value) return;
    const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(`[${options.attribute}]`);
    targetId.value = tile && grid.value?.contains(tile) ? tile.getAttribute(options.attribute) : null;
  }
  function finish() {
    const source = draggedId.value, target = targetId.value;
    cancel();
    if (source && target) move(source, target);
  }
  function moveBy(id: string, offset: number) {
    const ids = options.ids(), index = ids.indexOf(id);
    const target = index >= 0 ? ids[index + offset] : undefined;
    if (target) move(id, target);
  }
  watch(options.canEdit, enabled => { if (!enabled) cancel(); });
  watch(grid, element => { if (!element) cancel(); });
  watch(options.ids, ids => { if (draggedId.value && !ids.includes(draggedId.value)) cancel(); });
  onScopeDispose(cancel);
  return { grid, draggedId, targetId, announcement, canEdit: options.canEdit, start, track, finish, cancel, moveBy };
}
