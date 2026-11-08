import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref, type Ref } from "vue";
import type { ActivityModel, AnalysisEntry } from "#shared/types/domain";
import type { InterfacePreferences, PreferencePatch } from '../../../app/utils/preferences/interface-preferences';

const memory = vi.hoisted(() => ({
  documents: new Map<string, unknown>(),
  failCommit: false,
  failCommitAt: 0,
  commitCount: 0,
  failAnalysis: false,
  unsubscribed: 0,
  holdSnapshots: false,
  deliveries: [] as Array<() => void>,
  signIn: vi.fn(),
  signOut: vi.fn(),
  migration: vi.fn(),
  setActivities: vi.fn(),
  setNewData: vi.fn(),
}));
vi.mock("../../../app/stores/app", () => ({ useAppStore: () => memory }));
vi.mock("firebase/app", () => ({ getApps: () => [], initializeApp: () => ({}) }));
vi.mock("firebase/auth", () => ({
  getAuth: () => ({}), connectAuthEmulator: vi.fn(), signInWithCustomToken: memory.signIn, signOut: memory.signOut,
  inMemoryPersistence: {}, setPersistence: vi.fn(),
}));
vi.mock("firebase/firestore", () => {
  const snapshot = (path: string) => ({
    data: () => memory.documents.get(path),
    exists: () => memory.documents.has(path),
    metadata: { fromCache: false, hasPendingWrites: false },
  });
  return {
    getFirestore: () => ({}), connectFirestoreEmulator: vi.fn(),
    collection: (_db: unknown, ...parts: string[]) => parts.join("/"),
    doc: (_db: unknown, ...parts: string[]) => parts.join("/"),
    limit: vi.fn(), orderBy: vi.fn(), query: (path: string) => path,
    getDocFromServer: async (path: string) => memory.migration(path, snapshot(path)),
    onSnapshot: (path: string, options: unknown, callback?: (value: unknown) => void) => {
      const receive = typeof options === "function" ? options as (value: unknown) => void : callback!;
      const deliver = () => receive(path.includes("/settings/") ? snapshot(path) : {
        docs: [...memory.documents.entries()].filter(([key]) => key.startsWith(path + "/")).map(([key, value]) => ({ id: key.split("/").at(-1), data: () => value })),
        metadata: { fromCache: false, hasPendingWrites: false },
      });
      memory.deliveries.push(deliver);
      if (!memory.holdSnapshots) deliver();
      return () => { memory.unsubscribed++; };
    },
    setDoc: async (path: string, value: unknown) => {
      if (memory.failAnalysis && path.includes("/analyses/")) throw new Error("Write rejected");
      memory.documents.set(path, value);
    },
    writeBatch: () => {
      const operations: (() => void)[] = [];
      return {
        set: (path: string, value: unknown) => operations.push(() => memory.documents.set(path, value)),
        delete: (path: string) => operations.push(() => memory.documents.delete(path)),
        commit: async () => {
          memory.commitCount++;
          if (memory.failCommit || memory.commitCount === memory.failCommitAt) throw new Error("Write rejected");
          operations.forEach((operation) => operation());
        },
      };
    },
    runTransaction: async (_db: unknown, operation: (transaction: unknown) => Promise<void>) => {
      await operation({ get: async (path: string) => snapshot(path), set: (path: string, value: unknown) => memory.documents.set(path, value) });
    },
  };
});

interface DataService {
  ready: Ref<boolean>;
  uid: Ref<string | null>;
  error: Ref<string>;
  pendingAnalysis: Ref<AnalysisEntry | null>;
  rememberAnalysis(entry: AnalysisEntry): void;
  analyses: Ref<AnalysisEntry[]>;
  migrationAvailable: Ref<boolean>;
  initialize(): Promise<void>;
  disconnect(): Promise<void>;
  saveActivities(items: ActivityModel[], options?: { advanceSync?: boolean }): Promise<void>;
  saveAnalysis(entry: AnalysisEntry): Promise<void>;
  deleteAnalyses(ids: string[]): Promise<void>;
  importLegacy(): Promise<void>;
  interfacePreferences: Ref<InterfacePreferences | null>;
  interfaceLoaded: Ref<boolean>;
  saveInterfacePreferences(patch: PreferencePatch): Promise<InterfacePreferences>;
}
const storage = new Map<string, string>();
beforeEach(() => {
  memory.documents.clear();
  memory.failCommit = false;
  memory.failCommitAt = 0;
  memory.commitCount = 0;
  memory.failAnalysis = false;
  memory.unsubscribed = 0;
  vi.clearAllMocks();
  memory.holdSnapshots = false;
  memory.deliveries = [];
  memory.signIn.mockReset().mockResolvedValue(undefined);
  memory.signOut.mockReset().mockResolvedValue(undefined);
  memory.migration.mockReset().mockImplementation((_path, snapshot) => snapshot);
  storage.clear();
  vi.stubGlobal("ref", ref);
  vi.stubGlobal("defineNuxtPlugin", (factory: unknown) => factory);
  vi.stubGlobal("useRuntimeConfig", () => ({ public: { firebase: { projectId: "demo-data-analysis", apiKey: "fake", appId: "fake" } } }));
  vi.stubGlobal("$fetch", async () => ({ uid: "strava:42", token: "token" }));
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null });
});

describe('analysis save confirmation', () => {
  it('keeps a successfully saved result when log confirmation fails and never regenerates it', async () => {
    const { createFirestoreData } = await import('../../../app/services/firebase/firestore-data');
    const data = createFirestoreData().provide.firestoreData;
    await data.initialize();
    const fetch = vi.fn().mockRejectedValue(new Error('Log unavailable'));
    vi.stubGlobal('$fetch', fetch);
    const entry = { id: 'attempt-one', attemptId: 'attempt-one', date: '2026-11-08', analysis: 'Generated result' };
    await expect(data.saveAnalysis(entry)).resolves.toBeUndefined();
    expect(memory.documents.get('users/strava:42/analyses/attempt-one')).toEqual(entry);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/api/analysis-attempts/attempt-one/confirm-save', expect.objectContaining({ method: 'POST', retry: 0 }));
    await data.disconnect();
  });
  it('does not confirm a rejected result write', async () => {
    const { createFirestoreData } = await import('../../../app/services/firebase/firestore-data');
    const data = createFirestoreData().provide.firestoreData;
    await data.initialize();
    const fetch = vi.fn(); vi.stubGlobal('$fetch', fetch); memory.failAnalysis = true;
    await expect(data.saveAnalysis({ id: 'one', attemptId: 'one', date: '2026-11-08', analysis: 'Result' })).rejects.toThrow('Write rejected');
    expect(fetch).not.toHaveBeenCalled();
    await data.disconnect();
  });
});

async function createService() {
  const factory = (await import("../../../app/plugins/firestore.client")).default as unknown as () => { provide: { firestoreData: DataService } };
  return factory().provide.firestoreData;
}

async function service() {
  const factory = (await import("../../../app/plugins/firestore.client")).default as unknown as () => { provide: { firestoreData: DataService } };
  const data = factory().provide.firestoreData;
  await data.initialize();
  expect(data.ready.value).toBe(true);
  return data;
}
const activity = (id: number, date: string) => ({ id, start_date: date, distance: 1000, moving_time: 300, elapsed_time: 300 }) as ActivityModel;

describe("Firestore data flow", () => {
  it('preserves Custom blocks across filter writes from another session and reconnects', async () => {
    const path = 'users/strava:42/settings/interface';
    const data = await service();
    const block = { id: 'run-table', kind: 'table', title: 'Runs', width: 2, columns: ['pace'], columnsVersion: 2, pageSize: '50' };
    await data.saveInterfacePreferences({ 'custom.blocks': [block] });
    const otherSession = await service();
    await otherSession.saveInterfacePreferences({ 'activityFilters.type': 'Ride', 'activityFilters.period': 52 });
    const document = memory.documents.get(path) as InterfacePreferences;
    expect(document.custom.blocks[0]).toMatchObject(block);
    expect(document.activityFilters).toEqual({ type: 'Ride', period: 52 });
    await data.disconnect(); await otherSession.disconnect();
    await data.initialize();
    expect(data.interfacePreferences.value?.custom.blocks[0]).toMatchObject(block);
    expect(data.interfacePreferences.value?.activityFilters.type).toBe('Ride');
    await data.disconnect();
  });
  it('loads account personalization and transactionally merges changes from different sessions', async () => {
    const path = 'users/strava:42/settings/interface';
    memory.documents.set(path, { tabs: { defaultView: 'calendar' }, table: { type: 'Run' } });
    const data = await service();
    expect(data.interfaceLoaded.value).toBe(true);
    expect(data.interfacePreferences.value?.tabs.defaultView).toBe('calendar');
    // Another session saves a preset after our initial snapshot.
    memory.documents.set(path, { ...(memory.documents.get(path) as object), presets: { remote: { name: 'Remote', view: 'table', table: { type: 'Ride' } } } });
    const saved = await data.saveInterfacePreferences({ 'activityFilters.period': 52 });
    expect(saved.presets.remote?.name).toBe('Remote');
    expect(saved.activityFilters.type).toBe('Run');
    await data.disconnect();
    expect(data.interfaceLoaded.value).toBe(false);
    expect(data.interfacePreferences.value).toBeNull();
    await data.initialize();
    expect(data.interfacePreferences.value?.activityFilters.period).toBe(52);
    await data.disconnect();
  });
  it('does not restore previous-account preferences from delayed callbacks', async () => {
    const data = await service();
    const late = [...memory.deliveries];
    await data.disconnect();
    vi.stubGlobal('$fetch', async () => ({ uid: 'strava:99', token: 'other' }));
    await data.initialize();
    memory.documents.set('users/strava:42/settings/interface', { tabs: { defaultView: 'charts' } });
    late.forEach(deliver => deliver());
    expect(data.interfacePreferences.value?.tabs.defaultView).toBe('table');
    expect(data.uid.value).toBe('strava:99');
    await data.disconnect();
  });
  it("does not advance the cursor after a later batch fails and retries without duplicates", async () => {
    const data = await service();
    const items = Array.from({ length: 401 }, (_, index) => activity(index + 1, "2026-10-11"));
    memory.failCommitAt = 2;
    await expect(data.saveActivities(items)).rejects.toThrow("Write rejected");
    expect(memory.documents.has("users/strava:42/settings/sync")).toBe(false);
    expect(memory.documents.size).toBe(400);
    memory.failCommitAt = 0;
    await data.saveActivities(items);
    expect(memory.documents.size).toBe(402);
    expect(memory.documents.get("users/strava:42/settings/sync")).toEqual({ lastSync: "2026-10-11" });
    await data.disconnect();
  });
  it("refreshes history without creating or advancing the synchronization cursor", async () => {
    const data = await service();
    await data.saveActivities([activity(1, "2026-10-10")], { advanceSync: false });
    expect(memory.documents.has("users/strava:42/settings/sync")).toBe(false);
    await data.saveActivities([activity(1, "2026-10-10")]);
    await data.saveActivities([activity(2, "2026-10-11")], { advanceSync: false });
    expect(memory.documents.get("users/strava:42/settings/sync")).toEqual({ lastSync: "2026-10-10" });
    expect(memory.documents.has("users/strava:42/activities/1")).toBe(true);
    await data.disconnect();
  });
  it("merges by activity ID, retains history and never moves the cursor backwards", async () => {
    const data = await service();
    await data.saveActivities([activity(1, "2026-10-10")]);
    await data.saveActivities([activity(2, "2026-10-11"), { ...activity(1, "2026-10-10"), distance: 2000 }]);
    await data.saveActivities([activity(3, "2026-10-09")]);
    expect(memory.documents.get("users/strava:42/activities/1")).toMatchObject({ distance: 2000 });
    expect(memory.documents.has("users/strava:42/activities/2")).toBe(true);
    expect(memory.documents.get("users/strava:42/settings/sync")).toEqual({ lastSync: "2026-10-11" });
    await data.disconnect();
  });
  it("does not advance synchronization after a failed activity write", async () => {
    const data = await service();
    memory.failCommit = true;
    await expect(data.saveActivities([activity(1, "2026-10-11")])).rejects.toThrow("Write rejected");
    expect(memory.documents.has("users/strava:42/settings/sync")).toBe(false);
    await data.disconnect();
  });
  it("imports idempotently and marks completion only after all writes succeed", async () => {
    storage.set("strava_activities", JSON.stringify([activity(1, "2026-10-11")]));
    storage.set("strava_analysis_history", JSON.stringify([{ date: "2026-10-11", analysis: "Polski plan" }]));
    const data = await service();
    memory.failAnalysis = true;
    await expect(data.importLegacy()).rejects.toThrow();
    expect(memory.documents.has("users/strava:42/settings/migration")).toBe(false);
    memory.failAnalysis = false;
    await data.importLegacy();
    const count = memory.documents.size;
    await data.importLegacy();
    expect(memory.documents.size).toBe(count);
    expect(memory.documents.get("users/strava:42/settings/migration")).toMatchObject({ completed: true });
    expect(storage.get("strava_analysis_history")).toContain("Polski plan");
    await data.disconnect();
  });
  it("loads saved Polish analyses after reconnecting and supports deletion", async () => {
    const data = await service();
    await data.saveAnalysis({ id: "plan", date: "2026-10-11", analysis: "<p>Polski plan treningowy</p>" });
    await data.disconnect();
    expect(data.analyses.value).toEqual([]);
    expect(memory.unsubscribed).toBe(8);
    await data.initialize();
    expect(data.analyses.value[0]?.analysis).toContain("Polski plan");
    await data.deleteAnalyses(["plan"]);
    expect(memory.documents.has("users/strava:42/analyses/plan")).toBe(false);
    await data.disconnect();
  });
});

describe("Firebase initialization lifecycle", () => {
  it("times out missing snapshots, detaches listeners and allows a fresh connection", async () => {
    const data = await createService();
    vi.useFakeTimers();
    try {
      memory.holdSnapshots = true;
      const connecting = data.initialize();
      await vi.waitFor(() => expect(memory.deliveries).toHaveLength(8));
      const late = [...memory.deliveries];
      await vi.advanceTimersByTimeAsync(20_000);
      await connecting;
      expect(data.ready.value).toBe(false);
      expect(data.uid.value).toBeNull();
      expect(data.error.value).toContain("timed out");
      expect(memory.unsubscribed).toBe(8);
      memory.holdSnapshots = false;
      vi.stubGlobal("$fetch", async () => ({ uid: "strava:99", token: "new" }));
      await data.initialize();
      expect(data.ready.value).toBe(true);
      memory.documents.set("users/strava:42/analyses/old", { id: "old", date: "2026-10-11", analysis: "Old account" });
      late.forEach((deliver) => deliver());
      expect(data.uid.value).toBe("strava:99");
      expect(data.analyses.value).toEqual([]);
      await data.disconnect();
    } finally { vi.useRealTimers(); }
  });
  it("bounds the whole initialization including a stalled token request", async () => {
    const data = await createService();
    const oldToken = Promise.withResolvers<{ uid: string; token: string }>();
    const fetch = vi.fn().mockReturnValueOnce(oldToken.promise).mockResolvedValue({ uid: "strava:99", token: "new" });
    vi.stubGlobal("$fetch", fetch);
    vi.useFakeTimers();
    try {
      const connecting = data.initialize();
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
      await vi.advanceTimersByTimeAsync(20_000);
      await connecting;
      expect(data.error.value).toContain("timed out");
      await data.initialize();
      oldToken.resolve({ uid: "strava:42", token: "stale" });
      await vi.advanceTimersByTimeAsync(0);
      expect(data.uid.value).toBe("strava:99");
      expect(memory.signIn).toHaveBeenCalledTimes(1);
      await data.disconnect();
    } finally { vi.useRealTimers(); }
  });
  it("ignores a delayed migration lookup after logout", async () => {
    const data = await createService();
    const migration = Promise.withResolvers<unknown>();
    memory.migration.mockReturnValueOnce(migration.promise);
    const connecting = data.initialize();
    await vi.waitFor(() => expect(memory.migration).toHaveBeenCalled());
    await data.disconnect();
    migration.resolve({ data: () => ({ completed: false }) });
    await connecting;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(data.uid.value).toBeNull();
    expect(data.ready.value).toBe(false);
    expect(memory.deliveries).toHaveLength(0);
  });
  it("serializes a delayed sign-in and logout before a new account connects", async () => {
    const data = await createService();
    const signIn = Promise.withResolvers<undefined>();
    memory.signIn.mockReturnValueOnce(signIn.promise);
    const connecting = data.initialize();
    await vi.waitFor(() => expect(memory.signIn).toHaveBeenCalledTimes(1));
    const disconnecting = data.disconnect();
    vi.stubGlobal("$fetch", async () => ({ uid: "strava:99", token: "new" }));
    const reconnecting = data.initialize();
    signIn.resolve(undefined);
    await Promise.all([connecting, disconnecting, reconnecting]);
    expect(data.ready.value).toBe(true);
    expect(data.uid.value).toBe("strava:99");
    expect(memory.signIn).toHaveBeenCalledTimes(2);
    expect(memory.signOut.mock.invocationCallOrder.at(-1)).toBeLessThan(memory.signIn.mock.invocationCallOrder[1]!);
    await data.disconnect();
  });
  it("clears pending drafts on logout and ignores old snapshot callbacks", async () => {
    const data = await service();
    data.rememberAnalysis({ id: "pending", date: "2026-10-11", analysis: "Plan" });
    const late = [...memory.deliveries];
    await data.disconnect();
    memory.documents.set("users/strava:42/analyses/late", { id: "late", date: "2026-10-11", analysis: "Late plan" });
    late.forEach((deliver) => deliver());
    expect(data.analyses.value).toEqual([]);
    expect(data.pendingAnalysis.value).toBeNull();
    expect(data.ready.value).toBe(false);
  });
});
