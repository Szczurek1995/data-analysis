import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { consumeAnalysisQuota } from "../../server/utils/analysis-quota";
import { createAnalysisAttempt } from '../../server/utils/analysis-attempts';
const { initializeTestEnvironment, assertFails, assertSucceeds } = createRequire(import.meta.url)("@firebase/rules-unit-testing") as typeof import("@firebase/rules-unit-testing");

let env: RulesTestEnvironment;
const projectId = "demo-data-analysis";
const app = initializeApp({ projectId }, "firebase-tests");

beforeAll(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error("Run with npm run test:emulators");
  const address = new URL("http://" + process.env.FIRESTORE_EMULATOR_HOST);
  env = await initializeTestEnvironment({ projectId, firestore: { host: address.hostname, port: Number(address.port), rules: readFileSync("firestore.rules", "utf8") } });
});
beforeEach(async () => { await env.clearFirestore(); });
afterAll(async () => { await env?.cleanup(); await deleteApp(app); });

describe("Firestore ownership", () => {
  it('allows only owners to read server-created logs and forbids all client mutations', async () => {
    const path = 'users/strava:42/analysisAttempts/server-log';
    await getFirestore(app).doc(path).set({ id: 'server-log', status: 'failed' });
    const owner = env.authenticatedContext('strava:42').firestore();
    await assertSucceeds(owner.doc(path).get());
    await assertFails(owner.doc(path).set({ id: 'server-log' }));
    await assertFails(owner.doc(path).update({ status: 'generated' }));
    await assertFails(owner.doc(path).delete());
    for (const other of [env.unauthenticatedContext().firestore(), env.authenticatedContext('strava:99').firestore()]) {
      await assertFails(other.doc(path).get()); await assertFails(other.doc(path).delete());
    }
    await assertSucceeds(owner.doc('users/strava:42/analyses/result').set({ id: 'result', analysis: 'Result', date: '2026-11-08' }));
    await assertSucceeds(owner.doc('users/strava:42/analyses/result').delete());
    expect((await owner.doc(path).get()).exists).toBe(true);
  });
  it('allows incremental plan approvals while preserving earlier approvals and completed legacy plans', async () => {
    const db = env.authenticatedContext('strava:42').firestore();
    const path = 'users/strava:42/trainingPlans/partial';
    const plan = { id: 'partial', title: 'Plan', createdAt: '2026-11-07', approvedProposalIds: [0], completed: false };
    await assertSucceeds(db.doc(path).set(plan));
    await assertFails(env.authenticatedContext('strava:99').firestore().doc(path).update({ approvedProposalIds: [0, 1] }));
    await assertFails(db.doc(path).update({ approvedProposalIds: [1] }));
    await assertFails(db.doc(path).update({ approvedProposalIds: [0, 0] }));
    await assertFails(db.doc(path).update({ approvedProposalIds: [0, 1], title: 'Rewritten' }));
    await assertSucceeds(db.doc(path).update({ approvedProposalIds: [0, 1] }));
    await assertSucceeds(db.doc(path).update({ approvedProposalIds: [0, 1, 2], completed: true }));
    await assertFails(db.doc(path).update({ approvedProposalIds: [0, 1, 2, 3], completed: false }));
    const legacy = db.doc('users/strava:42/trainingPlans/legacy');
    await assertSucceeds(legacy.set({ id: 'legacy', title: 'Legacy', createdAt: plan.createdAt }));
    await assertFails(legacy.update({ approvedProposalIds: [0], completed: false }));
  });
  it('accepts atomic unlinked copies and custom date preferences only for the owner', async () => {
    const owner = env.authenticatedContext('strava:42').firestore();
    const batch = owner.batch();
    for (const [index, sport] of ['Run', 'Ride', 'Swim', 'Soccer'].entries()) {
      const id = `copy-${index}`;
      batch.set(owner.doc(`users/strava:42/plannedWorkouts/${id}`), { id, sport, date: '2026-11-01', kind: 'Session', description: '', distance: null, seconds: 1800, activityId: null, planId: null, skipped: false, notes: '', effort: null });
    }
    await assertSucceeds(batch.commit());
    await assertSucceeds(owner.doc('users/strava:42/settings/interface').set({ activityFilters: { type: 'Run', period: 'custom', range: { start: '2026-10-01', end: '2026-10-25' } } }));
    const other = env.authenticatedContext('strava:99').firestore();
    await assertFails(other.doc('users/strava:42/plannedWorkouts/copy-0').get());
    expect((await owner.collection('users/strava:42/plannedWorkouts').get()).size).toBe(4);
  });
  it('links every sport only to a compatible workout and validates scoped goals', async () => {
    const db = env.authenticatedContext('strava:42').firestore();
    const root = 'users/strava:42/';
    for (const [index, sport] of ['Run', 'Ride', 'Swim', 'Soccer', 'FutureSport'].entries()) {
      const id = index + 1;
      await db.doc(root + 'activities/' + id).set({ id, type: sport, sport_type: sport === 'Ride' ? 'GravelRide' : sport, distance: 0, start_date: '2026-10-24' });
      const assign = (targetSport: string) => {
        const batch = db.batch();
        batch.set(db.doc(root + 'plannedWorkouts/w' + id), { ...planned('w' + id, id), sport: targetSport });
        batch.set(db.doc(root + 'activityLinks/' + id), { activityId: id, workoutId: 'w' + id });
        return batch.commit();
      };
      await assertFails(assign(sport === 'Run' ? 'Swim' : 'Run'));
      await assertSucceeds(assign(sport));
      await assertFails(db.doc(root + 'plannedWorkouts/w' + id).update({ sport: 'Yoga' }));
    }
    for (const sport of ['all', 'Swim', 'Soccer']) await assertSucceeds(db.doc(root + 'runningGoals/' + sport).set({ id: sport, sport, period: 'week', metric: 'count', target: 3 }));
    for (const sport of ['all', 'Soccer']) await assertFails(db.doc(root + 'runningGoals/bad').set({ id: 'bad', sport, period: 'week', metric: 'distance', target: 5000 }));
  });
  const planned = (id = 'w1', activityId: number | null = null) => ({ id, date: '2026-10-24', kind: 'Easy run', description: '', distance: null, seconds: null, activityId, planId: null, skipped: false, notes: '', effort: null });
  it('isolates running goals, plans, workouts and links between accounts', async () => {
    const owner = env.authenticatedContext('strava:42').firestore();
    const entries = [
      ['runningGoals/week-count', { id: 'week-count', period: 'week', metric: 'count', target: 3 }],
      ['trainingPlans/plan', { id: 'plan', title: 'Plan', createdAt: '2026-10-24T12:00:00Z' }],
      ['plannedWorkouts/w1', planned()],
    ] as const;
    for (const [suffix, value] of entries) {
      const path = 'users/strava:42/' + suffix;
      await assertSucceeds(owner.doc(path).set(value));
      await assertSucceeds(owner.doc(path).get());
      for (const db of [env.unauthenticatedContext().firestore(), env.authenticatedContext('strava:99').firestore()]) {
        await assertFails(db.doc(path).get()); await assertFails(db.doc(path).set(value)); await assertFails(db.doc(path).delete());
      }
    }
    await assertFails(owner.doc('users/strava:42/runningGoals/bad').set({ id: 'bad', period: 'week', metric: 'count', target: 1.5 }));
    await assertFails(owner.doc('users/strava:42/plannedWorkouts/bad').set({ ...planned('bad'), effort: 11 }));
  });
  it('requires reciprocal links and atomically unlinks when a workout is deleted', async () => {
    const db = env.authenticatedContext('strava:42').firestore();
    const root = 'users/strava:42/';
    await db.doc(root + 'activities/1').set({ id: 1, type: 'Run', distance: 5000, start_date: '2026-10-24' });
    await assertFails(db.doc(root + 'plannedWorkouts/w1').set(planned('w1', 1)));
    const batch = db.batch();
    batch.set(db.doc(root + 'plannedWorkouts/w1'), planned('w1', 1));
    batch.set(db.doc(root + 'activityLinks/1'), { activityId: 1, workoutId: 'w1' });
    await assertSucceeds(batch.commit());
    await assertFails(db.doc(root + 'plannedWorkouts/w1').delete());
    await assertFails(db.doc(root + 'plannedWorkouts/w1').set(planned()));
    await assertFails(db.doc(root + 'activityLinks/1').delete());
    const reused = db.batch();
    reused.set(db.doc(root + 'plannedWorkouts/w2'), planned('w2', 1));
    reused.set(db.doc(root + 'activityLinks/1'), { activityId: 1, workoutId: 'w2' });
    await assertFails(reused.commit());
    const unlink = db.batch();
    unlink.delete(db.doc(root + 'plannedWorkouts/w1'));
    unlink.delete(db.doc(root + 'activityLinks/1'));
    await assertSucceeds(unlink.commit());
  });
  it('admits at most one concurrent assignment to the same Strava run', async () => {
    const db = env.authenticatedContext('strava:42').firestore();
    const root = 'users/strava:42/';
    await db.doc(root + 'activities/1').set({ id: 1, type: 'Run', distance: 5000, start_date: '2026-10-24' });
    const assign = (id: string) => db.runTransaction(async tx => {
      const link = db.doc(root + 'activityLinks/1');
      if ((await tx.get(link)).exists) throw new Error('Already linked');
      tx.set(db.doc(root + 'plannedWorkouts/' + id), planned(id, 1));
      tx.set(link, { activityId: 1, workoutId: id });
    });
    const results = await Promise.allSettled([assign('w1'), assign('w2')]);
    expect(results.filter(row => row.status === 'fulfilled')).toHaveLength(1);
    expect((await db.collection(root + 'plannedWorkouts').get()).size).toBe(1);
  });
  const path = "users/strava:42/analyses/test";
  const entry = { id: "test", date: "2026-10-11", analysis: "<p>Plan po polsku</p>" };
  it("owner can create, read, update and delete", async () => {
    const db = env.authenticatedContext("strava:42").firestore();
    await assertSucceeds(db.doc(path).set(entry));
    expect((await assertSucceeds(db.doc(path).get())).data()?.analysis).toContain("po polsku");
    await assertSucceeds(db.doc(path).set({ ...entry, analysis: "<p>Nowy plan</p>" }));
    await assertSucceeds(db.doc(path).delete());
  });
  it("anonymous and another user cannot access data", async () => {
    await env.withSecurityRulesDisabled(async (context) => { await context.firestore().doc(path).set(entry); });
    for (const db of [env.unauthenticatedContext().firestore(), env.authenticatedContext("strava:99").firestore()]) {
      await assertFails(db.doc(path).get());
      await assertFails(db.doc(path).set(entry));
      await assertFails(db.doc(path).delete());
    }
  });
  it("owner can store activities and allowed settings, but not arbitrary documents or quotas", async () => {
    const db = env.authenticatedContext("strava:42").firestore();
    await assertSucceeds(db.doc("users/strava:42/activities/1").set({ id: 1, distance: 1000, start_date: "2026-10-11" }));
    await assertFails(db.doc("users/strava:42/activities/2").set({ id: 1, distance: 1000, start_date: "2026-10-11" }));
    for (const id of ["sync", "training", "migration", "interface"]) await assertSucceeds(db.doc("users/strava:42/settings/" + id).set({ test: true }));
    await assertFails(db.doc("users/strava:42/settings/secret").set({}));
    await assertFails(db.doc("analysisLimits/strava:42").set({ count: 0 }));
    await assertFails(db.doc("analysisLimits/strava:42").get());
  });
  it('isolates interface preferences between accounts and rejects anonymous access', async () => {
    const path = 'users/strava:42/settings/interface';
    const owner = env.authenticatedContext('strava:42').firestore();
    await assertSucceeds(owner.doc(path).set({ version: 1, tabs: { defaultView: 'charts' } }));
    expect((await assertSucceeds(owner.doc(path).get())).data()?.tabs.defaultView).toBe('charts');
    for (const db of [env.unauthenticatedContext().firestore(), env.authenticatedContext('strava:99').firestore()]) {
      await assertFails(db.doc(path).get());
      await assertFails(db.doc(path).set({ version: 1 }));
      await assertFails(db.doc(path).delete());
    }
  });
});

describe("Server quotas and Firebase identity", () => {
  it('persists server attempt stages, failures and retry roots with atomic duplicate protection', async () => {
    const db = getFirestore(app);
    const input = { requestedAi: { provider: 'gemini', model: 'gemini-2.5-flash' } as const, options: { days: 3, daysAISuggestion: false, distance: '', customDistance: '', date: null, description: '', selectedDays: [], longRunDay: null, trainingGoal: 'endurance' as const, activitySelection: { mode: 'latest' as const, limit: 1 } } };
    const first = await createAnalysisAttempt(db, 'strava:42', { id: 'first' }, input);
    await first.stage('generation'); await first.finish(undefined, { data: { code: 'ai_timeout' } });
    const original = (await db.doc('users/strava:42/analysisAttempts/first').get()).data();
    expect(original).toMatchObject({ status: 'failed', error: { code: 'ai_timeout' }, stages: [{ name: 'generation', durationMs: expect.any(Number) }] });
    const retries = await Promise.allSettled(Array.from({ length: 3 }, () => createAnalysisAttempt(db, 'strava:42', { id: 'retry', sourceAttemptId: 'first' }, input)));
    expect(retries.filter(value => value.status === 'fulfilled')).toHaveLength(1);
    expect(retries.filter(value => value.status === 'rejected').every(value => value.reason.statusCode === 409)).toBe(true);
    const second = retries.find(value => value.status === 'fulfilled')!;
    if (second.status !== 'fulfilled') throw new Error('Missing admitted retry');
    await second.value.stage('validation', { provider: 'openai', model: 'actual-model' }); await second.value.finish({ provider: 'openai', model: 'actual-model' });
    expect((await db.doc('users/strava:42/analysisAttempts/retry').get()).data()).toMatchObject({ rootAttemptId: 'first', sourceAttemptId: 'first', status: 'generated', actualAi: { provider: 'openai' } });
    expect((await db.doc('users/strava:42/analysisAttempts/first').get()).data()).toEqual(original);
    await expect(createAnalysisAttempt(db, 'strava:99', { id: 'foreign', sourceAttemptId: 'first' }, input)).rejects.toMatchObject({ statusCode: 404 });
  });
  it("atomically admits only five concurrent requests, persists the limit and resets after ten minutes", async () => {
    const db = getFirestore(app);
    const now = Date.now();
    const results = await Promise.allSettled(Array.from({ length: 7 }, () => consumeAnalysisQuota(db, "strava:42", now)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(5);
    await expect(consumeAnalysisQuota(db, "strava:42", now + 1)).rejects.toMatchObject({ statusCode: 429, data: { retryAfterSeconds: 600 } });
    await expect(consumeAnalysisQuota(db, "strava:99", now)).resolves.toBeUndefined();
    await expect(consumeAnalysisQuota(db, "strava:42", now + 600_001)).resolves.toBeUndefined();
  });
  it("custom token signs into the same UID in the Auth emulator", async () => {
    const token = await getAuth(app).createCustomToken("strava:42");
    const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, returnSecureToken: true }),
    });
    expect(response.ok).toBe(true);
    const result = await response.json();
    expect((await getAuth(app).verifyIdToken(result.idToken)).uid).toBe("strava:42");
  });
});
