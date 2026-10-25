import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { Firestore } from 'firebase/firestore';
import type { PlannedWorkout } from '../../../shared/types/training';
import { createTrainingData } from '../../../app/services/training/training-data';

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
  return { service, documents, deliveries, uid, changeAccount: () => { ++generation; uid.value = 'strava:99'; service.start(); } };
}
describe('Training data transactions and lifecycle', () => {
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
