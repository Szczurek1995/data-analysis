<template>
    <div class="container w-full max-w-none">
        <div class="flex items-center justify-between gap-4">
            <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Analysis</h2>
            <Dialog v-model:open="dialogOpen">
                <DialogTrigger as-child>
                    <Button variant="outline" v-if="appStore.activities.length">
                        <Icon icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
                        Generate analysis
                    </Button>
                </DialogTrigger>
                <DialogContent class="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Generate analysis</DialogTitle>
                        <DialogDescription class="m-0 p-0" v-if="analysis.length > 0">
                            Data was loaded from the last analysis.
                        </DialogDescription>
                    </DialogHeader>
                    <div class="grid gap-4">
                        <div class="grid gap-3">
                            <Label for="distance">Distance</Label>
                            <div class="flex flex-wrap gap-2">
                                <Button
                                    v-for="preset in DISTANCE_PRESETS"
                                    :key="preset.value"
                                    :variant="form.distance === preset.value ? 'default' : 'outline'"
                                    size="sm"
                                    type="button"
                                    :disabled="loading"
                                    @click="form.distance = preset.value; form.customDistance = ''"
                                    class="text-xs"
                                >
                                    {{ preset.label }}
                                </Button>
                                <Button
                                    :variant="form.distance === 'custom' ? 'default' : 'outline'"
                                    size="sm"
                                    type="button"
                                    :disabled="loading"
                                    @click="form.distance = 'custom'"
                                    class="text-xs"
                                >
                                    Custom
                                </Button>
                            </div>
                            <Input
                                v-if="form.distance === 'custom'"
                                id="customDistance"
                                type="text"
                                name="customDistance"
                                placeholder="e.g. 15km, 30km"
                                v-model="form.customDistance"
                                :disabled="loading"
                                class="mt-1"
                            />
                        </div>
                        <div class="grid gap-3">
                            <Label for="days">Days a week</Label>
                            <Input id="days" type="number" name="days" default-value="1" v-model="form.days" :max="7"
                                :min="1" :disabled="form.daysAISuggestion || loading" />
                        </div>
                        <div class="grid gap-3">
                            <div class="flex items-start gap-3">
                                <Checkbox id="daysAISuggestion" :default-value="false"
                                    v-model="form.daysAISuggestion" :disabled="loading"/>
                                <div class="grid">
                                    <Label for="daysAISuggestion">Days a week - AI Suggestion</Label>
                                    <p class="text-muted-foreground text-sm mt-1">
                                        AI will adjust the number of days based on your activities.
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div class="grid gap-3">
                            <Label>Training days</Label>
                            <p class="text-muted-foreground text-xs -mt-1">Select which days you want to train</p>
                            <div class="flex flex-wrap gap-2">
                                <Button
                                    v-for="day in WEEKDAYS"
                                    :key="day.value"
                                    :variant="form.selectedDays.includes(day.value) ? 'default' : 'outline'"
                                    size="sm"
                                    type="button"
                                    :disabled="loading"
                                    @click="toggleDay(day.value)"
                                    class="text-xs px-2.5"
                                >
                                    {{ day.short }}
                                </Button>
                            </div>
                        </div>
                        <div class="grid gap-3" v-if="form.selectedDays.length > 0">
                            <Label>Long run day</Label>
                            <div class="flex flex-wrap gap-2">
                                <Button
                                    v-for="day in WEEKDAYS.filter(d => form.selectedDays.includes(d.value))"
                                    :key="day.value"
                                    :variant="form.longRunDay === day.value ? 'default' : 'outline'"
                                    size="sm"
                                    type="button"
                                    :disabled="loading"
                                    @click="form.longRunDay = form.longRunDay === day.value ? null : day.value"
                                    class="text-xs px-2.5"
                                >
                                    {{ day.short }}
                                </Button>
                            </div>
                        </div>
                        <div class="grid gap-3">
                            <Label>Training goal</Label>
                            <div class="flex flex-wrap gap-2">
                                <Button
                                    v-for="goal in TRAINING_GOALS"
                                    :key="goal.value"
                                    :variant="form.trainingGoal === goal.value ? 'default' : 'outline'"
                                    size="sm"
                                    type="button"
                                    :disabled="loading"
                                    @click="form.trainingGoal = goal.value"
                                    class="text-xs"
                                >
                                    {{ goal.label }}
                                </Button>
                            </div>
                        </div>
                        <div class="grid gap-3">
                            <Label for="date">
                                Competition date
                            </Label>
                            <Popover>
                                <PopoverTrigger as-child>
                                    <Button variant="outline"
                                        :class="cn('w-[240px] justify-start text-left font-normal', !form.date && 'text-muted-foreground')"
                                        :disabled="loading">
                                        <CalendarIcon />
                                        {{ form.date ? df.format(form.date.toDate(getLocalTimeZone())) : "Pick a date"
                                        }}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent class="w-auto p-0" align="start">
                                    <Calendar v-model="form.date" :default-placeholder="defaultPlaceholder"
                                        layout="month-and-year" initial-focus :min-value="defaultPlaceholder"
                                        :weekStartsOn="1"/>
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div class="grid gap-3">
                            <Label for="description">
                                Description / Instructions for analysis
                            </Label>
                            <Textarea id="description" placeholder="Enter instructions for activity analysis..."
                                v-model="form.description" :disabled="loading" />
                        </div>

                        <div>
                            {{ newAnalysis }}
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose as-child>
                            <Button variant="outline" :disabled="loading">
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button type="submit" :disabled="loading || !effectiveDistance || !form.date" @click="runAnalyze">
                            <Spinner v-if="loading" />
                            <Icon v-else icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
                            Generate
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>

        <div v-if="analysis.length > 0" class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-3">
                <Checkbox
                    id="selectAll"
                    :model-value="analysis.length > 0 && selectedIds.length === analysis.length"
                    @update:model-value="toggleSelectAll"
                />
                <Label for="selectAll" class="text-sm text-muted-foreground cursor-pointer">
                    Select all ({{ selectedIds.length }}/{{ analysis.length }})
                </Label>
            </div>
            <Button
                v-if="selectedIds.length > 0"
                variant="destructive"
                size="sm"
                @click="deleteSelected"
            >
                <Icon icon="radix-icons:trash" class="size-4 mr-1" />
                Delete{{ selectedIds.length > 1 ? ` (${selectedIds.length})` : '' }}
            </Button>
        </div>

        <div class="rounded-2xl border border-white/10 bg-white/5 shadow-md backdrop-blur-sm overflow-hidden">
            <Accordion type="single" collapsible v-if="analysis.length > 0" :default-value="analysis[0]?.id ?? undefined">
                <template v-for="(element, index) in analysis" :key="element.id ?? `legacy-${index}`">
                    <AccordionItem :value="element.id ?? `legacy-${index}`"
                        class="bg-white dark:bg-transparent pl-4 pr-4 dark:border-white/10"
                        :class="{ 'border-b-0': index + 1 === analysis.length }">
                        <AccordionTrigger>
                            <div class="flex items-center gap-3 w-full">
                                <Checkbox
                                    :model-value="!!element.id && selectedIds.includes(element.id)"
                                    @update:model-value="(val: boolean | 'indeterminate') => { if (element.id) toggleSelection(element.id, val) }"
                                    @click.stop
                                />
                                <p class="text-xl font-semibold tracking-tight dark:text-white md:text-2xl m-0 p-0">
                                    {{ new Date(element.date).toLocaleString() }}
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
                                    Days a week: {{ element.days }}
                                </template>

                                <template v-if="element.description">
                                    Description: {{ element.description }}
                                </template>
                            </div>

                            <div v-html="sanitizeHtml(element.analysis)" v-if="element.analysis"
                                class="border-t dark:border-white/10 mt-5 analysis pt-5">
                            </div>

                            <div class="border-t dark:border-white/10 mt-5 pt-3 flex justify-end">
                                <Button
                                    v-if="element.id"
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    class="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                                    @click="deleteSingle(element.id)"
                                >
                                    <Icon icon="radix-icons:trash" class="size-4 mr-1" />
                                    Delete
                                </Button>
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                </template>
            </Accordion>
            <div class="p-5" v-else>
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

import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { Spinner } from '@/components/ui/spinner'
import { Icon } from '@iconify/vue'
import { Button } from '@/components/ui/button'
import type { AnalysisEntry, Weekday, TrainingGoal } from "../utils/types/types";
import { WEEKDAYS, TRAINING_GOALS, DISTANCE_PRESETS } from "../utils/types/types";
import { sanitizeHtml } from "../utils/sanitize-html";
import { useAppStore } from '~/utils/stores/app';
import { useToast } from '~/composables/useToast';
import { DateFormatter, getLocalTimeZone, today, CalendarDate } from '@internationalized/date'
import { CalendarIcon } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import { Calendar } from '@/components/ui/calendar'
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover'

const appStore = useAppStore();
const { analyze } = useAnalyze();
const { toast } = useToast();

const newAnalysis = defineModel<string>('newAnalysis', { default: '' });

definePageMeta({
    layout: 'default'
})
const defaultPlaceholder = today(getLocalTimeZone())
const df = new DateFormatter('en-US', {
    dateStyle: 'full',
})
const loading = ref(false);
const analysis = ref<AnalysisEntry[]>([]);
const dialogOpen = ref(false);

const form = ref<{
    days: number;
    daysAISuggestion: boolean;
    distance: string;
    customDistance: string;
    date: CalendarDate | null;
    description: string;
    selectedDays: Weekday[];
    longRunDay: Weekday | null;
    trainingGoal: TrainingGoal;
}>({
    days: 3,
    daysAISuggestion: false,
    distance: "42.2km",
    customDistance: "",
    date: defaultPlaceholder,
    description: "",
    selectedDays: [],
    longRunDay: null,
    trainingGoal: "race",
});

onMounted(() => {
    getAnalysisHistory();

    const firstAnalysis = analysis.value?.[0];
    if (!firstAnalysis) return;

    const {
        days,
        targetDistance,
        targetDate,
        description
    } = firstAnalysis;

    if (days) form.value.days = days;
    if (targetDistance) {
        const isPreset = DISTANCE_PRESETS.some(p => p.value === targetDistance);
        if (isPreset) {
            form.value.distance = targetDistance;
        } else {
            form.value.distance = 'custom';
            form.value.customDistance = targetDistance;
        }
    }
    if (targetDate) form.value.date = new CalendarDate(targetDate.year, targetDate.month, targetDate.day);
    if (description) form.value.description = description;
    if (firstAnalysis.selectedDays) form.value.selectedDays = firstAnalysis.selectedDays;
    if (firstAnalysis.longRunDay) form.value.longRunDay = firstAnalysis.longRunDay;
    if (firstAnalysis.trainingGoal) form.value.trainingGoal = firstAnalysis.trainingGoal;
});

const effectiveDistance = computed(() => {
    if (form.value.distance === 'custom') {
        return form.value.customDistance || '';
    }
    return form.value.distance;
});

function toggleDay(day: Weekday) {
    const idx = form.value.selectedDays.indexOf(day);
    if (idx === -1) {
        form.value.selectedDays.push(day);
    } else {
        form.value.selectedDays.splice(idx, 1);
        if (form.value.longRunDay === day) {
            form.value.longRunDay = null;
        }
    }
}

function ensureAnalysisIds(entries: AnalysisEntry[]): { list: AnalysisEntry[]; changed: boolean } {
    let changed = false;
    const list = entries.map((e) => {
        if (e.id) return e;
        changed = true;
        return { ...e, id: crypto.randomUUID() };
    });
    return { list, changed };
}

function getAnalysisHistory() {
    const raw = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]");
    if (!Array.isArray(raw)) {
        analysis.value = [];
        return;
    }
    const { list, changed } = ensureAnalysisIds(raw);
    if (changed) {
        localStorage.setItem("strava_analysis_history", JSON.stringify(list));
    }
    analysis.value = list;
}

function saveAnalysis(entry: AnalysisEntry) {
    const history: AnalysisEntry[] = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]");
    const withId: AnalysisEntry = { ...entry, id: entry.id ?? crypto.randomUUID() };
    history.unshift(withId);
    localStorage.setItem("strava_analysis_history", JSON.stringify(history));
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

function deleteSingle(id: string) {
    const history: AnalysisEntry[] = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]");
    const next = history.filter((e) => e.id !== id);
    localStorage.setItem("strava_analysis_history", JSON.stringify(next));
    selectedIds.value = selectedIds.value.filter((i) => i !== id);
    getAnalysisHistory();

    toast({
        title: "Analysis deleted",
        description: "The analysis entry has been removed.",
        variant: "success",
    });
}

function deleteSelected() {
    if (selectedIds.value.length === 0) return;

    const remove = new Set(selectedIds.value);
    const history: AnalysisEntry[] = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]");
    const next = history.filter((e) => !(e.id && remove.has(e.id)));

    localStorage.setItem("strava_analysis_history", JSON.stringify(next));

    const count = selectedIds.value.length;
    selectedIds.value = [];
    getAnalysisHistory();

    toast({
        title: `${count} ${count === 1 ? "analysis" : "analyses"} deleted`,
        description: "Selected entries have been removed.",
        variant: "success",
    });
}

const runAnalyze = async () => {
    if (!appStore.activities.length) {
        toast({
            title: "No activities",
            description: "Download activities from Strava before running analysis.",
            variant: "error",
        });
        return;
    }

    loading.value = true;
    newAnalysis.value = '';

    const res = await analyze(
        appStore.activities,
        form.value.description,
        form.value.date,
        form.value.daysAISuggestion ? 0 : form.value.days > 7 || form.value.days < 1 ? 3 : form.value.days,
        effectiveDistance.value,
        form.value.selectedDays.length > 0 ? form.value.selectedDays : undefined,
        form.value.longRunDay || undefined,
        form.value.trainingGoal
    )

    if (res.error) {
        const error = res.error;
        let errorMsg = error.statusMessage || error.message || 'Unknown error';

        if (error.statusCode === 429 || error.status === 429) {
            errorMsg = 'Rate limit exceeded. Please try again in a moment.';
        }

        toast({
            title: "Analysis failed",
            description: errorMsg,
            variant: "error",
        });

        newAnalysis.value = '';
    } else {
        const text = res.data?.analysis || '';

        if (!text) {
            toast({
                title: "No response",
                description: "The AI did not return any analysis. Please try again.",
                variant: "error",
            });
        } else {
            newAnalysis.value = text;

            saveAnalysis({
                date: new Date().toISOString(),
                analysis: text,
                description: form.value.description,
                targetDate: form.value.date,
                days: form.value.days,
                targetDistance: effectiveDistance.value,
                selectedDays: form.value.selectedDays,
                longRunDay: form.value.longRunDay || undefined,
                trainingGoal: form.value.trainingGoal,
            });

            toast({
                title: "Analysis complete",
                description: "Your training plan has been generated successfully.",
                variant: "success",
            });

            dialogOpen.value = false;
            getAnalysisHistory();
        }
    }

    loading.value = false;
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