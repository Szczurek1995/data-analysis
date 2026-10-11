<template>
    <div class="container w-full max-w-none">
        <div v-if="pendingAnalysis" class="p-3 border rounded mb-4">
            <p>The analysis was generated but has not been saved to Firestore.</p>
            <Button :disabled="loading" @click="retrySave">Retry save</Button>
        </div>
        <div class="flex items-center justify-between gap-4">
            <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Analysis</h2>
            <Dialog v-model:open="dialogOpen">
                <DialogTrigger as-child>
                    <Button v-if="appStore.activities.length" variant="outline">
                        <Icon icon="radix-icons:download" class="size-6 cursor-pointer" />
                        Generate analysis
                    </Button>
                </DialogTrigger>
                <DialogContent class="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Generate analysis</DialogTitle>
                        <DialogDescription v-if="analysis.length > 0" class="m-0 p-0">
                            Data was loaded from the last analysis.
                        </DialogDescription>
                    </DialogHeader>
                    <div class="grid gap-4">
                        <div class="grid gap-3">
                            <Label for="distance">Distance</Label>
                            <div class="flex flex-wrap gap-2">
                                <Button v-for="preset in DISTANCE_PRESETS" :key="preset.value"
                                    :variant="form.distance === preset.value ? 'default' : 'outline'" size="sm"
                                    type="button" :disabled="loading" class="text-xs"
                                    @click="form.distance = preset.value; form.customDistance = ''">
                                    {{ preset.label }}
                                </Button>
                                <Button :variant="form.distance === 'custom' ? 'default' : 'outline'" size="sm"
                                    type="button" :disabled="loading" class="text-xs" @click="form.distance = 'custom'">
                                    Custom
                                </Button>
                            </div>
                            <Input v-if="form.distance === 'custom'" id="customDistance" v-model="form.customDistance"
                                type="text" name="customDistance" placeholder="e.g. 15km, 30km" :disabled="loading"
                                class="mt-1" />
                        </div>
                        <div class="grid gap-3">
                            <Label for="days">Days a week</Label>
                            <Input id="days" v-model="form.days" type="number" name="days" default-value="1" :max="7"
                                :min="1" :disabled="form.daysAISuggestion || loading" />
                        </div>
                        <div class="grid gap-3">
                            <div class="flex items-start gap-3">
                                <Checkbox id="daysAISuggestion" v-model="form.daysAISuggestion" :default-value="false"
                                    :disabled="loading" />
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
                                <Button v-for="day in WEEKDAYS" :key="day.value"
                                    :variant="form.selectedDays.includes(day.value) ? 'default' : 'outline'" size="sm"
                                    type="button" :disabled="loading" class="text-xs px-2.5"
                                    @click="toggleDay(day.value)">
                                    {{ day.short }}
                                </Button>
                            </div>
                        </div>
                        <div v-if="form.selectedDays.length > 0" class="grid gap-3">
                            <Label>Long run day</Label>
                            <div class="flex flex-wrap gap-2">
                                <Button v-for="day in WEEKDAYS.filter(d => form.selectedDays.includes(d.value))"
                                    :key="day.value" :variant="form.longRunDay === day.value ? 'default' : 'outline'"
                                    size="sm" type="button" :disabled="loading" class="text-xs px-2.5"
                                    @click="form.longRunDay = form.longRunDay === day.value ? null : day.value">
                                    {{ day.short }}
                                </Button>
                            </div>
                        </div>
                        <div class="grid gap-3">
                            <Label>Training goal</Label>
                            <div class="flex flex-wrap gap-2">
                                <Button v-for="goal in TRAINING_GOALS" :key="goal.value"
                                    :variant="form.trainingGoal === goal.value ? 'default' : 'outline'" size="sm"
                                    type="button" :disabled="loading" class="text-xs"
                                    @click="form.trainingGoal = goal.value">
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
                                    <Calendar :model-value="form.date ?? undefined"
                                        :default-placeholder="defaultPlaceholder" layout="month-and-year" initial-focus
                                        :min-value="defaultPlaceholder" :week-starts-on="1"
                                        @update:model-value="(value) => { form.date = value instanceof CalendarDate ? value : null }" />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div class="grid gap-3">
                            <Label for="description">
                                Description / Instructions for analysis
                            </Label>
                            <Textarea id="description" v-model="form.description"
                                placeholder="Enter instructions for activity analysis..." :disabled="loading" />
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
                        <Button type="submit"
                            :disabled="loading || !data.ready.value || !!pendingAnalysis || !effectiveDistance || !form.date"
                            @click="runAnalyze">
                            <Spinner v-if="loading" />
                            <Icon v-else icon="radix-icons:download" class="size-6 cursor-pointer" />
                            Generate
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>

        <div v-if="analysis.length > 0" class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-3">
                <Checkbox id="selectAll" :model-value="analysis.length > 0 && selectedIds.length === analysis.length"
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
            <Accordion v-if="analysis.length > 0" type="single" collapsible
                :default-value="analysis[0]?.id ?? undefined">
                <template v-for="(element, index) in analysis" :key="element.id ?? `legacy-${index}`">
                    <AccordionItem :value="element.id ?? `legacy-${index}`"
                        class="bg-white dark:bg-transparent pl-4 pr-4 dark:border-white/10"
                        :class="{ 'border-b-0': index + 1 === analysis.length }">
                        <AccordionTrigger>
                            <div class="flex items-center gap-3 w-full">
                                <Checkbox :model-value="!!element.id && selectedIds.includes(element.id)"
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
                                    Days a week: {{ element.days }}
                                </template>

                                <template v-if="element.description">
                                    Description: {{ element.description }}
                                </template>
                            </div>

                            <ClientOnly>
                                <div v-if="element.analysis" lang="pl"
                                    class="border-t dark:border-white/10 mt-5 analysis pt-5"
                                    v-html="sanitizeHtml(element.analysis)" />
                            </ClientOnly>

                            <div class="border-t dark:border-white/10 mt-5 pt-3 flex justify-end">
                                <Button v-if="element.id" type="button" variant="ghost" size="sm"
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
import Calendar from '@/components/ui/calendar/Calendar.vue'
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover'

const appStore = useAppStore();
const data = useFirestoreData();
const { analyze } = useAnalyze();
const { toast } = useToast();

const newAnalysis = defineModel<string>('newAnalysis', { default: '' });

definePageMeta({
    layout: 'default'
})
const defaultPlaceholder = today(getLocalTimeZone())
const df = new DateFormatter('en-GB', {
    dateStyle: 'full',
})
const loading = ref(false);
const analysis = data.analyses;
const pendingAnalysis = ref<AnalysisEntry | null>(null);
const dialogOpen = ref(false);

const form = shallowRef<{
    days: number;
    daysAISuggestion: boolean;
    distance: string;
    customDistance: string;
    date: CalendarDate | null;
    description: string;
    selectedDays: Weekday[];
    longRunDay: Weekday | null;
    trainingGoal: TrainingGoal;
}>(shallowReactive({
    days: 3,
    daysAISuggestion: false,
    distance: "42.2km",
    customDistance: "",
    date: defaultPlaceholder,
    description: "",
    selectedDays: [],
    longRunDay: null,
    trainingGoal: "race",
}));

let restoredPreferences = false;
watch([data.ready, data.preferences, analysis], () => {
    if (!data.ready.value || restoredPreferences) return;
    restoredPreferences = true;
    if (data.preferences.value) {
        const saved = data.preferences.value;
        form.value = { ...saved, date: saved.date ? new CalendarDate(saved.date.year, saved.date.month, saved.date.day) : null };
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
}, { immediate: true });

const effectiveDistance = computed(() => {
    if (form.value.distance === 'custom') {
        return form.value.customDistance || '';
    }
    return form.value.distance;
});

function toggleDay(day: Weekday) {
    const idx = form.value.selectedDays.indexOf(day);
    if (idx === -1) {
        form.value.selectedDays = [...form.value.selectedDays, day];
    } else {
        form.value.selectedDays = form.value.selectedDays.filter((value) => value !== day);
        if (form.value.longRunDay === day) {
            form.value.longRunDay = null;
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
    if (!pendingAnalysis.value) return;
    loading.value = true;
    try {
        await data.saveAnalysis(pendingAnalysis.value);
        pendingAnalysis.value = null;
        dialogOpen.value = false;
        toast({ title: "Analiza zapisana", variant: "success" });
    } catch {
        toast({ title: "Save failed", description: "The analysis is still available. Please retry saving it.", variant: "error" });
    } finally { loading.value = false; }
}

const runAnalyze = async () => {
    if (!data.ready.value || pendingAnalysis.value) return;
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

    try {
        await data.savePreferences({ ...form.value });
        const selectedDays = form.value.selectedDays.length > 0 ? form.value.selectedDays : undefined;
        const trainingDays = selectedDays?.length ?? (form.value.days > 7 || form.value.days < 1 ? 3 : form.value.days);
        const res = await analyze(
            appStore.activities,
            form.value.description,
            form.value.date,
            form.value.daysAISuggestion ? undefined : trainingDays,
            effectiveDistance.value,
            selectedDays,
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

                pendingAnalysis.value = {
                    id: crypto.randomUUID(),
                    date: new Date().toISOString(),
                    analysis: text,
                    description: form.value.description,
                    targetDate: form.value.date ?? undefined,
                    days: form.value.days,
                    targetDistance: effectiveDistance.value,
                    selectedDays: form.value.selectedDays,
                    longRunDay: form.value.longRunDay || undefined,
                    trainingGoal: form.value.trainingGoal,
                };
                await data.saveAnalysis(pendingAnalysis.value);
                pendingAnalysis.value = null;

                toast({
                    title: "Analysis complete",
                    description: "Your training plan has been generated successfully.",
                    variant: "success",
                });

                dialogOpen.value = false;
            }
        }

    } catch {
        toast({ title: "Save failed", description: pendingAnalysis.value ? "The analysis was generated. Use the Retry save button." : "Could not save preferences to Firestore. Please try again.", variant: "error" });
    } finally { loading.value = false; }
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
