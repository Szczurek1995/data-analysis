import type { ActivityModel, AnalysisEntry, TrainingPreferences } from "#shared/types/domain";
import type { AnalysisOperation } from "~/utils/analysis/pending-analysis";
import { createInterfacePreferencesController } from '~/utils/preferences/interface-preferences-controller';
import type { InterfacePreferences, PreferencePatch } from '~/utils/preferences/interface-preferences';
import type { AnalysisDeletionOptions, PlanApprovalSelection, PlannedWorkout, ProposedWorkout, RecurringGoal, TrainingPlan } from '#shared/types/training';

// SSR exposes only empty view state. The Web SDK and authentication run in the browser.
export default defineNuxtPlugin(() => {
  const unavailable = async () => { throw new Error("Firestore writes are only available in the browser."); };
  const uid = ref<string | null>(null);
  const interfacePreferences = ref<InterfacePreferences | null>(null);
  const interfaceLoaded = ref(false);
  const interfaceError = ref('');
  const saveInterfacePreferences = async (_patch: PreferencePatch): Promise<InterfacePreferences> => unavailable();
  return { provide: { interfacePreferences: createInterfacePreferencesController({ uid, remote: interfacePreferences, loaded: interfaceLoaded, loadError: interfaceError, save: saveInterfacePreferences }), firestoreData: {
    training: {
      workouts: ref<PlannedWorkout[]>([]), goals: ref<RecurringGoal[]>([]), plans: ref<TrainingPlan[]>([]),
      loaded: ref(false), error: ref(''), busy: ref(false), start: () => {}, stop: () => {},
      saveGoal: async (_value: RecurringGoal) => unavailable(), deleteGoal: async (_id: string) => unavailable(),
      saveWorkout: async (_value: PlannedWorkout, _remove?: boolean, _expected?: PlannedWorkout) => unavailable(),
      publishPlan: async (_sourceId: string, _title: string, _proposals: ProposedWorkout[], _replaceIds?: string[], _selection?: PlanApprovalSelection) => unavailable(),
      copyWorkouts: async (_operationId: string, _proposals: ProposedWorkout[]) => unavailable(),
    },
    uid, interfacePreferences, interfaceLoaded, interfaceError, saveInterfacePreferences,
    reloadInterfacePreferences: async () => {},
    ready: ref(false),
    error: ref(""),
    analyses: ref<AnalysisEntry[]>([]),
    analysesHasMore: ref(false), analysesLoading: ref(false), analysesError: ref(''), loadMoreAnalyses: async () => {},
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
    deleteAnalyses: async (_ids: string[], _options?: AnalysisDeletionOptions) => unavailable(),
    importLegacy: unavailable,
    savePreferences: async (_value: TrainingPreferences) => unavailable(),
  } } };
});
