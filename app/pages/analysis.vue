<template>
    <div class="container">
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
                    </DialogHeader>
                    <div class="grid gap-4">
                        <div class="grid gap-3">
                            <Label for="distance">Distance</Label>
                            <Input id="distance" type="text" name="distance" default-value="1"
                                v-model="form.distance" />
                        </div>
                        <div class="grid gap-3">
                            <Label for="days">Days a week</Label>
                            <Input id="days" type="number" name="days" default-value="1" v-model="form.days" :max="7"
                                :min="1" :disabled="form.daysAISuggestion" />
                        </div>
                        <div class="grid gap-3">
                            <div class="flex items-start gap-3">
                                <Checkbox id="daysAISuggestion" :default-value="false"
                                    v-model="form.daysAISuggestion" />
                                <div class="grid">
                                    <Label for="daysAISuggestion">Days a week - AI Suggestion</Label>
                                    <p class="text-muted-foreground text-sm mt-1">
                                        AI will adjust the number of days based on your activities.
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div class="grid gap-3">
                            <Label for="date">
                                Competition date
                            </Label>
                            <input
                                class="appearance-none block w-full text-black border rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white dark:bg-black dark:text-white"
                                id="date" type="date" v-model="form.date" :disabled="loading">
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
                        <Button type="submit" :disabled="loading || form.distance <= 0 || !form.date"
                            @click="runAnalyze">
                            <Spinner v-if="loading" />
                            <Icon v-else icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
                            Generate
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>

        <div class="rounded-2xl border border-white/10 bg-white/5 pl-4 pr-4 shadow-md backdrop-blur mb-5">
            <Accordion type="single" collapsible v-if="analysis.length > 0" default-value="item-0">
                <template v-for="(element, index) in analysis" :key="element.date">
                    <AccordionItem :value="`item-${index}`">
                        <AccordionTrigger>
                            <p class="text-xl font-semibold tracking-tight dark:text-white md:text-2xl m-0 p-0">
                                {{ new Date(element.date).toLocaleString() }}
                            </p>
                        </AccordionTrigger>
                        <AccordionContent>
                            <template v-if="element.targetDate">
                                Competition date: {{ element.targetDate }}<br>
                            </template>

                            <template v-if="element.targetDistance">
                                Distance: {{ element.targetDistance }} km<br>
                            </template>

                            <template v-if="element.description">
                                Description: {{ element.description }}
                            </template>

                            <template v-if="element.analysis">
                                <div v-html="element.analysis" class="border-t mt-5"></div>
                            </template>
                        </AccordionContent>
                    </AccordionItem>
                </template>
            </Accordion>
            <div v-else>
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
import type { AnalysisEntry } from "../utils/types/types";
import { useAppStore } from '~/utils/stores/app';

const appStore = useAppStore();
const { analyze } = useAnalyze();

const newAnalysis = defineModel<string>('newAnalysis', { default: '' });

definePageMeta({
    layout: 'default'
})

const loading = ref(false);
const analysis = ref<AnalysisEntry[]>([]);
const dialogOpen = ref(false);

const form = ref({
    days: 3,
    daysAISuggestion: false,
    distance: 0,
    date: undefined,
    description: ''
});

onMounted(() => {
    getAnalysisHistory();
})

function getAnalysisHistory() {
    analysis.value = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]")
}

function saveAnalysis(entry: AnalysisEntry) {
    const history = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]");

    history.unshift(entry);

    localStorage.setItem("strava_analysis_history", JSON.stringify(history));
}

const runAnalyze = async () => {
    if (!appStore.activities.length) {
        console.error('Brak aktywności');

        newAnalysis.value = 'Brak aktywności';
        return
    }

    loading.value = true;

    const res = await analyze(
        appStore.activities,
        form.value.description,
        form.value.date,
        form.value.daysAISuggestion ? 0 : form.value.days > 7 || form.value.days < 1 ? 3 : form.value.days,
        form.value.distance
    )

    if (res.error) {
        console.error('Błąd analizy:', res.error)
        const error = res.error as any
        let errorMsg = error.statusMessage || error.message || 'Nieznany błąd'

        if (error.statusCode === 429 || error.status === 429) {
            errorMsg = 'Przekroczono limit żądań do OpenAI. Spróbuj ponownie za chwilę.'
        }

        newAnalysis.value = `Błąd: ${errorMsg}`;
    } else {
        const text = (res.data as any)?.analysis || 'Brak odpowiedzi'
        newAnalysis.value = text

        saveAnalysis({
            date: new Date().toISOString(),
            analysis: text,
            description: form.value.description,
            targetDate: form.value.date,
            days: form.value.days,
            targetDistance: form.value.distance
        })

        dialogOpen.value = false;
        getAnalysisHistory();
    }

    loading.value = false;
}
</script>
