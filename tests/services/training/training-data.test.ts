import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { Firestore } from 'firebase/firestore';
import type { PlannedWorkout } from '../../../shared/types/training';
import { createTrainingData } from '../../../app/services/training/training-data';
import { localDay, shiftDay } from '../../../app/utils/training/metrics';

const workout = (id = 'w1', activityId: number | null = null): PlannedWorkout => ({ id, date: '2026-10-24', kind: 'Easy', description: '', distance: null, seconds: null, activityId, planId: null, notes: '', effort: null, skipped: false });
function setup() {
  const documents = new Map<string, unknown>();
  const deliveries: Array<() => void> = [];
  let generation = 1;
  const uid = ref<string | null>('strava:42');
  const snapshot = (path: string) => ({ exists: () => documents.has(path), data: () => documents.get(path) });
  const sdk = {
    doc: (_db: unknown, ...parts: string[]) => parts.join('/'), collection: (_db: unknown, ...parts: string[]) => parts.join('/'),
    onSnapshot: (path: string, _options: unknown, next: (value: unknown) => void) => {
      const send = () => next({ metadata: { hasPendingWrites: false, fromCache: false }, docs: [...documents].filter(([key]) => key.startsWith(path + '/')).map(([key, value]) => ({ id: key.split('/').at(-1), data: () => value })) });
      deliveries.push(send); send(); return vi.fn();
    },
    setDoc: vi.fn(async (path: string, value: unknown) => { documents.set(path, value); }),
    deleteDoc: vi.fn(async (path: string) => { documents.delete(path); }),
    runTransaction: async (_db: unknown, work: (tx: unknown) => Promise<void>) => {
      const changes: Array<() => void> = [];
      await work({ get: async (path: string) => snapshot(path), set: (path: string, value: unknown) => changes.push(() => { documents.set(path, value); }), delete: (path: string) => changes.push(() => { documents.delete(path); }) });
      changes.forEach(change => change());
    },
  };
  const service = createTrainingData({ uid, db: () => ({}) as Firestore, sdk: () => sdk as unknown as typeof import('firebase/firestore'), generation: () => generation });
  service.start();
  return { service, documents, deliveries, uid, sdk, changeAccount: () => { ++generation; uid.value = 'strava:99'; service.start(); } };
}
describe('Training data transactions and lifecycle', () => {
  it('blocks post-race workouts from an existing analysis but lets the user fix the date before approval', async () => {
    const { service, documents } = setup();
    const proposal = { ...workout(), date: '2026-11-15' };
    documents.set('users/strava:42/analyses/race', { trainingGoal: 'race', targetDate: { year: 2026, month: 11, day: 11 }, proposedWorkouts: [proposal] });
    await expect(service.publishPlan('race', 'Race plan', [proposal], [], { proposalIds: [0], complete: true })).rejects.toThrow('2026-11-11');
    expect([...documents.keys()].filter(key => key.includes('/plannedWorkouts/'))).toHaveLength(0);
    await service.publishPlan('race', 'Race plan', [{ ...proposal, date: '2026-11-10' }], [], { proposalIds: [0], complete: true });
    expect([...documents.values()].filter(row => (row as PlannedWorkout).planId === 'race')).toHaveLength(1);
  });
  it('persists rejection without renumbering proposals or changing analysis and calendar data', async () => {
    const { service, documents } = setup();
    const proposals = [workout('a'), workout('b')];
    const source = { id: 'reject', date: '2026-11-08', analysis: '<p>Original analysis</p>', proposedWorkouts: proposals, ai: { provider: 'openai', model: 'gpt-6-luna' } };
    documents.set('users/strava:42/analyses/reject', source);
    documents.set('users/strava:42/plannedWorkouts/keep', workout('keep'));
    await service.rejectProposals('reject', [0]);
    expect(documents.get('users/strava:42/analyses/reject')).toEqual({ ...source, rejectedProposalIds: [0] });
    await service.rejectProposals('reject', [0, 1]);
    expect(documents.get('users/strava:42/analyses/reject')).toEqual({ ...source, rejectedProposalIds: [0, 1] });
    expect(documents.get('users/strava:42/plannedWorkouts/keep')).toEqual(workout('keep'));
    expect([...documents.keys()].filter(key => key.includes('/trainingPlans/'))).toHaveLength(0);
    await expect(service.publishPlan('reject', 'Plan', [proposals[0]!], [], { proposalIds: [0], complete: true })).rejects.toThrow('rejected');
  });
  it('preserves an individually approved workout when rejecting the remaining proposal', async () => {
    const { service, documents, deliveries } = setup();
    const proposals = [workout('a'), workout('b')];
    documents.set('users/strava:42/analyses/partial-reject', { proposedWorkouts: proposals });
    await service.publishPlan('partial-reject', 'Plan', [proposals[0]!], [], { proposalIds: [0], complete: false });
    deliveries.forEach(send => send());
    await expect(service.rejectProposals('partial-reject', [0, 1])).rejects.toThrow('already been added');
    expect(documents.get('users/strava:42/analyses/partial-reject')).not.toHaveProperty('rejectedProposalIds');
    await service.rejectProposals('partial-reject', [1]);
    expect(documents.get('users/strava:42/analyses/partial-reject')).toMatchObject({ rejectedProposalIds: [1] });
    expect([...documents.values()].filter(row => (row as PlannedWorkout).planId === 'partial-reject')).toHaveLength(1);
  });
  it('rejects invalid selections and missing analyses without writes', async () => {
    const { service, documents, changeAccount } = setup();
    documents.set('users/strava:42/analyses/source', { proposedWorkouts: [workout()] });
    for (const ids of [[], [0, 0], [-1], [0.5], [1], [100]]) await expect(service.rejectProposals('source', ids)).rejects.toThrow();
    await expect(service.rejectProposals('missing', [0])).rejects.toThrow('no longer saved');
    const rejection = service.rejectProposals('source', [0]);
    changeAccount();
    await expect(rejection).rejects.toThrow('account');
    expect(documents.get('users/strava:42/analyses/source')).not.toHaveProperty('rejectedProposalIds');
  });
  it('confirms an existing operation after midnight while still rejecting a new copy into the past', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 9, 25, 23, 59));
      const { service, documents } = setup();
      const proposals = [{ sport: 'Run', date: '2026-10-25', kind: 'Session', description: '', distance: null, seconds: 1800 }];
      await service.copyWorkouts('midnight-copy', proposals);
      vi.setSystemTime(new Date(2026, 9, 26, 0, 1));
      await service.copyWorkouts('midnight-copy', proposals);
      expect(documents.size).toBe(1);
      await expect(service.copyWorkouts('new-past-copy', proposals)).rejects.toThrow('today');
      expect(documents.size).toBe(1);
    } finally { vi.useRealTimers(); }
  });
  it('recognizes a committed copy when its confirmation failed and the user retries', async () => {
    const { service, documents, sdk } = setup();
    const transaction = sdk.runTransaction;
    let loseConfirmation = true;
    sdk.runTransaction = async (...args) => {
      await transaction(...args);
      if (loseConfirmation) { loseConfirmation = false; throw new Error('Confirmation timed out'); }
    };
    const proposals = [{ sport: 'Soccer', date: shiftDay(localDay(new Date()), 7), kind: 'Session', description: '', distance: null, seconds: 1800 }];
    await expect(service.copyWorkouts('retry-copy', proposals)).rejects.toThrow('timed out');
    expect(documents.size).toBe(1);
    await service.copyWorkouts('retry-copy', proposals);
    expect(documents.size).toBe(1);
  });
  it('copies a mixed-sport selection atomically with clean state and recognizes a retry without an analysis', async () => {
    const { service, documents } = setup();
    const proposals = ['Run', 'Ride', 'Swim', 'Soccer'].map(sport => ({ sport, date: shiftDay(localDay(new Date()), 7), kind: 'Session', description: 'Keep plan', distance: null, seconds: 1800 }));
    await service.copyWorkouts('copy-operation', proposals);
    expect(documents.size).toBe(4);
    const saved = [...documents.values()];
    saved.forEach((row, index) => expect(row).toEqual({ ...proposals[index], id: `copy-operation-${index}`, planId: null, activityId: null, skipped: false, notes: '', effort: null }));
    await service.copyWorkouts('copy-operation', proposals);
    expect([...documents.values()]).toEqual(saved);
    await expect(service.copyWorkouts('copy-operation', [{ ...proposals[0]!, kind: 'Changed' }])).rejects.toThrow('already been saved');
    expect([...documents.values()]).toEqual(saved);
  });
  it('rejects invalid or past selections without partial writes and isolates copies across account changes', async () => {
    const { service, documents, changeAccount } = setup();
    const proposal = { sport: 'Ride', date: shiftDay(localDay(new Date()), 7), kind: 'Ride', description: '', distance: null, seconds: 1800 };
    await expect(service.copyWorkouts('empty', [])).rejects.toThrow();
    await expect(service.copyWorkouts('too-many', Array.from({ length: 101 }, () => proposal))).rejects.toThrow();
    await expect(service.copyWorkouts('invalid', [proposal, { ...proposal, date: '2025-02-30' }])).rejects.toThrow();
    await expect(service.copyWorkouts('past', [{ ...proposal, date: '2020-01-01' }])).rejects.toThrow('today');
    expect(documents.size).toBe(0);
    const pending = service.copyWorkouts('account-copy', [proposal]);
    changeAccount();
    await expect(pending).rejects.toThrow('account');
    expect(documents.size).toBe(0);
  });
  it('saves and moves a workout without changing its ID, notes or optional targets', async () => {
    const { service, documents } = setup();
    await service.saveWorkout(workout());
    await service.saveWorkout({ ...workout(), date: '2026-10-25', notes: 'Tired', effort: 7 }, false, workout());
    expect(documents.size).toBe(1);
    expect(documents.get('users/strava:42/plannedWorkouts/w1')).toMatchObject({ date: '2026-10-25', notes: 'Tired', effort: 7 });
  });
  it('links and unlinks atomically, rejects reused activities and leaves failed writes unchanged', async () => {
    const { service, documents } = setup();
    documents.set('users/strava:42/activities/1', { id: 1, type: 'Run' });
    await service.saveWorkout(workout('w1', 1));
    expect(documents.get('users/strava:42/activityLinks/1')).toEqual({ activityId: 1, workoutId: 'w1' });
    await expect(service.saveWorkout(workout('w2', 1))).rejects.toThrow('already linked');
    expect(documents.has('users/strava:42/plannedWorkouts/w2')).toBe(false);
    await service.saveWorkout(workout('w1'), false, workout('w1', 1));
    expect(documents.has('users/strava:42/activityLinks/1')).toBe(false);
    await service.saveWorkout(workout('w2', 1));
    await service.saveWorkout(workout('w2', 1), true);
    expect(documents.has('users/strava:42/activityLinks/1')).toBe(false);
  });
  it('rejects non-running or missing activities and stale edits', async () => {
    const { service, documents } = setup();
    await expect(service.saveWorkout(workout('w1', 1))).rejects.toThrow('existing activity of the same sport');
    documents.set('users/strava:42/activities/1', { type: 'Ride', sport_type: 'Ride' });
    await expect(service.saveWorkout(workout('w1', 1))).rejects.toThrow('existing activity of the same sport');
    documents.set('users/strava:42/plannedWorkouts/w1', { ...workout(), notes: 'Other tab' });
    await expect(service.saveWorkout({ ...workout(), notes: 'Old edit' }, false, workout())).rejects.toThrow('another window');
  });
  it('publishes only approved proposals once and replaces only explicitly selected unlinked workouts', async () => {
    const { service, documents, deliveries } = setup();
    documents.set('users/strava:42/analyses/analysis-1', { id: 'analysis-1', analysis: 'Plan' });
    documents.set('users/strava:42/plannedWorkouts/old', workout('old'));
    documents.set('users/strava:42/plannedWorkouts/keep', workout('keep'));
    deliveries.forEach(send => send());
    const proposal = [{ date: '2026-10-24', kind: 'Easy', description: '', distance: 5000, seconds: null }];
    await service.publishPlan('analysis-1', 'Approved plan', proposal, ['old']);
    expect(documents.has('users/strava:42/plannedWorkouts/old')).toBe(false);
    expect(documents.has('users/strava:42/plannedWorkouts/keep')).toBe(true);
    const count = documents.size;
    await expect(service.publishPlan('analysis-1', 'Again', proposal)).rejects.toThrow('already');
    expect(documents.size).toBe(count);
  });
  it('refuses publishing a proposal after its source analysis was deleted', async () => {
    const { service, documents } = setup();
    await expect(service.publishPlan('deleted-analysis', 'Plan', [{ date: '2026-10-24', kind: 'Easy', description: '', distance: null, seconds: null }])).rejects.toThrow('no longer saved');
    expect(documents.size).toBe(0);
  });
  it('approves individual proposals and the remainder in the same plan without duplicate workouts', async () => {
    const { service, documents, deliveries } = setup();
    const proposals = [workout('a'), { ...workout('b'), date: '2026-10-25' }];
    documents.set('users/strava:42/analyses/partial', { proposedWorkouts: proposals });
    await service.publishPlan('partial', 'Plan', [proposals[0]!], [], { proposalIds: [0], complete: false });
    const firstPlan = documents.get('users/strava:42/trainingPlans/partial');
    expect(firstPlan).toMatchObject({ approvedProposalIds: [0], completed: false });
    deliveries.forEach(send => send());
    expect(service.plans.value[0]).toMatchObject(firstPlan!);
    await expect(service.publishPlan('partial', 'Plan', [proposals[0]!], [], { proposalIds: [0], complete: false })).rejects.toThrow('already');
    expect([...documents.keys()].filter(key => key.includes('/plannedWorkouts/'))).toHaveLength(1);
    await service.publishPlan('partial', 'Plan after midnight', [proposals[1]!], [], { proposalIds: [1], complete: true });
    expect(documents.get('users/strava:42/trainingPlans/partial')).toEqual({ ...firstPlan as object, approvedProposalIds: [0, 1], completed: true });
    expect([...documents.values()].filter(row => (row as PlannedWorkout).planId === 'partial')).toHaveLength(2);
    await expect(service.publishPlan('partial', 'Plan', [proposals[1]!], [], { proposalIds: [1], complete: true })).rejects.toThrow('already');
  });
  it('does not replace a newly accepted workout when approving another proposal on the same day', async () => {
    const { service, documents, deliveries } = setup();
    const proposals = [workout('a'), { ...workout('b'), kind: 'Recovery' }];
    documents.set('users/strava:42/analyses/partial', { proposedWorkouts: proposals });
    await service.publishPlan('partial', 'Plan', [proposals[0]!], [], { proposalIds: [0], complete: false });
    deliveries.forEach(send => send());
    await service.publishPlan('partial', 'Plan', [proposals[1]!], [], { proposalIds: [1], complete: true });
    expect([...documents.values()].filter(row => (row as PlannedWorkout).planId === 'partial')).toHaveLength(2);
  });
  it('rejects invalid proposal selections and prevents partial approval of legacy completed plans', async () => {
    const { service, documents } = setup();
    const proposal = workout();
    documents.set('users/strava:42/analyses/source', { proposedWorkouts: [proposal, proposal] });
    for (const ids of [[-1], [0.5], [2], [0, 0], []]) {
      await expect(service.publishPlan('source', 'Plan', ids.length === 2 ? [proposal, proposal] : [proposal], [], { proposalIds: ids, complete: false })).rejects.toThrow();
    }
    expect(documents.size).toBe(1);
    await service.publishPlan('source', 'Legacy plan', [proposal]);
    await expect(service.publishPlan('source', 'Plan', [proposal], [], { proposalIds: [1], complete: false })).rejects.toThrow('already');
    expect([...documents.values()].filter(row => (row as PlannedWorkout).planId === 'source')).toHaveLength(1);
  });
  it('clears training state and ignores delayed snapshots from previous accounts and retry listeners', async () => {
    const { service, documents, deliveries, changeAccount } = setup();
    documents.set('users/strava:42/plannedWorkouts/w1', workout());
    deliveries.forEach(send => send()); expect(service.workouts.value).toHaveLength(1);
    const late = [...deliveries];
    service.start();
    documents.set('users/strava:42/plannedWorkouts/w1', { ...workout(), notes: 'Late' });
    late.forEach(send => send()); expect(service.workouts.value[0]?.notes).toBe('');
    changeAccount(); late.forEach(send => send());
    expect(service.workouts.value).toEqual([]); expect(service.goals.value).toEqual([]);
    service.stop(); expect(service.loaded.value).toBe(false);
  });
});
