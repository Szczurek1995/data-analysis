import type { Auth } from "firebase/auth";
import type { Firestore, Unsubscribe, WriteBatch } from "firebase/firestore";
import type { ActivityModel, AnalysisEntry, CalendarDateValue, Weekday, TrainingGoal, ActivitySelection } from "~/utils/types/types";
import { plainData, legacyAnalysisId, readLegacyData } from "~/utils/firestore-data";
import { useAppStore } from "~/utils/stores/app";

export interface TrainingPreferences {
  days: number;
  daysAISuggestion: boolean;
  distance: string;
  customDistance: string;
  date: CalendarDateValue | null;
  description: string;
  selectedDays: Weekday[];
  longRunDay: Weekday | null;
  trainingGoal: TrainingGoal;
  activitySelection?: ActivitySelection;
}

export default defineNuxtPlugin(() => {
  const store = useAppStore();
  const config = useRuntimeConfig().public.firebase;
  const uid = ref<string | null>(null);
  const ready = ref(false);
  const error = ref("");
  const analyses = ref<AnalysisEntry[]>([]);
  const lastSync = ref<string | null>(null);
  const preferences = ref<TrainingPreferences | null>(null);
  const migrationAvailable = ref(false);
  let db: Firestore;
  let auth: Auth;
  let firebaseAuth: typeof import("firebase/auth");
  let firestore: typeof import("firebase/firestore");
  let subscriptions: Unsubscribe[] = [];
  let connection: Promise<void> | null = null;
  let generation = 0;
  let cancelInitialization: (() => void) | null = null;

  function stop() {
    subscriptions.forEach((unsubscribe) => unsubscribe());
    subscriptions = [];
    uid.value = null;
    ready.value = false;
    error.value = "";
    analyses.value = [];
    lastSync.value = null;
    preferences.value = null;
    migrationAvailable.value = false;
    store.setActivities([]);
    store.setNewData(false);
  }

  function userDoc(group: string, id: string) {
    if (!uid.value) throw new Error("The Firebase connection is not ready.");
    return firestore.doc(db, "users", uid.value, group, id);
  }

  async function initialize() {
    if (ready.value) return;
    if (connection) return connection;
    stop();
    const epoch = ++generation;
    error.value = "";
    connection = (async () => {
      try {
        if (!config.projectId || !config.apiKey || !config.appId) throw new Error("Complete the Firebase configuration in your .env file.");
        const [{ initializeApp, getApps }, authSdk, firestoreSdk] = await Promise.all([
          import("firebase/app"),
          import("firebase/auth"),
          import("firebase/firestore"),
        ]);
        firebaseAuth = authSdk;
        firestore = firestoreSdk;
        const existing = getApps().find((app) => app.name === "data-analysis-client");
        const app = existing ?? initializeApp(config, "data-analysis-client");
        auth = firebaseAuth.getAuth(app);
        db = firestore.getFirestore(app);
        if (!existing && String(config.useEmulators) === "true") {
          firebaseAuth.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
          firestore.connectFirestoreEmulator(db, "127.0.0.1", 8080);
        }
        await firebaseAuth.setPersistence(auth, firebaseAuth.inMemoryPersistence);
        const session = await $fetch<{ uid: string; token: string }>("/api/firebase/token", { method: "POST" });
        if (epoch !== generation) return;
        await firebaseAuth.signInWithCustomToken(auth, session.token);
        if (epoch !== generation) { await firebaseAuth.signOut(auth); return; }
        uid.value = session.uid;
        const migration = await firestore.getDocFromServer(userDoc("settings", "migration"));
        if (epoch !== generation) return;
        const legacyExists = Boolean(localStorage.getItem("strava_activities") || localStorage.getItem("strava_analysis_history"));
        migrationAvailable.value = legacyExists && !migration.data()?.completed;
        const onError = (cause: Error) => { ready.value = false; error.value = cause.message; };
        // Resolve only after all first server snapshots; pending writes are never presented as saved.
        const cancelled = new Promise<never>((_, reject) => {
          cancelInitialization = () => reject(new Error("The connection was closed."));
        });
        await Promise.race([cancelled, Promise.all([
          new Promise<void>((resolve, reject) => subscriptions.push(firestore.onSnapshot(firestore.query(firestore.collection(db, "users", session.uid, "activities"), firestore.orderBy("start_date", "desc")), { includeMetadataChanges: true }, (snapshot) => {
            if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
            store.setActivities(snapshot.docs.map((item) => item.data() as ActivityModel));
            resolve();
          }, (cause) => { onError(cause); reject(cause); }))),
          new Promise<void>((resolve, reject) => subscriptions.push(firestore.onSnapshot(firestore.query(firestore.collection(db, "users", session.uid, "analyses"), firestore.orderBy("date", "desc")), { includeMetadataChanges: true }, (snapshot) => {
            if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
            analyses.value = snapshot.docs.map((item) => item.data() as AnalysisEntry);
            resolve();
          }, (cause) => { onError(cause); reject(cause); }))),
          new Promise<void>((resolve, reject) => subscriptions.push(firestore.onSnapshot(userDoc("settings", "sync"), (snapshot) => {
            if (snapshot.metadata.hasPendingWrites) return;
            lastSync.value = snapshot.data()?.lastSync ?? null;
            resolve();
          }, (cause) => { onError(cause); reject(cause); }))),
          new Promise<void>((resolve, reject) => subscriptions.push(firestore.onSnapshot(userDoc("settings", "training"), (snapshot) => {
            if (snapshot.metadata.hasPendingWrites) return;
            preferences.value = snapshot.exists() ? snapshot.data() as TrainingPreferences : null;
            resolve();
          }, (cause) => { onError(cause); reject(cause); }))),
        ])]);
        if (epoch === generation) ready.value = true;
      } catch (cause) {
        if (epoch === generation) {
          subscriptions.forEach((unsubscribe) => unsubscribe());
          subscriptions = [];
          error.value = cause instanceof Error ? cause.message : "Could not connect to Firebase.";
        }
      } finally {
        if (epoch === generation) { connection = null; cancelInitialization = null; }
      }
    })();
    return connection;
  }

  async function batches<T>(items: T[], operation: (batch: WriteBatch, item: T) => void) {
    const epoch = generation;
    for (let offset = 0; offset < items.length; offset += 400) {
      if (epoch !== generation) throw new Error("The account has been logged out.");
      const batch = firestore.writeBatch(db);
      items.slice(offset, offset + 400).forEach((item) => operation(batch, item));
      await acknowledged(batch.commit());
    }
  }

  async function acknowledged<T>(operation: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([operation, new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("The Firestore write was not confirmed. Check your connection and try again.")), 20_000);
      })]);
    } finally { clearTimeout(timer); }
  }

  async function saveActivities(items: ActivityModel[], options: { advanceSync?: boolean } = {}) {
    await batches(items, (batch, item) => batch.set(userDoc("activities", String(item.id)), plainData(item)));
    if (options.advanceSync === false) {
      store.setNewData(true);
      return;
    }
    // The sync cursor advances only after every activity write is acknowledged.
    const newest = items.reduce<string | null>((latest, item) => !latest || item.start_date > latest ? item.start_date : latest, lastSync.value);
    if (newest) {
      const reference = userDoc("settings", "sync");
      await acknowledged(firestore.runTransaction(db, async (transaction) => {
        const current = (await transaction.get(reference)).data()?.lastSync;
        if (!current || newest > current) transaction.set(reference, { lastSync: newest });
      }));
    }
    store.setNewData(true);
  }

  async function saveAnalysis(entry: AnalysisEntry) {
    const id = entry.id ?? crypto.randomUUID();
    await acknowledged(firestore.setDoc(userDoc("analyses", id), plainData({ ...entry, id })));
  }

  async function deleteAnalyses(ids: string[]) {
    await batches(ids, (batch, id) => batch.delete(userDoc("analyses", id)));
  }

  async function importLegacy() {
    const legacy = readLegacyData(localStorage);
    await batches(legacy.activities, (batch, item) => batch.set(userDoc("activities", String(item.id)), plainData(item)));
    for (const entry of legacy.analyses) {
      await saveAnalysis({ ...entry, id: await legacyAnalysisId(entry) });
    }
    // Keep original localStorage data as a backup; do not import the old cookie cursor.
    await acknowledged(firestore.setDoc(userDoc("settings", "migration"), { completed: true, completedAt: new Date().toISOString() }));
    migrationAvailable.value = false;
  }

  async function disconnect() {
    ++generation;
    cancelInitialization?.();
    cancelInitialization = null;
    connection = null;
    stop();
    if (auth) await firebaseAuth.signOut(auth);
  }

  return { provide: { firestoreData: {
    uid, ready, error, analyses, lastSync, preferences, migrationAvailable,
    initialize, disconnect, saveActivities, saveAnalysis, deleteAnalyses, importLegacy,
    savePreferences: (value: TrainingPreferences) => acknowledged(firestore.setDoc(userDoc("settings", "training"), plainData(value))),
  } } };
});
