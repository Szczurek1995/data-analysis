import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { consumeAnalysisQuota } from "../../server/utils/analysis-quota";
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
