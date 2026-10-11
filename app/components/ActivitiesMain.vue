<template>
    <div class="w-full flex mb-5 items-center justify-between flex-wrap gap-5">
        <div id="filterByType"/>

        <div class="flex gap-3 items-center">
            <Icon
                icon="radix-icons:table" class="size-6 cursor-pointer" :class="viewActive === 'table'
                ? 'text-black dark:text-white'
                : 'text-gray-500 dark:text-gray-800'" @click="changeView('table')" />

            <Icon
                icon="radix-icons:calendar" class="size-6 cursor-pointer" :class="viewActive === 'calendar'
                ? 'text-black dark:text-white'
                : 'text-gray-500 dark:text-gray-800'" @click="changeView('calendar')" />

            <!-- <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer" @click="changeView('chart')" :class="viewActive === 'chart'
                ? 'text-black dark:text-white'
                : 'text-gray-500 dark:text-gray-800'" /> -->
        </div>
    </div>
    <ActivitiesTable v-if="viewActive == 'table'" />
    <ActivitiesCalendar v-if="viewActive == 'calendar'" />
    <ActivitiesChart v-if="viewActive == 'chart'" />
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { useAppStore } from '~/utils/stores/app';

const ActivitiesCalendar = defineAsyncComponent(() => import('~/components/ActivitiesCalendar.vue'));
const viewActive = ref('table');
const appStore = useAppStore();

const { newData } = storeToRefs(appStore);
const changeView = (newView: string) => {
    viewActive.value = newView;
}

watch(newData, () => {
    changeView('table');
})
</script>