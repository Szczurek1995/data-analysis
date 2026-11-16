// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue';
import type { ActivityModel } from '#shared/types/domain';
import type { PlannedWorkout } from '#shared/types/training';
import TrainingExecutionHistory from '../../../app/components/training/TrainingExecutionHistory.vue';
import { currentRange, localDay, shiftDay } from '../../../app/utils/training/metrics';

vi.mock('vue-chartjs', () => ({ Bar: defineComponent({ props: ['data'], setup: props => () => h('div', { 'data-history-chart': JSON.stringify(props.data) }) }) }));
vi.mock('@vueuse/core', async importOriginal => ({ ...await importOriginal<typeof import('@vueuse/core')>(), useNow: () => ref(now) }));
vi.mock('../../../app/components/charts/ChartDataDetails.vue', () => ({ default: defineComponent({ setup: (_, { slots }) => () => h('div', slots.default?.()) }) }));
vi.mock('../../../app/components/training/WorkoutEditor.vue', () => ({ default: defineComponent({ props: ['open', 'workout'], setup: props => () => props.open ? h('p', { 'data-editing-workout': (props.workout as PlannedWorkout)?.id }, 'Existing workout editor') : null }) }));
let app: App | undefined;
// Monday leaves an empty current week ahead of the workouts from Sunday.
const now = new Date('2026-11-16T12:00:00');
const today = localDay(now);
const date = shiftDay(today, -1);
const workoutWeek = currentRange('week', new Date(date + 'T12:00:00'));
const viewWorkoutsLabel = `View workouts for ${workoutWeek.start} to ${workoutWeek.end}`;
const workouts = ref<PlannedWorkout[]>([]), loaded = ref(true), error = ref(''), uid = ref('account');
const start = vi.fn();
const activities = ref<ActivityModel[]>([]);
const workout = (id: string, fields: Partial<PlannedWorkout> = {}): PlannedWorkout => ({ id, date, kind: 'Easy run', sport: 'Run', description: '', distance: 6000, seconds: 1800, planId: null, activityId: null, skipped: false, notes: '', effort: null, ...fields });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
function button(label: string) { return [...document.querySelectorAll<HTMLButtonElement>('button')].find(row => row.textContent?.trim() === label || row.getAttribute('aria-label') === label)!; }
async function mount() {
  const state = reactive({ active: true, sport: 'all', period: 4 as const });
  const host = document.createElement('div'); document.body.append(host);
  app = createApp({ render: () => h(TrainingExecutionHistory, { ...state, activities: activities.value }) }); app.mount(host); await settle();
  return state;
}
beforeEach(() => {
  start.mockReset(); loaded.value = true; error.value = ''; uid.value = 'account'; workouts.value = []; activities.value = [];
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('useFirestoreData', () => ({ uid, ready: ref(true), training: { workouts, loaded, error, busy: ref(false), start } }));
});
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

describe('Training plan history UI', () => {
  it('renders full-plan totals and source values, opens the existing editor and reacts to changes', async () => {
    workouts.value = [workout('done', { activityId: 1 }), workout('missed', { skipped: true })];
    activities.value = [{ id: 1, name: 'Earlier activity', start_date: '2020-01-01T12:00:00', sport_type: 'TrailRun', type: 'Run', distance: 5000, moving_time: 1500 }] as ActivityModel[];
    const state = await mount();
    expect(document.body.textContent).toContain('1/2 completed · 50.0% completed');
    expect(document.body.textContent).toContain('12.00');
    expect(document.body.textContent).toContain('00:25:00 actual');
    expect(button(`View workouts for ${today} to ${today}`).disabled).toBe(true);
    button(viewWorkoutsLabel).click(); await settle();
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Earlier activity');
    expect(dialog.textContent).toContain('Skipped');
    button(`Review Easy run on ${date}`).click(); await settle();
    expect(document.querySelector('[data-editing-workout]')?.getAttribute('data-editing-workout')).toBe('done');
    workouts.value = [workout('done', { activityId: 1 })]; await settle();
    expect(document.body.textContent).toContain('1/1 completed · 100.0% completed');
    expect(dialog.textContent).not.toContain('Skipped');
    state.active = false; await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('updates inherited sport and closes details on account changes', async () => {
    workouts.value = [workout('run'), workout('ride', { sport: 'Ride', kind: 'Ride' })];
    const state = await mount();
    expect(document.body.textContent).toContain('0/2 completed');
    state.sport = 'Ride'; await settle();
    expect(document.body.textContent).toContain('0/1 completed');
    button(viewWorkoutsLabel).click(); await settle();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Cycling');
    uid.value = 'another-account'; await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('shows loading, retry and empty states without displaying stale history', async () => {
    loaded.value = false; workouts.value = [workout('stale')];
    await mount();
    expect(document.body.textContent).toContain('Loading training data');
    expect(document.querySelector('[data-history-chart]')).toBeNull();
    error.value = 'Training connection failed'; await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Training connection failed');
    button('Retry training connection').click(); expect(start).toHaveBeenCalledOnce();
    error.value = ''; loaded.value = true; workouts.value = []; await settle();
    expect(document.body.textContent).toContain('Completion unavailable');
    expect(document.body.textContent).toContain('No planned workouts in this period');
  });
});
