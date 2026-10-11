<template>
    <div class="container w-full max-w-none">
        <div v-if="pendingAnalysis" class="p-3 border rounded mb-4">
            <p>The analysis was generated but has not been saved to Firestore.</p>
            <Button :disabled="loading || !data.ready.value" @click="retrySave">Retry save</Button>
        </div>
        <div class="flex items-center justify-between gap-4">
            <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Analysis</h2>
            <AnalysisGenerateDialog
                v-model:open="dialogOpen" :form="form" :loading="loading"
                :has-activities="appStore.activities.length > 0" :has-history="analysis.length > 0"
                :selected-count="selectedActivities.length"
                :can-edit-activities="!!activitySelection && !criteriaChangeOpen && candidateActivities.length > 0 && candidateActivities.length <= 100"
                :activity-selection-error="activitySelectionError" :criteria-change-open="criteriaChangeOpen"
                :can-generate="data.ready.value && !pendingAnalysis && !!effectiveDistance && !!form.date && canAnalyzeActivities"
                :new-analysis="newAnalysis" @update:form="Object.assign(form, $event)" @toggle-day="toggleDay"
                @edit-activities="openActivityEditor" @keep-criteria="keepCurrentCriteria"
                @overwrite-criteria="overwriteActivityEdits" @generate="runAnalyze" />
            <ActivityListEditorDialog
                v-model:open="editActivitiesOpen" :activities="candidateActivities"
                :excluded-ids="draftExcludedActivityIds" @update:excluded-ids="draftExcludedActivityIds = $event"
                @apply="applyActivityEdits" />

        </div>

        <div v-if="analysis.length > 0" class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-3">
                <Checkbox
                    id="selectAll" :model-value="analysis.length > 0 && selectedIds.length === analysis.length"
                    @update:model-value="toggleSelectAll" />
                <Label for="selectAll" class="text-sm text-muted-foreground cursor-pointer">
                    Select all ({{ selectedIds.length }}/{{ analysis.length }})
                </Label>
            </div>
            <Button v-if="selectedIds.length > 0" variant="destructive" size="sm" @click="deleteSelected">
                <Icon icon="radix-icons:trash" class="size-4 mr-1" />
                Delete{{ selectedIds.length > 1 ? ` (${selectedIds.length})` : '' }}
            </Button>
        </div>

        <div class="rounded-2xl border border-white/10 bg-white/5 shadow-md backdrop-blur-sm overflow-hidden">
            <Accordion
                v-if="analysis.length > 0" type="single" collapsible
                :default-value="analysis[0]?.id ?? undefined">
                <template v-for="(element, index) in analysis" :key="element.id ?? `legacy-${index}`">
                    <AccordionItem
                        :value="element.id ?? `legacy-${index}`"
                        class="bg-white dark:bg-transparent pl-4 pr-4 dark:border-white/10"
                        :class="{ 'border-b-0': index + 1 === analysis.length }">
                        <AccordionTrigger>
                            <div class="flex items-center gap-3 w-full">
                                <Checkbox
                                    :model-value="!!element.id && selectedIds.includes(element.id)"
                                    @update:model-value="(val: boolean | 'indeterminate') => { if (element.id) toggleSelection(element.id, val) }"
                                    @click.stop />
                                <p class="text-xl font-semibold tracking-tight dark:text-white md:text-2xl m-0 p-0">
                                    {{ new Date(element.date).toLocaleString('en-GB') }}
                                </p>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent>
                            <div>
                                <template v-if="element.targetDate && element.targetDate.day">
                                    Competition date: {{ `${element.targetDate.day + '/' + element.targetDate.month +
                                        '/' +
                                        element.targetDate.year}` }}<br>
                                </template>

                                <template v-if="element.targetDistance">
                                    Distance: {{ element.targetDistance }} km<br>
                                </template>

                                <template v-if="element.days">
                                    Days a week: {{ element.days }}<br>
                                </template>

                                <template v-if="element.activitySelection">
                                    Activities analyzed:
                                    <template v-if="element.activitySelection.mode === 'latest'">
                                        Latest {{ element.activitySelection.limit }}
                                    </template>
                                    <template v-else>
                                        {{ new Date(element.activitySelection.startAt).toLocaleDateString('en-GB') }} –
                                        {{ new Date(element.activitySelection.endAt).toLocaleDateString('en-GB') }}
                                    </template><br>
                                </template>
                                <template v-if="element.description">
                                    Description: {{ element.description }}
                                </template>
                            </div>

                            <ClientOnly>
                                <div
                                    v-if="element.analysis" lang="pl"
                                    class="border-t dark:border-white/10 mt-5 analysis pt-5"
                                    v-html="sanitizeHtml(element.analysis)" />
                            </ClientOnly>

                            <div class="border-t dark:border-white/10 mt-5 pt-3 flex justify-end">
                                <Button
                                    v-if="element.id" type="button" variant="ghost" size="sm"
                                    class="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                                    @click="deleteSingle(element.id)">
                                    <Icon icon="radix-icons:trash" class="size-4 mr-1" />
                                    Delete
                                </Button>
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                </template>
            </Accordion>
            <div v-else class="p-5">
                <p>
                    No analysis
                </p>
            </div>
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

import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Icon } from '@iconify/vue'
import { Button } from '@/components/ui/button'
import type { ActivityModel, ActivitySelection, Weekday } from "../utils/types/types";

import { DISTANCE_PRESETS } from "../utils/types/types";
import { sanitizeHtml } from "../utils/sanitize-html";
import { useAppStore } from '~/utils/stores/app';
import { useToast } from '~/composables/useToast';
import { today, getLocalTimeZone, CalendarDate } from '@internationalized/date'
import type { AnalysisForm } from '~/utils/types/analysis-form';
import { plainData } from "~/utils/firestore-data";
import { toLocalBoundary, toLocalDate } from '~/utils/activity-dates';

const appStore = useAppStore();
const data = useFirestoreData();
const { analyze } = useAnalyze();
const { toast } = useToast();

const newAnalysis = defineModel<string>('newAnalysis', { default: '' });

definePageMeta({
    layout: 'default'
})
const defaultPlaceholder = today(getLocalTimeZone())
const loading = data.analysisBusy;
const analysis = data.analyses;
const pendingAnalysis = data.pendingAnalysis;
const dialogOpen = ref(false);
const editActivitiesOpen = ref(false);
const criteriaChangeOpen = ref(false);
const excludedActivityIds = ref<number[]>([]);
const draftExcludedActivityIds = ref<number[]>([]);
const acceptedSelection = ref<ActivitySelection | null>(null);

const form = shallowReactive<AnalysisForm>({
    days: 3,
    daysAISuggestion: false,
    distance: "42.2km",
    customDistance: "",
    date: defaultPlaceholder,
    description: "",
    selectedDays: [],
    longRunDay: null,
    trainingGoal: "race",
    activitySelectionMode: "latest",
    activityLimit: 30,
    activityRangeStart: "",
    activityRangeEnd: "",
});

let restoredPreferences = false;
watch([data.ready, data.preferences, analysis], () => {
    if (!data.ready.value || restoredPreferences) return;
    restoredPreferences = true;
    if (data.preferences.value) {
        const saved = data.preferences.value;
        Object.assign(form, saved, { date: saved.date ? new CalendarDate(saved.date.year, saved.date.month, saved.date.day) : null });
        restoreActivitySelection(saved.activitySelection);
        return;
    }

    const firstAnalysis = analysis.value?.[0];
    if (!firstAnalysis) return;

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
    if (firstAnalysis.selectedDays) form.selectedDays = firstAnalysis.selectedDays;
    if (firstAnalysis.longRunDay) form.longRunDay = firstAnalysis.longRunDay;
    if (firstAnalysis.trainingGoal) form.trainingGoal = firstAnalysis.trainingGoal;
    restoreActivitySelection(firstAnalysis.activitySelection);
}, { immediate: true });

const effectiveDistance = computed(() => {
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
const canAnalyzeActivities = computed(() => !activitySelectionError.value && !criteriaChangeOpen.value);

function openActivityEditor() {
    draftExcludedActivityIds.value = excludedActivityIds.value.filter((id) => candidateActivities.value.some((activity) => activity.id === id));
    editActivitiesOpen.value = true;
}


function applyActivityEdits() {
    excludedActivityIds.value = [...draftExcludedActivityIds.value];
    editActivitiesOpen.value = false;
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
    if (excludedActivityIds.value.length === 0) {
        acceptedSelection.value = selection;
        return;
    }
    criteriaChangeOpen.value = true;
}, { immediate: true });

function overwriteActivityEdits() {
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

async function deleteSingle(id: string) {
    await removeEntries([id]);
}

async function deleteSelected() {
    await removeEntries([...selectedIds.value]);
}

async function removeEntries(ids: string[]) {
    try {
        await data.deleteAnalyses(ids);
        selectedIds.value = selectedIds.value.filter((id) => !ids.includes(id));
        toast({ title: "Analyses deleted", variant: "success" });
    } catch {
        toast({ title: "Deletion failed", description: "Could not delete the analyses. Please try again.", variant: "error" });
    }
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
        dialogOpen.value = false;
        toast({ title: "Analysis saved", variant: "success" });
    } catch {
        if (operation.isCurrent()) toast({ title: "Save failed", description: "The analysis is still available. Please retry saving it.", variant: "error" });
    } finally { operation.finish(); }
}

const runAnalyze = async () => {
    if (!data.ready.value || pendingAnalysis.value || !canAnalyzeActivities.value || !activitySelection.value) return;
    const operation = data.beginAnalysis();
    if (!operation) return;
    // Capture the exact request before the first await; form edits cannot change its history.
    const request = plainData({
        form, selection: activitySelection.value, activities: selectedActivities.value,
        distance: effectiveDistance.value,
    });
    newAnalysis.value = '';
    try {
        const snapshot = request.form;
        await data.savePreferences({
            days: snapshot.days, daysAISuggestion: snapshot.daysAISuggestion,
            distance: snapshot.distance, customDistance: snapshot.customDistance,
            date: snapshot.date, description: snapshot.description,
            selectedDays: snapshot.selectedDays, longRunDay: snapshot.longRunDay,
            trainingGoal: snapshot.trainingGoal, activitySelection: request.selection,
        });
        if (!operation.isCurrent()) return;
        const selectedDays = snapshot.selectedDays.length > 0 ? snapshot.selectedDays : undefined;
        const trainingDays = selectedDays?.length ?? snapshot.days;
        const res = await analyze(
            request.activities, request.selection, snapshot.description, snapshot.date,
            snapshot.daysAISuggestion ? undefined : trainingDays,
            request.distance, selectedDays, snapshot.longRunDay || undefined, snapshot.trainingGoal,
        );
        if (!operation.isCurrent()) return;
        if (res.error) {
            const error = res.error;
            toast({
                title: "Analysis failed", description: error.statusCode === 429 || error.status === 429
                    ? 'Rate limit exceeded. Please try again in a moment.'
                    : error.statusMessage || error.message || 'Unknown error', variant: "error"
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
            id: crypto.randomUUID(), date: new Date().toISOString(), analysis: text,
            description: snapshot.description, targetDate: snapshot.date ?? undefined,
            days: snapshot.daysAISuggestion ? undefined : trainingDays, targetDistance: request.distance,
            selectedDays: snapshot.selectedDays, longRunDay: snapshot.longRunDay || undefined,
            trainingGoal: snapshot.trainingGoal, activitySelection: request.selection,
        };
        data.rememberAnalysis(entry);
        await data.saveAnalysis(entry);
        if (!operation.isCurrent()) return;
        data.clearPendingAnalysis();
        toast({ title: "Analysis complete", description: "Your training plan has been generated successfully.", variant: "success" });
        dialogOpen.value = false;
    } catch {
        if (operation.isCurrent()) toast({
            title: "Save failed", description: pendingAnalysis.value
                ? "The analysis was generated. Use the Retry save button."
                : "Could not save preferences to Firestore. Please try again.", variant: "error"
        });
    } finally { operation.finish(); }
}

</script>

<style scoped>
h3 {
    margin: 0;
}
</style>
<style>
.dark .analysis {

    .bg-white,
    .bg-gray-100 {
        background-color: #141414;
    }

    ul {
        margin-bottom: 15px;

        li {
            margin-bottom: 5px;
        }
    }
}
</style>
