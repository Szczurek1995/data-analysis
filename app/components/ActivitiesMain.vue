<template>
    <div class="w-full flex mb-5 items-center justify-between flex-wrap gap-5">
        <div id="filterByType"></div>
        <div class="flex gap-3 items-center">
            <Icon icon="radix-icons:table" class="size-6 cursor-pointer" @click="changeView('table')" :class="{ 'text-green-800': viewActive == 'table' }"></Icon>
            <Icon icon="radix-icons:calendar" class="size-6 cursor-pointer" @click="changeView('calendar')" :class="{ 'text-green-800': viewActive == 'calendar' }"></Icon>
            <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer" @click="changeView('chart')" :class="{ 'text-green-800': viewActive == 'chart' }"></Icon>
        </div>
    </div>
    <ActivitiesTable v-if="viewActive == 'table'" />
    <ActivitiesCalendar v-if="viewActive == 'calendar'" />
    <ActivitiesChart v-if="viewActive == 'chart'" />
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { useAppStore } from '~/utils/stores/app';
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