<template>
    <div class="container pt-20 pb-24" v-if="!isAuth">
        <h2 class="mb-4 text-center w-full">Logowanie</h2>
        <div class="flex gap-3 items-end">
            <button @click="login"
                class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-10 rounded ml-auto mr-auto">
                Zaloguj przez Strava
            </button>
        </div>
    </div>
    <div class="container pb-10" v-else>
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
import { useStrava } from '~/composables/useStrava';

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion'

const { auth } = useStrava()
const appStore = useAppStore()
const { isAuth, activities } = storeToRefs(appStore);

const analysis = ref('')

const login = () => auth();

definePageMeta({
    layout: 'default'
})
</script>

<style scoped>
.analysis-content {
    max-height: 400px;
    overflow: auto;
}
</style>
