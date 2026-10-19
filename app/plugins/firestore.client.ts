import type { Auth } from "firebase/auth";
import type { Firestore, Unsubscribe, WriteBatch } from "firebase/firestore";
import type { ActivityModel, AnalysisEntry, CalendarDateValue, Weekday, TrainingGoal, ActivitySelection } from "~/utils/types/types";
import { plainData, legacyAnalysisId, readLegacyData } from "~/utils/firestore-data";
import { useAppStore } from "~/utils/stores/app";

import { createPendingAnalysis } from "~/utils/pending-analysis";
import { applyPreferencePatch, normalizeInterfacePreferences, type InterfacePreferences, type PreferencePatch } from '~/utils/interface-preferences';
import { createInterfacePreferencesController } from '~/utils/interface-preferences-controller';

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
  let draftStorage: Storage | undefined;
  try { draftStorage = window.sessionStorage; } catch { /* Browser storage can be blocked. */ }
  const pending = createPendingAnalysis(draftStorage);
  const config = useRuntimeConfig().public.firebase;
  const uid = ref<string | null>(null);
  const ready = ref(false);
  const error = ref("");
  const analyses = ref<AnalysisEntry[]>([]);
  const lastSync = ref<string | null>(null);
  const preferences = ref<TrainingPreferences | null>(null);
  const interfacePreferences = ref<InterfacePreferences | null>(null);
  const interfaceLoaded = ref(false);
  const interfaceError = ref('');
  const migrationAvailable = ref(false);
  let db: Firestore;
  let auth: Auth;
  let firebaseAuth: typeof import("firebase/auth");
  let firestore: typeof import("firebase/firestore");
  let subscriptions: Unsubscribe[] = [];
  let connection: Promise<void> | null = null;
  let generation = 0;
  let cancelInitialization: (() => void) | null = null;
  let reloadInterface: (() => Promise<void>) | null = null;
  // A delayed sign-in must finish (and be signed out) before a new account signs in.
  let authOperation: Promise<unknown> = Promise.resolve();
  function serializeAuth<T>(operation: () => Promise<T>): Promise<T> {
    const result = authOperation.catch(() => {}).then(operation);
    authOperation = result;
    return result;
  }

  function stop() {
    subscriptions.forEach((unsubscribe) => unsubscribe());
    subscriptions = [];
    uid.value = null;
    ready.value = false;
    error.value = "";
    analyses.value = [];
    lastSync.value = null;
    preferences.value = null;
    interfacePreferences.value = null;
    interfaceLoaded.value = false;
    interfaceError.value = '';
    reloadInterface = null;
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
    let timer: ReturnType<typeof setTimeout>;
    const cancelled = new Promise<never>((_, reject) => {
      cancelInitialization = () => reject(new Error("The connection was closed."));
      timer = setTimeout(() => reject(new Error("The Firebase connection timed out. Please retry connecting.")), 20_000);
    });
    const work = Promise.resolve().then(async () => {
      if (!config.projectId || !config.apiKey || !config.appId) throw new Error("Complete the Firebase configuration in your .env file.");
      const [{ initializeApp, getApps }, authSdk, firestoreSdk] = await Promise.all([
        import("firebase/app"), import("firebase/auth"), import("firebase/firestore"),
      ]);
      if (epoch !== generation) return;
      const existing = getApps().find((app) => app.name === "data-analysis-client");
      const app = existing ?? initializeApp(config, "data-analysis-client");
      const attemptAuth = authSdk.getAuth(app);
      const attemptDb = firestoreSdk.getFirestore(app);
      firebaseAuth = authSdk;
      firestore = firestoreSdk;
      auth = attemptAuth;
      db = attemptDb;
      if (!existing && String(config.useEmulators) === "true") {
        authSdk.connectAuthEmulator(attemptAuth, "http://127.0.0.1:9099", { disableWarnings: true });
        firestoreSdk.connectFirestoreEmulator(attemptDb, "127.0.0.1", 8080);
      }
      const session = await $fetch<{ uid: string; token: string }>("/api/firebase/token", { method: "POST", retry: 0 });
      if (epoch !== generation) return;
      await serializeAuth(async () => {
        if (epoch !== generation) return;
        await authSdk.setPersistence(attemptAuth, authSdk.inMemoryPersistence);
        if (epoch !== generation) return;
        await authSdk.signInWithCustomToken(attemptAuth, session.token);
        if (epoch !== generation) await authSdk.signOut(attemptAuth);
      });
      if (epoch !== generation) return;
      uid.value = session.uid;
      pending.activate(session.uid);
      const doc = (id: string) => firestoreSdk.doc(attemptDb, "users", session.uid, "settings", id);
      const migration = await firestoreSdk.getDocFromServer(doc("migration"));
      if (epoch !== generation) return;
      const legacyExists = Boolean(localStorage.getItem("strava_activities") || localStorage.getItem("strava_analysis_history"));
      migrationAvailable.value = legacyExists && !migration.data()?.completed;
      const onError = (cause: Error) => {
        if (epoch !== generation) return;
        ready.value = false;
        error.value = cause.message;
      };
      // Resolve only after first server snapshots. Ignore callbacks from old attempts.
      let interfaceUnsubscribe: Unsubscribe | undefined;
      reloadInterface = () => new Promise<void>((resolve) => {
        interfaceUnsubscribe?.();
        interfaceError.value = '';
        interfaceUnsubscribe = firestoreSdk.onSnapshot(doc('interface'), { includeMetadataChanges: true }, snapshot => {
          if (epoch !== generation || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
          interfacePreferences.value = normalizeInterfacePreferences(snapshot.data());
          interfaceLoaded.value = true;
          interfaceError.value = '';
          resolve();
        }, () => {
          if (epoch === generation) {
            interfaceLoaded.value = false;
            interfaceError.value = 'Could not load personalization.';
          }
          resolve();
        });
      });
      subscriptions.push(() => interfaceUnsubscribe?.());
      await Promise.all([
        reloadInterface(),
        new Promise<void>((resolve, reject) => subscriptions.push(firestoreSdk.onSnapshot(firestoreSdk.query(firestoreSdk.collection(attemptDb, "users", session.uid, "activities"), firestoreSdk.orderBy("start_date", "desc")), { includeMetadataChanges: true }, (snapshot) => {
          if (epoch !== generation || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
          store.setActivities(snapshot.docs.map((item) => item.data() as ActivityModel));
          resolve();
        }, (cause) => { onError(cause); reject(cause); }))),
        new Promise<void>((resolve, reject) => subscriptions.push(firestoreSdk.onSnapshot(firestoreSdk.query(firestoreSdk.collection(attemptDb, "users", session.uid, "analyses"), firestoreSdk.orderBy("date", "desc")), { includeMetadataChanges: true }, (snapshot) => {
          if (epoch !== generation || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
          analyses.value = snapshot.docs.map((item) => item.data() as AnalysisEntry);
          resolve();
        }, (cause) => { onError(cause); reject(cause); }))),
        new Promise<void>((resolve, reject) => subscriptions.push(firestoreSdk.onSnapshot(doc("sync"), { includeMetadataChanges: true }, (snapshot) => {
          if (epoch !== generation || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
          lastSync.value = snapshot.data()?.lastSync ?? null;
          resolve();
        }, (cause) => { onError(cause); reject(cause); }))),
        new Promise<void>((resolve, reject) => subscriptions.push(firestoreSdk.onSnapshot(doc("training"), { includeMetadataChanges: true }, (snapshot) => {
          if (epoch !== generation || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
          preferences.value = snapshot.exists() ? snapshot.data() as TrainingPreferences : null;
          resolve();
        }, (cause) => { onError(cause); reject(cause); }))),
      ]);
    });
    const attempt = Promise.race([work, cancelled]).then(() => {
      if (epoch === generation) ready.value = true;
    }).catch((cause) => {
      if (epoch !== generation) return;
      ++generation;
      stop();
      error.value = cause instanceof Error ? cause.message : "Could not connect to Firebase.";
    }).finally(() => {
      clearTimeout(timer);
      if (connection === attempt) { connection = null; cancelInitialization = null; }
    });
    connection = attempt;
    return attempt;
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
    const epoch = generation;
    await batches(items, (batch, item) => batch.set(userDoc("activities", String(item.id)), plainData(item)));
    if (epoch !== generation) throw new Error("The account has been logged out.");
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
    pending.logout();
    ++generation;
    cancelInitialization?.();
    cancelInitialization = null;
    connection = null;
    stop();
    if (auth) {
      const previousAuth = auth;
      await serializeAuth(() => firebaseAuth.signOut(previousAuth));
    }
  }

  async function saveInterfacePreferences(patch: PreferencePatch): Promise<InterfacePreferences> {
    const epoch = generation;
    const reference = userDoc('settings', 'interface');
    let saved = normalizeInterfacePreferences(null);
    await acknowledged(firestore.runTransaction(db, async transaction => {
      if (epoch !== generation) throw new Error('The account has changed.');
      saved = applyPreferencePatch((await transaction.get(reference)).data(), patch);
      transaction.set(reference, plainData(saved));
    }));
    if (epoch !== generation) throw new Error('The account has changed.');
    return saved;
  }
  const interfaceController = createInterfacePreferencesController({ uid, remote: interfacePreferences, loaded: interfaceLoaded, loadError: interfaceError, save: saveInterfacePreferences });
  return { provide: { interfacePreferences: interfaceController, firestoreData: {
    uid, ready, error, analyses, lastSync, preferences, migrationAvailable, interfacePreferences, interfaceLoaded, interfaceError, saveInterfacePreferences,
    reloadInterfacePreferences: async () => { await reloadInterface?.(); },
    pendingAnalysis: pending.entry, analysisBusy: pending.busy,
    rememberAnalysis: pending.remember, clearPendingAnalysis: pending.clear, beginAnalysis: pending.begin,
    initialize, disconnect, saveActivities, saveAnalysis, deleteAnalyses, importLegacy,
    savePreferences: (value: TrainingPreferences) => acknowledged(firestore.setDoc(userDoc("settings", "training"), plainData(value))),
  } } };
});
