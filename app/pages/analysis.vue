<template>
    <div class="container w-full max-w-none min-w-0 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="min-w-0">
                <h2 class="my-0 text-3xl font-extrabold tracking-tight md:text-4xl">{{ pageTitle }}</h2>
                <p class="my-0 mt-2 text-sm text-muted-foreground">{{ isLogsPage ? 'Review analysis attempts, options and execution details.' : 'Review your training progress and generate a proposal for next week. Approve workouts before adding them to the calendar.' }}</p>
            </div>
            <AnalysisGenerateDialog
v-model:open="dialogOpen" :form="form" :loading="loading"
                :can-cancel="!!activeGeneration"
                :ai-message="aiMessage"
                :retry-message="retrySource ? 'Restored from attempt ' + retrySource.id + '. The current model from Settings will be used. Planning context will be refreshed.' : ''"
                :missing-activities="unconfirmedMissingCount"
                :has-activities="appStore.activities.length > 0" :has-history="analysis.length > 0"
                :selected-count="selectedActivities.length"
                :can-edit-activities="!!activitySelection && !criteriaChangeOpen && candidateActivities.length > 0 && candidateActivities.length <= 100"
                :profile-error="profileError" :event-date-error="eventDateError" :schedule-error="scheduleError"
                :activity-selection-error="activitySelectionError" :criteria-change-open="criteriaChangeOpen"
                :can-generate="data.ready.value && !pendingAnalysis && !profileError && !eventDateError && !scheduleError && canAnalyzeActivities && aiReady"
                @update:form="Object.assign(form, $event)" @toggle-day="toggleDay"
                @confirm-missing="missingAcknowledged = true"
                @edit-activities="openActivityEditor" @keep-criteria="keepCurrentCriteria"
                @overwrite-criteria="overwriteActivityEdits" @generate="runAnalyze" @cancel="cancelGeneration" />
            <ActivityListEditorDialog
v-model:open="editActivitiesOpen" :activities="candidateActivities"
                :excluded-ids="draftExcludedActivityIds" @update:excluded-ids="draftExcludedActivityIds = $event"
                @apply="applyActivityEdits" />
        </div>

        <AnalysisLogDetail v-if="attemptId" :id="attemptId" :busy="loading || !!pendingAnalysis" @retry="restoreAttempt" @result="openLogResult" />
        <AnalysisLogs v-else-if="isLogsPage" :busy="loading || !!pendingAnalysis" @retry="restoreAttempt" />
        <div v-else class="min-w-0 space-y-5">
        <section v-if="selectedLogResult && !analysis.some(row => row.id === selectedLogResult?.id)" class="activity-card min-w-0 p-4 sm:p-6" aria-label="Analysis opened from logs"><AnalysisContent :entry="selectedLogResult" /></section>
        <section v-if="pendingAnalysis" class="activity-card min-w-0 border-primary/50 p-4 sm:p-6" aria-labelledby="unsaved-analysis-title">
            <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0">
                    <h3 id="unsaved-analysis-title" class="my-0 text-lg font-bold">Unsaved analysis</h3>
                    <p class="my-0 mt-1 text-sm text-muted-foreground" role="status">Your plan is ready. It has not been saved to Firestore yet.</p>
                </div>
                <Button :disabled="loading || !data.ready.value" @click="retrySave"><Icon icon="radix-icons:reload" aria-hidden="true" />Retry save</Button>
            </div>
            <AnalysisContent :entry="pendingAnalysis" />
        </section>

        <div v-if="analysis.length > 0" class="activity-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <CheckboxField id="selectAll" :model-value="analysis.length > 0 && selectedIds.length === analysis.length" @update:model-value="toggleSelectAll">Select loaded ({{ selectedIds.length }}/{{ analysis.length }})</CheckboxField>
            <DeleteButton v-if="selectedIds.length > 0" variant="destructive" :disabled="loading || !data.ready.value" @click="deleteSelected">Delete{{ selectedIds.length > 1 ? ` (${selectedIds.length})` : '' }}</DeleteButton>
        </div>

        <Accordion v-if="analysis.length > 0" v-model="expandedAnalysisId" type="single" collapsible class="space-y-4">
            <AccordionItem v-for="(element, index) in analysis" :key="analysisKey(element, index)" :value="analysisKey(element, index)" class="activity-card min-w-0 overflow-hidden data-[state=open]:border-primary/40">
                <div class="flex items-start gap-3 px-4 sm:px-6">
                    <Checkbox
class="mt-5 shrink-0" :disabled="!element.id" :aria-label="'Select analysis from ' + formatAnalysisCreatedAt(element.date)"
                        :model-value="!!element.id && selectedIds.includes(element.id)"
                        @update:model-value="(val: boolean | 'indeterminate') => { if (element.id) toggleSelection(element.id, val) }" />
                    <div class="min-w-0 flex-1">
                        <AccordionTrigger class="gap-3 py-4 text-left hover:no-underline" :aria-label="'Analysis from ' + formatAnalysisCreatedAt(element.date)">
                            <span class="min-w-0 flex-1">
                                <span class="block text-base font-bold tracking-tight sm:text-lg">{{ formatAnalysisCreatedAt(element.date) }}</span>
                                <span v-if="element.trainingProfile || element.targetDistance || formatAnalysisTargetDate(element.targetDate)" class="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                    <span v-if="element.targetDistance && !element.trainingProfile" class="rounded-md bg-muted px-2 py-1">{{ formatAnalysisDistance(element.targetDistance) }}</span>
                                    <span v-if="element.trainingProfile" class="rounded-md bg-muted px-2 py-1">{{ element.trainingProfile.focus === 'triathlon' ? 'Triathlon' : element.trainingProfile.focus === 'general' ? 'General fitness' : sportDefinition(element.trainingProfile.primarySport ?? 'Unknown').label }}</span>
                                    <span v-if="formatAnalysisTargetDate(element.targetDate)" class="rounded-md bg-muted px-2 py-1">Competition: {{ formatAnalysisTargetDate(element.targetDate) }}</span>
                                </span>
                            </span>
                        </AccordionTrigger>
                    </div>
                </div>
                <AccordionContent class="min-w-0 px-4 pb-5 sm:px-6 sm:pb-6">
                    <AnalysisContent :entry="element" />
                    <div class="mt-5 flex justify-end border-t border-border pt-3">
                        <DeleteButton v-if="element.id" :disabled="loading || !data.ready.value" @click="deleteSingle(element.id)" />
                    </div>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
        <div v-else-if="!pendingAnalysis" class="activity-card px-5 py-12 text-center">
            <Icon icon="radix-icons:bar-chart" class="mx-auto size-8 text-primary" aria-hidden="true" />
            <h3 class="mb-2 mt-4 text-lg font-bold">Your first training plan starts here</h3>
            <p class="my-0 text-sm text-muted-foreground">{{ appStore.activities.length ? 'Choose Generate analysis to create a plan from your activities.' : 'Sync activities on the Activities page, then return here to generate your plan.' }}</p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-3">
            <p v-if="data.analysesError.value" class="text-sm text-destructive" role="alert">{{ data.analysesError.value }}</p>
            <Button v-if="data.analysesHasMore.value || data.analysesError.value" variant="outline" :disabled="data.analysesLoading.value" @click="loadMoreHistory">{{ data.analysesLoading.value ? 'Loading history…' : data.analysesError.value ? 'Retry loading history' : 'Load older analyses' }}</Button>
        </div>
        <AnalysisDeleteDialog v-model:open="deletionOpen" :ids="deletionIds" @deleted="onDeleted" />
        </div>
    </div>
</template>

<script setup lang="ts">
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion'

import CheckboxField from '~/components/shared/CheckboxField.vue'
import { Checkbox } from '@/components/ui/checkbox'
import { Icon } from '@iconify/vue'
import { Button } from '@/components/ui/button'
import type { ActivityModel, ActivitySelection, Weekday, AnalysisEntry } from "#shared/types/domain";

import { DISTANCE_PRESETS, WEEKDAY_VALUES } from "#shared/types/domain";
import AnalysisContent from '~/components/analysis/AnalysisContent.vue';
import AnalysisGenerateDialog from '~/components/analysis/AnalysisGenerateDialog.vue';
import AnalysisDeleteDialog from '~/components/analysis/AnalysisDeleteDialog.vue';
import DeleteButton from '~/components/shared/DeleteButton.vue';
import ActivityListEditorDialog from '~/components/activities/ActivityListEditorDialog.vue';
import { formatAnalysisCreatedAt, formatAnalysisTargetDate, formatAnalysisDistance } from '~/utils/analysis/analysis-presentation';
import { useAppStore } from '~/stores/app';
import { useToast } from '~/composables/useToast';
import { today, getLocalTimeZone, CalendarDate } from '@internationalized/date'
import type { AnalysisForm } from '~/types/analysis';
import { plainData } from "~/utils/serialization";
import { toLocalBoundary, toLocalDate } from '~/utils/activities/activity-dates';
import { sportDefinition } from '#shared/utils/sports';
import { legacyTrainingProfile, validateTrainingProfile } from '#shared/utils/training-profile';
import { AI_PROVIDER_LABELS } from '#shared/types/ai';
import { useAiPreferences } from '~/composables/useAiPreferences';
import { useAiModels } from '~/composables/useAiModels';
import { nextAnalysisPlanningWeek } from '~/composables/useAnalyze';
import { analysisPlanningWindow, analysisScheduleError } from '#shared/utils/analysis-planning';
import { analysisViewPaths, isAnalysisPath, isAnalysisLogsPath } from '#shared/utils/analysis-views';
import AnalysisLogs from '~/components/analysis/AnalysisLogs.vue';
import AnalysisLogDetail from '~/components/analysis/AnalysisLogDetail.vue';
import type { AnalysisAttempt } from '#shared/types/analysis-attempt';

const appStore = useAppStore();
const data = useFirestoreData();
const { analyze } = useAnalyze();
const { toast } = useToast();
const route = useRoute(), router = useRouter();
const isLogsPage = computed(() => isAnalysisLogsPath(route.path));
const attemptId = computed(() => typeof route.params.attemptId === 'string' ? route.params.attemptId : '');
const pageTitle = computed(() => attemptId.value ? 'Analysis log' : isLogsPage.value ? 'Analysis logs' : 'Analysis');
function showAnalyses() {
    // A background completion must not navigate away from another section.
    if (isAnalysisPath(router.currentRoute.value.path) && router.currentRoute.value.path !== analysisViewPaths.analyses) void router.push(analysisViewPaths.analyses);
}
const selectedLogResult = ref<AnalysisEntry | null>(null);
function openLogResult(entry: AnalysisEntry) { selectedLogResult.value = entry; expandedAnalysisId.value = entry.id; showAnalyses(); }

const newAnalysis = defineModel<string>('newAnalysis', { default: '' });

definePageMeta({
    layout: 'default',
    key: 'analysis',
    scrollToTop: (_to, from) => from.meta.key !== 'analysis',
})
useSeoMeta({ title: () => pageTitle.value });
const loading = data.analysisBusy;
const activeGeneration = shallowRef<AbortController | null>(null);
function cancelGeneration() {
    if (!activeGeneration.value) return;
    activeGeneration.value.abort();
    activeGeneration.value = null;
    toast({ title: 'Analysis cancelled', description: 'Your options have been kept. You can generate again.' });
}
const analysis = data.analyses;
const pendingAnalysis = data.pendingAnalysis;
const expandedAnalysisId = ref<string | undefined>();
let openedInitialAnalysis = false;
function analysisKey(entry: AnalysisEntry, index: number): string { return entry.id ?? `legacy-${index}`; }
watch(analysis, entries => {
    if (!openedInitialAnalysis && entries.length) {
        expandedAnalysisId.value = analysisKey(entries[0]!, 0);
        openedInitialAnalysis = true;
    }
}, { immediate: true });
const dialogOpen = ref(false);
const editActivitiesOpen = ref(false);
const criteriaChangeOpen = ref(false);
const excludedActivityIds = ref<number[]>([]);
const draftExcludedActivityIds = ref<number[]>([]);
const acceptedSelection = ref<ActivitySelection | null>(null);
const retrySource = ref<AnalysisAttempt | null>(null);
const pinnedActivityIds = ref<number[] | null>(null);
const missingAcknowledged = ref(false);
watch(() => retrySource.value?.selectedActivityIds.filter(id => !appStore.activities.some(row => row.id === id)).join(',') ?? '', () => { missingAcknowledged.value = false; });
const unconfirmedMissingCount = computed(() => missingAcknowledged.value || !pinnedActivityIds.value ? 0 : (retrySource.value?.selectedActivityIds.filter(id => !appStore.activities.some(row => row.id === id)).length ?? 0));
watch(data.uid, () => { retrySource.value = null; pinnedActivityIds.value = null; missingAcknowledged.value = false; selectedLogResult.value = null; dialogOpen.value = false; });

async function restoreAttempt(attempt: AnalysisAttempt) {
    if (loading.value || pendingAnalysis.value || !data.ready.value || !attempt.retryAvailable) return;
    const saved = plainData(attempt.options);
    restoredPreferences = true;
    retrySource.value = attempt; pinnedActivityIds.value = [...attempt.candidateActivityIds]; missingAcknowledged.value = false;
    excludedActivityIds.value = attempt.candidateActivityIds.filter(id => !attempt.selectedActivityIds.includes(id));
    acceptedSelection.value = saved.activitySelection;
    Object.assign(form, saved, { selectedDays: saved.selectedDays.length ? saved.selectedDays : [...WEEKDAY_VALUES], date: saved.date ? new CalendarDate(saved.date.year, saved.date.month, saved.date.day) : null });
    restoreActivitySelection(saved.activitySelection);
    await nextTick();
    // Goal/profile watchers may normalize dependent fields; restore the validated snapshot afterwards.
    form.date = saved.date ? new CalendarDate(saved.date.year, saved.date.month, saved.date.day) : null;
    form.longRunDay = saved.longRunDay;
    criteriaChangeOpen.value = false; dialogOpen.value = true;
}

const form = shallowReactive<AnalysisForm>({
    trainingProfile: { focus: 'general', primarySport: null, sports: [], event: null },
    days: 3,
    daysAISuggestion: false,
    distance: "",
    customDistance: "",
    date: null,
    description: "",
    selectedDays: [...WEEKDAY_VALUES],
    longRunDay: null,
    trainingGoal: "general_fitness",
    activitySelectionMode: "latest",
    activityLimit: 30,
    activityRangeStart: "",
    activityRangeEnd: "",
});

const aiPreferences = useAiPreferences();
const aiModels = useAiModels(() => aiPreferences.state.value);
const aiReady = computed(() => !!aiModels.selection.value && !aiPreferences.saving.value && !aiPreferences.dirty.value && !aiPreferences.error.value);
const aiMessage = computed(() => {
    if (aiPreferences.error.value) return 'Your AI settings could not be saved. Open Settings to retry.';
    if (aiPreferences.saving.value || aiPreferences.dirty.value) return 'Saving AI settings…';
    if (aiModels.loading.value) return 'Checking AI model…';
    if (aiModels.error.value) return 'Could not check the AI model. Open Settings to retry.';
    const selected = aiModels.selection.value;
    return selected ? `${AI_PROVIDER_LABELS[selected.provider]} · ${selected.model}` : 'Choose an available AI provider and model in Settings.';
});
watch(dialogOpen, open => { if (open) void aiModels.load(); });

let restoredPreferences = false;
watch([data.ready, data.preferences, analysis], () => {
    if (!data.ready.value || restoredPreferences) return;
    restoredPreferences = true;
    if (data.preferences.value) {
        const saved = data.preferences.value;
        Object.assign(form, saved, { selectedDays: saved.selectedDays?.length ? saved.selectedDays : [...WEEKDAY_VALUES], trainingProfile: saved.trainingProfile ?? legacyTrainingProfile(saved.distance === 'custom' ? saved.customDistance : saved.distance), date: saved.date ? new CalendarDate(saved.date.year, saved.date.month, saved.date.day) : null });
        if (!saved.trainingProfile && saved.trainingGoal && saved.trainingGoal !== 'race') form.trainingProfile!.event = null;
        if (!saved.trainingGoal && saved.date && form.trainingProfile?.event) form.trainingGoal = 'race';
        restoreActivitySelection(saved.activitySelection);
        return;
    }

    const firstAnalysis = analysis.value?.[0];
    if (!firstAnalysis) return;
    form.trainingProfile = firstAnalysis.trainingProfile ?? legacyTrainingProfile(firstAnalysis.targetDistance);

    const {
        days,
        targetDistance,
        targetDate,
        description
    } = firstAnalysis;

    if (days) form.days = days;
    if (targetDistance) {
        const isPreset = DISTANCE_PRESETS.some(p => p.value === targetDistance);
        if (isPreset) {
            form.distance = targetDistance;
        } else {
            form.distance = 'custom';
            form.customDistance = targetDistance;
        }
    }
    if (targetDate) form.date = new CalendarDate(targetDate.year, targetDate.month, targetDate.day);
    if (description) form.description = description;
    if (firstAnalysis.selectedDays?.length) form.selectedDays = firstAnalysis.selectedDays;
    if (firstAnalysis.longRunDay) form.longRunDay = firstAnalysis.longRunDay;
    if (firstAnalysis.trainingGoal) form.trainingGoal = firstAnalysis.trainingGoal;
    else if (firstAnalysis.targetDate && firstAnalysis.targetDistance) form.trainingGoal = 'race';
    if (!firstAnalysis.trainingProfile && form.trainingGoal !== 'race') form.trainingProfile!.event = null;
    restoreActivitySelection(firstAnalysis.activitySelection);
}, { immediate: true });

watch(() => form.trainingGoal, goal => {
    if (!form.trainingProfile) return;
    form.trainingProfile = { ...form.trainingProfile, event: goal === 'race' ? form.trainingProfile.event ?? { name: '', distances: {} } : null };
    if (goal !== 'race') form.date = null;
});
watch(() => [form.trainingProfile?.focus, form.trainingProfile?.primarySport], () => {
    if (form.trainingProfile?.primarySport !== 'Run' && form.trainingProfile?.focus !== 'triathlon') form.longRunDay = null;
});
const profileError = computed(() => {
    try {
        validateTrainingProfile(form.trainingProfile);
        return '';
    } catch (cause) { return cause instanceof Error ? cause.message : 'Choose your training profile.'; }
});
const scheduleError = computed(() => analysisScheduleError(form.daysAISuggestion ? null : Number(form.days), form.selectedDays));
const eventDateError = computed(() => {
    if (form.trainingGoal !== 'race') return '';
    if (!form.date) return 'Choose a competition date for race preparation, or select another training goal.';
    if (form.date.toString() < today(getLocalTimeZone()).toString()) return 'This competition date has passed. Choose today or a later date, or select another training goal.';
    try { analysisPlanningWindow(nextAnalysisPlanningWeek(), form.trainingGoal, form.date); }
    catch (cause) { return cause instanceof Error ? cause.message : 'Choose a valid competition date.'; }
    return '';
});
const effectiveDistance = computed(() => {
    const profile = form.trainingProfile;
    if (profile) return profile.event && profile.primarySport && profile.event.distances[profile.primarySport] ? String(profile.event.distances[profile.primarySport]! / 1000) + 'km' : '';
    if (form.distance === 'custom') {
        return form.customDistance || '';
    }
    return form.distance;
});

function restoreActivitySelection(selection?: ActivitySelection) {
    if (!selection) return;
    form.activitySelectionMode = selection.mode;
    if (selection.mode === "latest") {
        form.activityLimit = selection.limit;
    } else {
        form.activityRangeStart = toLocalDate(selection.startAt);
        form.activityRangeEnd = toLocalDate(selection.endAt);
    }
}


const activitySelection = computed<ActivitySelection | null>(() => {
    if (form.activitySelectionMode === "latest") {
        const limit = Number(form.activityLimit);
        return Number.isSafeInteger(limit) && limit >= 1 && limit <= 100 ? { mode: "latest", limit } : null;
    }
    const maximumDate = today(getLocalTimeZone()).toString();
    if (form.activityRangeStart > maximumDate || form.activityRangeEnd > maximumDate) return null;
    const startAt = toLocalBoundary(form.activityRangeStart);
    const endAt = toLocalBoundary(form.activityRangeEnd, true);
    return startAt && endAt && startAt <= endAt ? { mode: "range", startAt, endAt } : null;
});

const candidateActivities = computed<ActivityModel[]>(() => {
    if (pinnedActivityIds.value) {
        const available = new Map(appStore.activities.map(row => [row.id, row]));
        return pinnedActivityIds.value.flatMap(id => available.has(id) ? [available.get(id)!] : []);
    }
    const selection = activitySelection.value;
    if (!selection) return [];
    const activities = [...appStore.activities].sort((left, right) => Date.parse(right.start_date) - Date.parse(left.start_date));
    if (selection.mode === "latest") return activities.slice(0, selection.limit);
    return activities.filter((activity) => {
        const start = Date.parse(activity.start_date);
        return Number.isFinite(start) && start >= Date.parse(selection.startAt) && start <= Date.parse(selection.endAt);
    });
});

const selectedActivities = computed(() => {
    const excluded = new Set(excludedActivityIds.value);
    return candidateActivities.value.filter((activity) => !excluded.has(activity.id));
});

const activitySelectionError = computed(() => {
    if (!activitySelection.value) return form.activitySelectionMode === "latest" ? "Enter a whole number from 1 to 100." : "Choose a valid start and end date on or before today.";
    if (candidateActivities.value.length === 0) return "No activities match this selection.";
    if (selectedActivities.value.length === 0) return "Select at least one activity for analysis.";
    if (candidateActivities.value.length > 100) return "Narrow the date range to 100 activities or fewer.";
    return "";
});
const canAnalyzeActivities = computed(() => !activitySelectionError.value && !criteriaChangeOpen.value && !unconfirmedMissingCount.value);

function openActivityEditor() {
    draftExcludedActivityIds.value = excludedActivityIds.value.filter((id) => candidateActivities.value.some((activity) => activity.id === id));
    editActivitiesOpen.value = true;
}


function applyActivityEdits() {
    excludedActivityIds.value = [...draftExcludedActivityIds.value];
    editActivitiesOpen.value = false;
    missingAcknowledged.value = true;
}

function restoreSelection(selection: ActivitySelection) {
    form.activitySelectionMode = selection.mode;
    if (selection.mode === "latest") {
        form.activityLimit = selection.limit;
    } else {
        form.activityRangeStart = toLocalDate(selection.startAt);
        form.activityRangeEnd = toLocalDate(selection.endAt);
    }
}

watch(activitySelection, (selection) => {
    if (!selection) return;
    if (!acceptedSelection.value) {
        acceptedSelection.value = selection;
        return;
    }
    if (JSON.stringify(selection) === JSON.stringify(acceptedSelection.value)) {
        criteriaChangeOpen.value = false;
        return;
    }
    if (excludedActivityIds.value.length === 0 && !pinnedActivityIds.value) {
        acceptedSelection.value = selection;
        return;
    }
    criteriaChangeOpen.value = true;
}, { immediate: true });

function overwriteActivityEdits() {
    pinnedActivityIds.value = null; missingAcknowledged.value = true;
    excludedActivityIds.value = [];
    acceptedSelection.value = activitySelection.value;
    criteriaChangeOpen.value = false;
}

function keepCurrentCriteria() {
    if (acceptedSelection.value) restoreSelection(acceptedSelection.value);
    criteriaChangeOpen.value = false;
}
function toggleDay(day: Weekday) {
    const idx = form.selectedDays.indexOf(day);
    if (idx === -1) {
        form.selectedDays = [...form.selectedDays, day];
    } else {
        form.selectedDays = form.selectedDays.filter((value) => value !== day);
        if (form.longRunDay === day) {
            form.longRunDay = null;
        }
    }
}

const selectedIds = ref<string[]>([]);
const deletionOpen = ref(false);
const deletionIds = ref<string[]>([]);

function toggleSelection(id: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on) {
        if (!selectedIds.value.includes(id)) {
            selectedIds.value.push(id);
        }
    } else {
        selectedIds.value = selectedIds.value.filter((i) => i !== id);
    }
}

function toggleSelectAll(value: boolean | "indeterminate") {
    if (value === true) {
        selectedIds.value = analysis.value.map((e) => e.id).filter((id): id is string => Boolean(id));
    } else {
        selectedIds.value = [];
    }
}

async function loadMoreHistory() {
    try { await data.loadMoreAnalyses(); } catch { /* The history panel exposes the retry action. */ }
}
watch(analysis, entries => {
    const loaded = new Set(entries.map(entry => entry.id));
    selectedIds.value = selectedIds.value.filter(id => loaded.has(id));
});

function deleteSingle(id: string) {
    deletionIds.value = [id]; deletionOpen.value = true;
}

function deleteSelected() {
    deletionIds.value = [...selectedIds.value]; deletionOpen.value = true;
}

function onDeleted(ids: string[], calendarCount: number) {
    if (selectedLogResult.value?.id && ids.includes(selectedLogResult.value.id)) selectedLogResult.value = null;
    selectedIds.value = selectedIds.value.filter((id) => !ids.includes(id));
    if (expandedAnalysisId.value && ids.includes(expandedAnalysisId.value)) expandedAnalysisId.value = undefined;
    toast({ title: 'Analyses deleted', description: calendarCount ? `Also deleted ${calendarCount} linked calendar workouts. Strava activities were kept.` : 'Calendar workouts were kept.', variant: 'success' });
}

async function retrySave() {
    if (!data.ready.value || !pendingAnalysis.value) return;
    const operation = data.beginAnalysis();
    if (!operation) return;
    const entry = plainData(pendingAnalysis.value);
    try {
        await data.saveAnalysis(entry);
        if (!operation.isCurrent()) return;
        data.clearPendingAnalysis();
        expandedAnalysisId.value = entry.id;
        dialogOpen.value = false;
        showAnalyses();
        toast({ title: "Analysis saved", variant: "success" });
    } catch {
        if (operation.isCurrent()) toast({ title: "Save failed", description: "The analysis is still available. Please retry saving it.", variant: "error" });
    } finally { operation.finish(); }
}

const runAnalyze = async () => {
    const selectedAi = aiModels.selection.value;
    if (!data.ready.value || pendingAnalysis.value || profileError.value || eventDateError.value || scheduleError.value || !canAnalyzeActivities.value || !activitySelection.value || !selectedAi || !aiReady.value) return;
    const operation = data.beginAnalysis();
    if (!operation) return;
    const controller = new AbortController();
    activeGeneration.value = controller;
    controller.signal.addEventListener('abort', operation.finish, { once: true });
    const isCurrent = () => operation.isCurrent() && !controller.signal.aborted;
    // Capture the exact request before the first await; form edits cannot change its history.
    const request = plainData({
        form, ai: selectedAi, selection: activitySelection.value, activities: selectedActivities.value,
        distance: effectiveDistance.value,
        attempt: { id: crypto.randomUUID(), ...(retrySource.value ? { sourceAttemptId: retrySource.value.id } : {}), retry: { candidateActivityIds: candidateActivities.value.map(row => row.id), selectedActivityIds: selectedActivities.value.map(row => row.id), days: form.days, daysAISuggestion: form.daysAISuggestion, distance: form.distance, customDistance: form.customDistance } },
    });
    newAnalysis.value = '';
    try {
        const snapshot = request.form;
        await data.savePreferences({
            days: snapshot.days, daysAISuggestion: snapshot.daysAISuggestion,
            distance: snapshot.distance, customDistance: snapshot.customDistance,
            date: snapshot.date, description: snapshot.description,
            selectedDays: snapshot.selectedDays, longRunDay: snapshot.longRunDay,
            trainingProfile: snapshot.trainingProfile, trainingGoal: snapshot.trainingGoal, activitySelection: request.selection,
        });
        if (!isCurrent()) return;
        const selectedDays = snapshot.selectedDays.length > 0 ? snapshot.selectedDays : undefined;
        const res = await analyze(
            request.activities, request.selection, snapshot.description, snapshot.date,
            snapshot.daysAISuggestion ? undefined : snapshot.days,
            request.distance, selectedDays, snapshot.longRunDay || undefined, snapshot.trainingGoal, true, snapshot.trainingProfile, request.ai, request.attempt, controller.signal,
        );
        if (!isCurrent()) return;
        activeGeneration.value = null;
        if (res.error) {
            const error = res.error;
            const providerCode = error.data?.code ?? error.data?.data?.code;
            toast({
                title: "Analysis failed", description: (error.statusCode === 429 || error.status === 429) && !providerCode?.startsWith('ai_')
                    ? `Rate limit exceeded. Try again in ${error.data?.data?.retryAfterSeconds ?? error.data?.retryAfterSeconds ?? 60} seconds.`
                    : error.data?.statusMessage || error.statusMessage || error.message || 'Unknown error', variant: "error"
            });
            return;
        }
        const text = res.data?.analysis || '';
        if (!text) {
            toast({ title: "No response", description: "The AI did not return any analysis. Please try again.", variant: "error" });
            return;
        }
        newAnalysis.value = text;
        const entry = {
            id: res.data?.attemptId ?? request.attempt.id, date: new Date().toISOString(), analysis: text,
            ...(res.data?.attemptId ? { attemptId: res.data.attemptId } : {}),
            ...(res.data?.ai ? { ai: res.data.ai } : {}),
            description: snapshot.description, targetDate: snapshot.date ?? undefined,
            days: snapshot.daysAISuggestion ? undefined : snapshot.days, targetDistance: request.distance,
            selectedDays: snapshot.selectedDays, longRunDay: snapshot.longRunDay || undefined,
            trainingProfile: snapshot.trainingProfile, trainingGoal: snapshot.trainingGoal, activitySelection: request.selection,
            ...(res.data?.proposedWorkouts ? { proposedWorkouts: res.data.proposedWorkouts } : {}),
        };
        data.rememberAnalysis(entry);
        await data.saveAnalysis(entry);
        if (!isCurrent()) return;
        data.clearPendingAnalysis();
        expandedAnalysisId.value = entry.id;
        toast({ title: "Analysis complete", description: "Your training plan has been generated successfully.", variant: "success" });
        dialogOpen.value = false;
        retrySource.value = null; pinnedActivityIds.value = null;
        showAnalyses();
    } catch {
        if (!isCurrent()) return;
        if (pendingAnalysis.value) dialogOpen.value = false;
        toast({
            title: "Save failed", description: pendingAnalysis.value
                ? "The analysis was generated. Use the Retry save button."
                : "Could not save preferences to Firestore. Please try again.", variant: "error"
        });
    } finally {
        controller.signal.removeEventListener('abort', operation.finish);
        if (activeGeneration.value === controller) activeGeneration.value = null;
        operation.finish();
    }
}

</script>
