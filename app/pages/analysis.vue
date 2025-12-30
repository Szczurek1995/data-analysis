<template>
    <div class="container pb-10">
        <h2 class="mb-4">Analizy</h2>
        <Accordion type="single" collapsible v-if="analysis.length > 0">
            <template v-for="(element, index) in analysis" :key="element.date">
                <AccordionItem :value="`item-${index}`">
                    <AccordionTrigger>
                        <h2 class="m-0 p-0">{{ new Date(element.date).toLocaleString() }}</h2>
                    </AccordionTrigger>
                    <AccordionContent>
                        <h3 class="mb-4">Opis:</h3>
                        <template v-if="element.targetDate">
                            Data zawodów: {{ element.targetDate }}<br>
                        </template>

                        <template v-if="element.targetDistance">
                            Dystans: {{ element.targetDistance }} km<br>
                        </template>

                        <template v-if="element.description">
                            Opis: {{ element.description }}
                        </template>

                        <template v-if="element.analysis">
                            <!-- <h3 class="mb-4">Analiza:</h3> -->
                            <div v-html="element.analysis" class="border-t mt-5"></div>
                        </template>
                    </AccordionContent>
                </AccordionItem>
            </template>
        </Accordion>
        <div v-else>
            <p>
                Brak analiz
            </p>
        </div>
    </div>
</template>

<script setup>
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion'

definePageMeta({
    layout: 'default'
})

const analysis = ref([]);

onMounted(() => {
    getAnalysisHistory();
})

function getAnalysisHistory() {
    analysis.value = JSON.parse(localStorage.getItem("strava_analysis_history") || "[]")
}
</script>
