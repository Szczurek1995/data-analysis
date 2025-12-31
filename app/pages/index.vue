<template>
    <div class="container pb-10">
        <Accordion type="multiple" collapsible>
            <AccordionItem value="configurator">
                <AccordionTrigger>
                    <h2 class="m-0 p-0">Konfiguracja</h2>
                </AccordionTrigger>
                <AccordionContent>
                    <Configurator v-model:analysis="analysis" />
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="analysis" v-if="analysis" :open="true">
                <AccordionTrigger>
                    <h2 class="m-0 p-0">Analiza</h2>
                </AccordionTrigger>
                <AccordionContent>
                    <div v-html="analysis" class="analysis-content mt-5"></div>
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="activities" :open="true">
                <AccordionTrigger>
                    <h2 class="m-0 p-0">Twoje aktywności</h2>
                </AccordionTrigger>
                <AccordionContent>
                    <ActivitiesMain v-if="activities.length > 0" />
                    <div v-else>
                        Brak aktywności, pobierz ze stravy.
                    </div>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    </div>
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion'

const appStore = useAppStore()
const { setActivities } = useAppStore();
const { isAuth, activities } = storeToRefs(appStore);

const analysis = ref('')

definePageMeta({
    layout: 'default'
})

onMounted(async () => {
    if (isAuth.value) {
        loadStoredActivities();
    } else {
        setActivities([]);
    }
})

const loadStoredActivities = () => {
    const storedActivities = localStorage.getItem('strava_activities');

    if (storedActivities) {
        try {
            setActivities(JSON.parse(storedActivities));

        } catch (e) {
            console.error('Error parsing activities from localStorage:', e)
        }
    }
}
</script>

<style scoped>
.analysis-content {
    max-height: 400px;
    overflow: auto;
}
</style>
