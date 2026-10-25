import { nextTick, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue';
import type { PlannedWorkout } from '#shared/types/training';
import { validDay } from '#shared/utils/training';
import { shiftDay } from '~/utils/training/metrics';

export const canMovePlannedWorkout = (row: PlannedWorkout) => row.activityId === null && !row.skipped;

export function useWorkoutMoving(options: {
  workouts: () => PlannedWorkout[];
  canEdit: Ref<boolean>;
  accountId: Ref<string | null>;
  today: () => string;
  save: (row: PlannedWorkout, remove: boolean, expected: PlannedWorkout) => Promise<void>;
  onMoved: (day: string) => void;
}) {
  const grid = ref<HTMLElement | null>(null);
  const source = shallowRef<PlannedWorkout | null>(null);
  const dragging = ref(false), targetDay = ref<string | null>(null);
  const announcement = ref(''), error = ref('');
  let pointer: { id: number; x: number; y: number; handle: HTMLElement } | null = null;
  let suppressClickUntil = 0;
  let suppressedWorkoutId: string | null = null;
  let pendingFocus: { id: string; day: string; owner: string | null } | null = null;

  async function restoreFocus() {
    const request = pendingFocus;
    if (!request || !options.workouts().some(row => row.id === request.id && row.date === request.day)) return;
    pendingFocus = null;
    await nextTick();
    if (options.accountId.value !== request.owner) return;
    const handle = [...(grid.value?.querySelectorAll<HTMLElement>('[data-workout-id]') ?? [])].find(element => element.dataset.workoutId === request.id);
    handle?.focus({ preventScroll: true });
  }

  function cancel() {
    const previous = pointer;
    if (dragging.value) { suppressClickUntil = Date.now() + 300; suppressedWorkoutId = source.value?.id ?? null; }
    pointer = null; source.value = null; dragging.value = false; targetDay.value = null;
    if (previous?.handle.hasPointerCapture?.(previous.id)) previous.handle.releasePointerCapture(previous.id);
  }
  function canMove(row: PlannedWorkout) { return options.canEdit.value && canMovePlannedWorkout(row); }
  function start(event: PointerEvent, row: PlannedWorkout) {
    if (!canMove(row) || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
    cancel(); error.value = ''; announcement.value = '';
    pendingFocus = null;
    const handle = event.currentTarget as HTMLElement;
    handle.focus({ preventScroll: true });
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, handle };
    source.value = { ...row };
    handle.setPointerCapture(event.pointerId);
  }
  function track(event: PointerEvent) {
    if (!pointer || event.pointerId !== pointer.id || !source.value) return;
    if (!dragging.value && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 6) return;
    dragging.value = true;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-workout-day]');
    const day = cell && grid.value?.contains(cell) ? cell.dataset.workoutDay : undefined;
    targetDay.value = day && validDay(day) && day >= options.today() && day !== source.value.date ? day : null;
  }
  async function move(row: PlannedWorkout, day: string) {
    const current = options.workouts().find(item => item.id === row.id);
    if (!current || !canMove(current) || !validDay(day) || day < options.today() || day === row.date) return;
    const owner = options.accountId.value;
    error.value = '';
    try {
      await options.save({ ...row, date: day }, false, row);
      if (owner !== options.accountId.value) return;
      options.onMoved(day);
      announcement.value = `${row.kind} moved to ${day}.`;
      pendingFocus = { id: row.id, day, owner };
      void restoreFocus();
    } catch (cause) {
      if (owner !== options.accountId.value) return;
      error.value = cause instanceof Error ? cause.message : 'Could not move the workout. Please retry.';
    }
  }
  function finish(event: PointerEvent) {
    if (!pointer || event.pointerId !== pointer.id) return;
    track(event);
    const row = source.value, day = targetDay.value, moved = dragging.value;
    cancel();
    if (moved && row && day) void move(row, day);
  }
  function moveBy(row: PlannedWorkout, days: number) {
    if (canMove(row) && days !== 0) void move({ ...row }, shiftDay(row.date, days));
  }
  function ignoreClick(id: string) { return id === suppressedWorkoutId && Date.now() < suppressClickUntil; }
  watch(options.canEdit, enabled => { if (!enabled) cancel(); });
  watch(options.accountId, () => { cancel(); pendingFocus = null; error.value = ''; announcement.value = ''; });
  watch(options.workouts, rows => {
    if (source.value && !rows.some(row => row.id === source.value!.id && canMovePlannedWorkout(row))) cancel();
    void restoreFocus();
  });
  watch(options.today, day => { if (targetDay.value && targetDay.value < day) targetDay.value = null; });
  onScopeDispose(() => { cancel(); pendingFocus = null; });
  return { grid, source, dragging, targetDay, announcement, error, canMove, start, track, finish, cancel, moveBy, ignoreClick };
}
