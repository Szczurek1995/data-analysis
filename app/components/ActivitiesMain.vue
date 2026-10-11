<template>
    <div class="w-full flex mb-5 items-center justify-between flex-wrap gap-5">
        <div id="filterByType" />
        <div class="flex gap-3 items-center" role="group" aria-label="Activity views">
            <Button
                type="button" :variant="viewActive === 'table' ? 'default' : 'outline'" size="icon"
                aria-label="Table view" aria-controls="activity-table" :aria-pressed="viewActive === 'table'"
                @click="viewActive = 'table'">
                <Icon icon="radix-icons:table" class="size-6" aria-hidden="true" />
            </Button>
            <Button
                type="button" :variant="viewActive === 'calendar' ? 'default' : 'outline'" size="icon"
                aria-label="Calendar view" aria-controls="activity-calendar" :aria-pressed="viewActive === 'calendar'"
                @click="openCalendar">
                <Icon icon="radix-icons:calendar" class="size-6" aria-hidden="true" />
            </Button>
        </div>
    </div>
    <div v-show="viewActive === 'table'" id="activity-table" class="min-w-0">
        <ActivitiesTable :active="viewActive === 'table'" />
    </div>
    <div v-show="viewActive === 'calendar'" id="activity-calendar" class="min-w-0">
        <ActivitiesCalendar v-if="calendarLoaded" />
    </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { Button } from '@/components/ui/button';
import ActivitiesTable from './ActivitiesTable.vue';

const ActivitiesCalendar = defineAsyncComponent(() => import('./ActivitiesCalendar.vue'));
const viewActive = ref<'table' | 'calendar'>('table');
const calendarLoaded = ref(false);
function openCalendar() {
    calendarLoaded.value = true;
    viewActive.value = 'calendar';
}
</script>
