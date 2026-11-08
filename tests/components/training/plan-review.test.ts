// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp, nextTick, ref, type App } from 'vue';
import PlanReview from '../../../app/components/training/PlanReview.vue';
import type { TrainingPlan } from '../../../shared/types/training';

// Exercise proposal selection independently of the workout form's calendars and selects.
vi.mock('../../../app/components/training/WorkoutFields.vue', () => ({ default: { template: '<div />', props: ['modelValue'] } }));

let app: App | undefined;
const publishPlan = vi.fn(async () => {});
const rejectProposals = vi.fn(async () => {});
const pendingAnalysis = ref<import('#shared/types/domain').AnalysisEntry | null>(null);
const rememberAnalysis = vi.fn((entry: import('#shared/types/domain').AnalysisEntry) => { pendingAnalysis.value = entry; });
const busy = ref(false);
const loaded = ref(true);
const plans = ref<TrainingPlan[]>([]);
const proposals = [
  { date: '2026-11-09', kind: 'Easy run', description: '', distance: 5000, seconds: null },
  { date: '2026-11-10', kind: 'Recovery', description: '', distance: null, seconds: null },
];
const approveLabel = 'Approve and add to calendar';
const rejectLabel = 'Reject all proposed workouts';

beforeEach(async () => {
  publishPlan.mockReset(); rejectProposals.mockReset(); rememberAnalysis.mockClear(); pendingAnalysis.value = null; busy.value = false; loaded.value = true; plans.value = [];
  vi.stubGlobal('useFirestoreData', () => ({
    uid: ref('account'), ready: ref(true), analysisBusy: ref(false), pendingAnalysis, rememberAnalysis,
    training: { workouts: ref([]), plans, loaded, error: ref(''), busy, publishPlan, rejectProposals },
  }));
  const host = document.createElement('div'); document.body.append(host);
  app = createApp(PlanReview, { proposals, sourceId: 'analysis' }); app.mount(host);
  await nextTick();
});
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
function button(label: string) {
  return [...document.querySelectorAll('button')].find(row => row.textContent?.trim() === label || row.getAttribute('aria-label') === label)!;
}

it('removes a collapsed proposal and publishes only the remaining workout without shifting its expanded state', async () => {
  const details = [...document.querySelectorAll('details')];
  details[1]!.open = true;
  const remove = button('Remove proposed workout: 2026-11-09 · Easy run');
  expect(remove.closest('details')).toBeNull();
  remove.click(); await nextTick(); await nextTick();
  expect(document.querySelectorAll('details')).toHaveLength(1);
  expect(document.querySelector('details')).toBe(details[1]);
  expect(document.querySelector('details')!.open).toBe(true);
  button(approveLabel).click(); await nextTick();
  expect(publishPlan).toHaveBeenCalledWith('analysis', expect.any(String), [expect.objectContaining(proposals[1]!)], [], { proposalIds: [1], complete: true });
  expect(proposals).toHaveLength(2);
});

it('rejects every proposal without writing workouts and hides the empty review', async () => {
  button(rejectLabel).click(); await nextTick(); await nextTick();
  expect(document.querySelectorAll('details')).toHaveLength(0);
  expect(document.querySelector('[aria-label="Review proposed training plan"]')).toBeNull();
  expect(publishPlan).not.toHaveBeenCalled();
  expect(rejectProposals).toHaveBeenCalledWith('analysis', [0, 1]);
  expect(proposals).toHaveLength(2);
});

it('keeps proposals available and shows an error when rejection is not confirmed', async () => {
  rejectProposals.mockRejectedValueOnce(new Error('Could not save rejection.'));
  button(rejectLabel).click(); await nextTick(); await nextTick();
  expect(document.querySelectorAll('details')).toHaveLength(2);
  expect(document.body.textContent).toContain('Could not save rejection.');
  expect(button(rejectLabel).disabled).toBe(false);
});

it('stores rejections in an unsaved analysis draft for recovery and later saving', async () => {
  pendingAnalysis.value = { id: 'analysis', date: '2026-11-08', analysis: '<p>Plan</p>', proposedWorkouts: proposals };
  loaded.value = false; await nextTick();
  button(rejectLabel).click(); await nextTick(); await nextTick();
  expect(rememberAnalysis).toHaveBeenCalledWith(expect.objectContaining({ rejectedProposalIds: [0, 1] }));
  expect(rejectProposals).not.toHaveBeenCalled();
  expect(document.querySelectorAll('details')).toHaveLength(0);
});

it('prevents removing proposals while the plan is being saved', async () => {
  busy.value = true; await nextTick();
  const remove = button('Remove proposed workout: 2026-11-09 · Easy run');
  expect(remove.disabled).toBe(true);
  expect(button(rejectLabel).disabled).toBe(true);
  remove.click(); button(rejectLabel).click(); await nextTick();
  expect(document.querySelectorAll('details')).toHaveLength(2);
});

it('approves one collapsed workout immediately, then approves only the remaining proposal', async () => {
  button('Approve proposed workout: 2026-11-09 · Easy run').click(); await nextTick(); await nextTick();
  expect(publishPlan).toHaveBeenLastCalledWith('analysis', expect.any(String), [expect.objectContaining(proposals[0]!)], [], { proposalIds: [0], complete: false });
  expect(document.querySelectorAll('details')).toHaveLength(1);
  expect(document.querySelector('summary')!.textContent).toContain('Recovery');
  expect(button(approveLabel).disabled).toBe(false);
  button(approveLabel).click(); await nextTick(); await nextTick();
  expect(publishPlan).toHaveBeenLastCalledWith('analysis', expect.any(String), [expect.objectContaining(proposals[1]!)], [], { proposalIds: [1], complete: true });
  expect(document.querySelectorAll('details')).toHaveLength(0);
  expect(document.querySelector('[aria-label="Review proposed training plan"]')).toBeNull();
});

it('restores partial approvals from saved plan metadata and retains the remaining original proposal ID', async () => {
  plans.value = [{ id: 'analysis', title: 'Plan', createdAt: '2026-11-07', approvedProposalIds: [0], completed: false }];
  await nextTick();
  expect(document.querySelectorAll('details')).toHaveLength(1);
  button('Approve proposed workout: 2026-11-10 · Recovery').click(); await nextTick();
  expect(publishPlan).toHaveBeenCalledWith('analysis', expect.any(String), [expect.objectContaining(proposals[1]!)], [], { proposalIds: [1], complete: true });
});

it('keeps a proposal available with an error after approval fails', async () => {
  publishPlan.mockRejectedValueOnce(new Error('Connection lost'));
  button('Approve proposed workout: 2026-11-09 · Easy run').click(); await nextTick(); await nextTick();
  expect(document.querySelectorAll('details')).toHaveLength(2);
  expect(document.querySelector('[role="alert"]')!.textContent).toContain('Connection lost');
  expect(button('Approve proposed workout: 2026-11-09 · Easy run').disabled).toBe(false);
});

it('uses the edit icon and native summary to toggle the same details with an accessible expanded state', async () => {
  const edit = button('Edit proposed workout: 2026-11-09 · Easy run');
  const details = document.querySelector('details')!;
  expect(edit.getAttribute('aria-controls')).toBe(details.id);
  expect(edit.getAttribute('aria-expanded')).toBe('false');
  edit.click(); await nextTick();
  expect(details.open).toBe(true);
  expect(edit.getAttribute('aria-expanded')).toBe('true');
  // Native summary activation changes open before emitting the toggle event.
  details.open = false; details.dispatchEvent(new Event('toggle')); await nextTick();
  expect(edit.getAttribute('aria-expanded')).toBe('false');
  edit.click(); await nextTick();
  expect(details.open).toBe(true);
});
