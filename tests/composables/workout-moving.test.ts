// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref, type EffectScope } from 'vue';
import type { PlannedWorkout } from '../../shared/types/training';
import { useWorkoutMoving } from '../../app/composables/useWorkoutMoving';

const workout = (fields: Partial<PlannedWorkout> = {}): PlannedWorkout => ({ id: 'run', date: '2026-10-24', kind: 'Easy', description: 'Keep me', distance: 5000, seconds: 1800, activityId: null, planId: 'plan', notes: 'Notes', effort: 3, skipped: false, ...fields });
let scope: EffectScope;
afterEach(() => { scope?.stop(); document.body.innerHTML = ''; Reflect.deleteProperty(document, 'elementFromPoint'); });
async function settle() { for (let i = 0; i < 5; i++) await nextTick(); }
function setup(row = workout()) {
  const rows = ref([row]), enabled = ref(true), account = ref<string | null>('a'), today = ref('2026-10-24');
  const save = vi.fn(async (updated: PlannedWorkout) => { rows.value = [updated]; });
  const onMoved = vi.fn();
  scope = effectScope();
  const move = scope.run(() => useWorkoutMoving({ workouts: () => rows.value, canEdit: enabled, accountId: account, today: () => today.value, save, onMoved }))!;
  const root = document.createElement('div'), handle = document.createElement('button'), cell = document.createElement('div');
  handle.dataset.workoutId = row.id; cell.dataset.workoutDay = '2026-10-26';
  handle.setPointerCapture = vi.fn(); handle.hasPointerCapture = () => false;
  root.append(handle, cell); document.body.append(root); move.grid.value = root;
  let target: Element | null = cell;
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => target });
  const pointer = (x = 0, y = 0, pointerType = 'mouse') => ({ pointerId: 1, isPrimary: true, pointerType, button: 0, clientX: x, clientY: y, currentTarget: handle }) as unknown as PointerEvent;
  return { move, rows, row, handle, cell, save, onMoved, account, enabled, today, pointer, pointAt: (value: Element | null) => { target = value; } };
}

describe('Moving calendar workouts', () => {
  it('moves one workout forward with its original snapshot and preserves metadata', async () => {
    const { move, row, rows, save, pointer } = setup();
    move.start(pointer(), row); move.track(pointer(100, 100));
    expect(move.targetDay.value).toBe('2026-10-26');
    move.finish(pointer(100, 100)); await settle();
    expect(save).toHaveBeenCalledWith({ ...row, date: '2026-10-26' }, false, row);
    expect(rows.value[0]).toEqual({ ...row, date: '2026-10-26' });
    expect(move.announcement.value).toContain('2026-10-26');
  });
  it.each([{ activityId: 1 }, { skipped: true }])('locks linked and skipped workouts: %j', async fields => {
    const { move, row, save, pointer } = setup(workout(fields));
    move.start(pointer(), row); move.track(pointer(100, 100)); move.finish(pointer(100, 100));
    move.moveBy(row, 1); await settle();
    expect(move.source.value).toBeNull(); expect(save).not.toHaveBeenCalled();
  });
  it.each(['2026-10-23', '2026-10-24'])('rejects dropping in the past or on the unchanged date: %s', async day => {
    const { move, row, cell, save, pointer } = setup(); cell.dataset.workoutDay = day;
    move.start(pointer(), row); move.track(pointer(100, 100));
    expect(move.targetDay.value).toBeNull(); move.finish(pointer(100, 100)); await settle();
    expect(save).not.toHaveBeenCalled();
  });
  it.each(['2026-10-24', '2026-10-26'])('allows moving a future workout to an earlier date on or after today: %s', async day => {
    const { move, row, cell, save, pointer } = setup(workout({ date: '2026-10-28' })); cell.dataset.workoutDay = day;
    move.start(pointer(), row); move.track(pointer(100, 100)); move.finish(pointer(100, 100)); await settle();
    expect(save).toHaveBeenCalledWith({ ...row, date: day }, false, row);
  });
  it('invalidates a past drop target when the local date changes at midnight', async () => {
    const { move, row, cell, today, save, pointer } = setup(workout({ date: '2026-10-28' })); cell.dataset.workoutDay = '2026-10-24';
    move.start(pointer(), row); move.track(pointer(100, 100)); expect(move.targetDay.value).toBe('2026-10-24');
    today.value = '2026-10-25'; await settle(); expect(move.targetDay.value).toBeNull();
    move.finish(pointer(100, 100)); await settle(); expect(save).not.toHaveBeenCalled();
  });
  it('does not save a tap, cancellation or a drop outside this calendar', async () => {
    const { move, row, save, pointer, pointAt } = setup();
    move.start(pointer(0, 0, 'touch'), row); move.finish(pointer(2, 2, 'touch'));
    move.start(pointer(), row); move.track(pointer(100, 100)); move.cancel(); move.finish(pointer(100, 100));
    const otherCalendar = document.createElement('div'); otherCalendar.dataset.workoutDay = '2026-10-26'; document.body.append(otherCalendar); pointAt(otherCalendar);
    move.start(pointer(), row); move.track(pointer(100, 100)); move.finish(pointer(100, 100)); await settle();
    expect(save).not.toHaveBeenCalled();
  });
  it('supports touch pointers and stops a drag when a run becomes completed', async () => {
    const { move, row, rows, save, pointer } = setup();
    move.start(pointer(0, 0, 'touch'), row); move.track(pointer(100, 100, 'touch'));
    expect(move.dragging.value).toBe(true);
    rows.value = [{ ...row, activityId: 1 }]; await settle();
    move.finish(pointer(100, 100, 'touch')); expect(save).not.toHaveBeenCalled();
  });
  it('reports a failed save and keeps the original date', async () => {
    const { move, row, rows, save } = setup(); save.mockRejectedValueOnce(new Error('Workout changed in another window.'));
    move.moveBy(row, 7); await settle();
    expect(rows.value[0]?.date).toBe(row.date);
    expect(move.error.value).toContain('another window'); expect(move.announcement.value).toBe('');
  });
  it('ignores a late result after the account changes', async () => {
    const { move, row, save, account, onMoved } = setup();
    const delayed = Promise.withResolvers<undefined>(); save.mockImplementationOnce(() => delayed.promise);
    move.moveBy(row, 1); account.value = 'b'; await settle(); delayed.resolve(undefined); await settle();
    expect(onMoved).not.toHaveBeenCalled(); expect(move.announcement.value).toBe(''); expect(move.error.value).toBe('');
  });
  it('moves by keyboard across a month boundary and refuses saving while busy', async () => {
    const { move, row, save, enabled } = setup(workout({ date: '2026-10-31' }));
    move.moveBy(row, 1); await settle(); expect(save).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-11-01' }), false, row);
    enabled.value = false; move.moveBy(row, 7); await settle(); expect(save).toHaveBeenCalledTimes(1);
  });
  it('allows keyboard movement back to today but never into yesterday', async () => {
    const { move, row, rows, save } = setup(workout({ date: '2026-10-28' }));
    move.moveBy(row, -4); await settle(); expect(rows.value[0]?.date).toBe('2026-10-24');
    move.moveBy(rows.value[0]!, -1); await settle(); expect(save).toHaveBeenCalledTimes(1);
  });
});
