import type { ActivityModel, AnalysisEntry } from "~/utils/types/types";
import type { AnalysisOperation } from "~/utils/pending-analysis";
import type { TrainingPreferences } from "./firestore.client";

// SSR exposes only empty view state. The Web SDK and authentication run in the browser.
export default defineNuxtPlugin(() => {
  const unavailable = async () => { throw new Error("Firestore writes are only available in the browser."); };
  return { provide: { firestoreData: {
    uid: ref<string | null>(null),
    ready: ref(false),
    error: ref(""),
    analyses: ref<AnalysisEntry[]>([]),
    lastSync: ref<string | null>(null),
    preferences: ref<TrainingPreferences | null>(null),
    migrationAvailable: ref(false),
    pendingAnalysis: ref<AnalysisEntry | null>(null), analysisBusy: ref(false),
    rememberAnalysis: (_entry: AnalysisEntry) => { throw new Error("Drafts are only available in the browser."); },
    clearPendingAnalysis: () => {},
    beginAnalysis: (): AnalysisOperation | null => null,
    initialize: async () => {},
    disconnect: async () => {},
    saveActivities: async (_items: ActivityModel[], _options?: { advanceSync?: boolean }) => unavailable(),
    saveAnalysis: async (_entry: AnalysisEntry) => unavailable(),
    deleteAnalyses: async (_ids: string[]) => unavailable(),
    importLegacy: unavailable,
    savePreferences: async (_value: TrainingPreferences) => unavailable(),
  } } };
});
