<template>
    <h2 class="mb-4">Generate Analysis</h2>
    <div class="flex gap-10 mb-8 items-start">
        <div class="w-full">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="description">
                Description / Instructions for analysis
            </label>
            <textarea
                class="appearance-none block w-full border rounded py-3 px-4 leading-tight focus:outline-hidden dark:bg-black dark:text-white"
                id="description" rows="4" placeholder="Enter instructions for activity analysis..."
                v-model="formConfigurator.description" :disabled="loading"></textarea>
        </div>

        <div class="">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="distance">
                Distance
            </label>
            <input
                class="appearance-none block w-full  text-black border rounded py-3 px-4 leading-tight focus:outline-hidden dark:bg-black dark:text-white"
                id="distance" type="text" placeholder="10 km" v-model="formConfigurator.distance" :disabled="loading">

            <button @click="runAnalyze()" v-if="activities.length > 0"
                class="bg-black hover:bg-gray-900 text-white font-bold py-2 px-4 rounded mt-5" :disabled="loading">
                Analyze
            </button>
        </div>

        <div class="">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="date">
                Competition date
            </label>
            <input
                class="appearance-none block w-full text-black border rounded py-3 px-4 leading-tight focus:outline-hidden focus:bg-white dark:bg-black dark:text-white"
                id="date" type="date" v-model="formConfigurator.date" :disabled="loading">
        </div>
    </div>
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';
import type { AnalysisEntry } from "../utils/types/types";

const { analyze } = useAnalyze();
const appStore = useAppStore();
const loading = ref(false);

const { activities } = storeToRefs(appStore);

const analysis = defineModel<string>('analysis', { default: '' });

const formConfigurator = ref({
    quantity: 0,
    distance: 0,
    date: undefined,
    description: ''
});

function saveAnalysis(entry: AnalysisEntry) {
    const history = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]");

    history.unshift(entry);

    localStorage.setItem("strava_analysis_history", JSON.stringify(history));
}

const runAnalyze = async () => {
    analysis.value = 'Analiza...'
    loading.value = true

    const res = await analyze(
        activities.value,
        formConfigurator.value.description,
        formConfigurator.value.date,
        formConfigurator.value.distance
    )

    if (res.error) {
        console.error('Błąd analizy:', res.error)
        const error = res.error as any
        let errorMsg = error.statusMessage || error.message || 'Nieznany błąd'

        if (error.statusCode === 429 || error.status === 429) {
            errorMsg = 'Przekroczono limit żądań do OpenAI. Spróbuj ponownie za chwilę.'
        }

        analysis.value = `Błąd: ${errorMsg}`

    } else {
        const text = (res.data as any)?.analysis || 'Brak odpowiedzi'
        analysis.value = text

        saveAnalysis({
            date: new Date().toISOString(),
            analysis: text,
            description: formConfigurator.value.description,
            targetDate: formConfigurator.value.date,
            targetDistance: formConfigurator.value.distance,
            quantity: formConfigurator.value.quantity ?? 50
        })
    }

    loading.value = false

    return navigateTo('/analysis', { redirectCode: 302 })
}
</script>