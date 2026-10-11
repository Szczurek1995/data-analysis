import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref, type Ref } from "vue";
import type { ActivityModel, AnalysisEntry } from "../../app/utils/types/types";

const memory = vi.hoisted(() => ({
  documents: new Map<string, unknown>(),
  failCommit: false,
  failCommitAt: 0,
  commitCount: 0,
  failAnalysis: false,
  unsubscribed: 0,
  setActivities: vi.fn(),
  setNewData: vi.fn(),
}));
vi.mock("../../app/utils/stores/app", () => ({ useAppStore: () => memory }));
vi.mock("firebase/app", () => ({ getApps: () => [], initializeApp: () => ({}) }));
vi.mock("firebase/auth", () => ({
  getAuth: () => ({}), connectAuthEmulator: vi.fn(), signInWithCustomToken: vi.fn(), signOut: vi.fn(),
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
    orderBy: vi.fn(), query: (path: string) => path,
    getDocFromServer: async (path: string) => snapshot(path),
    onSnapshot: (path: string, options: unknown, callback?: (value: unknown) => void) => {
      const receive = typeof options === "function" ? options as (value: unknown) => void : callback!;
      receive(path.includes("/settings/") ? snapshot(path) : {
        docs: [...memory.documents.entries()].filter(([key]) => key.startsWith(path + "/")).map(([, value]) => ({ data: () => value })),
        metadata: { fromCache: false, hasPendingWrites: false },
      });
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
  analyses: Ref<AnalysisEntry[]>;
  migrationAvailable: Ref<boolean>;
  initialize(): Promise<void>;
  disconnect(): Promise<void>;
  saveActivities(items: ActivityModel[], options?: { advanceSync?: boolean }): Promise<void>;
  saveAnalysis(entry: AnalysisEntry): Promise<void>;
  deleteAnalyses(ids: string[]): Promise<void>;
  importLegacy(): Promise<void>;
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
  storage.clear();
  vi.stubGlobal("ref", ref);
  vi.stubGlobal("defineNuxtPlugin", (factory: unknown) => factory);
  vi.stubGlobal("useRuntimeConfig", () => ({ public: { firebase: { projectId: "demo-data-analysis", apiKey: "fake", appId: "fake" } } }));
  vi.stubGlobal("$fetch", async () => ({ uid: "strava:42", token: "token" }));
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null });
});

async function service() {
  const factory = (await import("../../app/plugins/firestore.client")).default as unknown as () => { provide: { firestoreData: DataService } };
  const data = factory().provide.firestoreData;
  await data.initialize();
  expect(data.ready.value).toBe(true);
  return data;
}
const activity = (id: number, date: string) => ({ id, start_date: date, distance: 1000, moving_time: 300, elapsed_time: 300 }) as ActivityModel;

describe("Firestore data flow", () => {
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
    expect(memory.unsubscribed).toBe(4);
    await data.initialize();
    expect(data.analyses.value[0]?.analysis).toContain("Polski plan");
    await data.deleteAnalyses(["plan"]);
    expect(memory.documents.has("users/strava:42/analyses/plan")).toBe(false);
    await data.disconnect();
  });
});
