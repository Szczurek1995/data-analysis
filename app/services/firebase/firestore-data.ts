import type { Auth } from "firebase/auth";
import type { Firestore, Unsubscribe } from "firebase/firestore";
import type { ActivityModel, AnalysisEntry, TrainingPreferences } from "#shared/types/domain";
import { plainData } from "~/utils/serialization";
import { legacyAnalysisId, readLegacyData } from "~/services/firebase/legacy-migration";
import { useAppStore } from "~/stores/app";

import { createPendingAnalysis } from "~/utils/analysis/pending-analysis";
import { applyPreferencePatch, normalizeInterfacePreferences, type InterfacePreferences, type PreferencePatch } from '~/utils/preferences/interface-preferences';
import { createInterfacePreferencesController } from '~/utils/preferences/interface-preferences-controller';

import { ref } from 'vue';
import { createAuthQueue, connectFirebaseSession } from './firebase-session';
import { acknowledged, createFirestoreWrites } from './firestore-writes';
import { createAnalysisHistory } from '../analysis/analysis-history';
import { createTrainingData } from '../training/training-data';
import { deleteAnalysisSelection } from '../analysis/analysis-deletion';
import type { AnalysisDeletionOptions } from '#shared/types/training';
import { createAiPreferencesController } from '~/utils/preferences/ai-preferences-controller';
import type { AiPreferences } from '#shared/types/ai';

export function createFirestoreData() {
  const store = useAppStore();
  let draftStorage: Storage | undefined;
  try { draftStorage = window.sessionStorage; } catch { /* Browser storage can be blocked. */ }
  const pending = createPendingAnalysis(draftStorage);
  const config = useRuntimeConfig().public.firebase;
  const uid = ref<string | null>(null);
  const ready = ref(false);
  const error = ref("");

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
  const training = createTrainingData({ sdk: () => firestore, db: () => db, uid, generation: () => generation });
  // A delayed sign-in must finish (and be signed out) before a new account signs in.
  const serializeAuth = createAuthQueue();
  const history = createAnalysisHistory((count, next, fail) => {
    const collection = firestore.collection(db, 'users', uid.value!, 'analyses');
    return firestore.onSnapshot(firestore.query(collection, firestore.orderBy('date', 'desc'), firestore.limit(count)), { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
      next(snapshot.docs.map(item => ({ ...item.data(), id: item.id } as AnalysisEntry)));
    }, fail);
  });
  const analyses = history.entries;
  const batches = createFirestoreWrites({ generation: () => generation, sdk: () => firestore, db: () => db });

  function stop() {
    training.stop();
    subscriptions.forEach((unsubscribe) => unsubscribe());
    subscriptions = [];
    uid.value = null;
    ready.value = false;
    error.value = "";
    history.stop();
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
      const session = await connectFirebaseSession(config, () => epoch === generation, serializeAuth);
      if (!session || epoch !== generation) return;
      const { firestoreSdk, db: attemptDb } = session;
      firebaseAuth = session.authSdk;
      firestore = firestoreSdk;
      auth = session.auth;
      db = attemptDb;
      uid.value = session.uid;
      pending.activate(session.uid);
      const doc = (id: string) => firestoreSdk.doc(attemptDb, "users", session.uid, "settings", id);
      const migration = await firestoreSdk.getDocFromServer(doc("migration"));
      if (epoch !== generation) return;
      training.start();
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
        history.start(),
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
    const epoch = generation, owner = uid.value;
    const id = entry.id ?? crypto.randomUUID();
    await acknowledged(firestore.setDoc(userDoc("analyses", id), plainData({ ...entry, id })));
    if (entry.attemptId && epoch === generation && uid.value === owner) {
      try { await $fetch(`/api/analysis-attempts/${encodeURIComponent(entry.attemptId)}/confirm-save`, { method: 'POST', retry: 0, timeout: 5000 }); }
      catch { /* The result is saved even if log confirmation is unavailable. */ }
    }
  }

  async function deleteAnalyses(ids: string[], options: AnalysisDeletionOptions = {}) {
    if (!ready.value || !uid.value) throw new Error('The Firebase connection is not ready.');
    const epoch = generation, owner = uid.value;
    await deleteAnalysisSelection(ids, options, {
      isCurrent: () => epoch === generation && owner === uid.value,
      trainingLoaded: () => training.loaded.value,
      workouts: () => training.workouts.value,
      deleteWorkout: row => training.saveWorkout(row, true, row),
      deleteEntries: selected => batches(selected, (batch, id) => batch.delete(userDoc('analyses', id))),
    });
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
  const aiPreferences = createAiPreferencesController({ uid, remote: preferences, ready, save: async (ai: AiPreferences) => {
    await acknowledged(firestore.setDoc(userDoc('settings', 'training'), plainData({ ai }), { mergeFields: ['ai'] }));
  } });
  return { provide: { interfacePreferences: interfaceController, firestoreData: {
    training, aiPreferences,
    uid, ready, error, analyses, lastSync,
    analysesHasMore: history.hasMore, analysesLoading: history.loading, analysesError: history.error, loadMoreAnalyses: history.loadMore, preferences, migrationAvailable, interfacePreferences, interfaceLoaded, interfaceError, saveInterfacePreferences,
    reloadInterfacePreferences: async () => { await reloadInterface?.(); },
    pendingAnalysis: pending.entry, analysisBusy: pending.busy,
    rememberAnalysis: pending.remember, clearPendingAnalysis: pending.clear, beginAnalysis: pending.begin,
    initialize, disconnect, saveActivities, saveAnalysis, deleteAnalyses, importLegacy,
    savePreferences: (value: TrainingPreferences) => {
      const fields = plainData(value);
      return acknowledged(firestore.setDoc(userDoc('settings', 'training'), fields, { mergeFields: Object.keys(fields) }));
    },
  } } };
}
