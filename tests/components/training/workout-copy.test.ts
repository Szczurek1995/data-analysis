// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import WorkoutCopyDialog from '../../../app/components/training/WorkoutCopyDialog.vue';
import { localDay, shiftDay } from '../../../app/utils/training/metrics';
import type { PlannedWorkout } from '#shared/types/training';

vi.mock('../../../app/components/shared/DatePicker.vue', () => ({ default: defineComponent({ setup: () => () => h('button', 'Date picker') }) }));
let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 12; i++) await nextTick(); }
function button(name: string) { return [...document.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === name)!; }
describe('Workout copy preview', () => {
  it('supports deselection, previews occupied dates, freezes a failed operation for safe retry and restores focus', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const today = localDay(new Date()), uid = ref('owner');
    const row: PlannedWorkout = { id: 'a', date: today, sport: 'Run', kind: 'Easy', description: 'Plan', distance: 5000, seconds: 1800, planId: 'analysis', activityId: 1, skipped: false, notes: 'Private', effort: 8 };
    const copyWorkouts = vi.fn().mockRejectedValueOnce(new Error('Write not confirmed')).mockResolvedValue(undefined);
    const training = { copyWorkouts, workouts: ref([{ ...row, id: 'occupied', date: shiftDay(today, 7) }]), loaded: ref(true), busy: ref(false) };
    vi.stubGlobal('useFirestoreData', () => ({ uid, ready: ref(true), training }));
    const open = ref(false), host = document.createElement('div'); document.body.append(host);
    app = createApp(defineComponent({ setup: () => () => h('div', [h('button', { onClick: () => { open.value = true; } }, 'Start copy'), h(WorkoutCopyDialog, { open: open.value, 'onUpdate:open': value => { open.value = value; }, rows: [row, { ...row, id: 'b', kind: 'Second', skipped: true, activityId: null }], week: false, sourceDate: today })]) })); app.mount(host);
    button('Start copy').focus(); button('Start copy').click(); await settle();
    expect(document.body.textContent).toContain('Already planned on this day (kept)');
    document.querySelectorAll<HTMLButtonElement>('[role="checkbox"]')[1]!.click(); await settle();
    button('Copy selected workouts').click(); await settle();
    expect(copyWorkouts).toHaveBeenCalledOnce();
    const [operation, proposals] = copyWorkouts.mock.calls[0]!;
    expect(proposals).toEqual([{ sport: 'Run', date: shiftDay(today, 7), kind: 'Easy', description: 'Plan', distance: 5000, seconds: 1800 }]);
    expect(document.body.textContent).toContain('Write not confirmed');
    expect(document.querySelector<HTMLButtonElement>('[role="checkbox"]')!.disabled).toBe(true);
    button('Retry copy').click(); await settle();
    expect(copyWorkouts).toHaveBeenLastCalledWith(operation, proposals);
    expect(open.value).toBe(false);
    expect(document.activeElement).toBe(button('Start copy'));
    button('Start copy').click(); await settle(); uid.value = 'other'; await settle();
    expect(open.value).toBe(false);
  });
});
