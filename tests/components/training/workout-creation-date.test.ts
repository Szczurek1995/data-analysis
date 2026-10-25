// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { createPinia } from 'pinia';
import WorkoutEditor from '../../../app/components/training/WorkoutEditor.vue';
import type { PlannedWorkout } from '../../../shared/types/training';

// Date validation is independent of the popup's focus/positioning lifecycle.
// Search and real form selection are covered by select-search and browser tests.
vi.mock('../../../app/components/training/WorkoutFields.vue', async () => {
  const { defineComponent, onMounted } = await import('vue');
  return { default: defineComponent({
    props: { modelValue: { type: Object, required: true } },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
      onMounted(() => {
        if (!props.modelValue.sport) emit('update:modelValue', { ...props.modelValue, sport: 'Run', kind: props.modelValue.kind || 'Session' });
      });
      return () => null;
    },
  }) };
});

let app: App | undefined;
const saveWorkout = vi.fn(async () => {});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 25, 12));
  saveWorkout.mockClear();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('useFirestoreData', () => ({ uid: ref('a'), ready: ref(true), training: { workouts: ref([]), loaded: ref(true), busy: ref(false), saveWorkout } }));
});
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.useRealTimers(); });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
async function mount(date: string, workout: PlannedWorkout | null = null) {
  const host = document.createElement('div'); document.body.append(host);
  const open = ref(false);
  app = createApp(defineComponent({ setup: () => () => h(WorkoutEditor, { date, workout, open: open.value, 'onUpdate:open': value => { open.value = value; } }) }));
  app.use(createPinia()); app.mount(host); open.value = true; await settle();
}
async function save() {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle();
}

it('starts a new run on today when the selected calendar day is in the past', async () => {
  await mount('2026-10-20'); await save();
  expect(saveWorkout).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-10-25' }), false, undefined);
});

it('rejects a new run that became past while the dialog was open, even before the clock refresh', async () => {
  await mount('2026-10-25');
  vi.setSystemTime(new Date(2026, 9, 26, 0, 0, 1)); await save();
  expect(saveWorkout).not.toHaveBeenCalled();
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('today or a future date');
});

it('allows a future date for a new run', async () => {
  await mount('2026-10-26'); await save();
  expect(saveWorkout).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-10-26' }), false, undefined);
});

it('preserves editing existing historical runs', async () => {
  const workout: PlannedWorkout = { id: 'old', date: '2026-10-20', kind: 'Run', description: '', distance: null, seconds: null, planId: null, activityId: null, skipped: false, notes: '', effort: null };
  await mount(workout.date, workout); await save();
  expect(saveWorkout).toHaveBeenCalledWith({ ...workout, sport: 'Run' }, false, workout);
});
