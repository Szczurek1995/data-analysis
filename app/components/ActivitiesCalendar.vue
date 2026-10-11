<template>
    <div class="flex gap-5 flex-wrap lg:flex-nowrap">
        <div class="shadow-md rounded-md border border-white/10 bg-white/5">
            <!-- Reka offsets the first weekday of en-GB; zero starts on Monday. -->
            <Calendar v-model="selectedDate" :week-starts-on="0" weekday-format="short" prevent-deselect>
                <template #day="{ date }">
                    <div class="relative flex items-center justify-center w-10 h-10">
                        <span>{{ date.day }}</span>

                        <span
                            v-if="activityCount[formatDate(date)]"
                            class="absolute -top-1 right-0 bg-blue-600 text-white text-xs rounded-full px-1">
                            {{ activityCount[formatDate(date)] }}
                        </span>
                    </div>
                </template>
            </Calendar>
        </div>

        <div class="p-5 shadow-md min-w-0 w-full rounded-md border border-white/10 bg-white/5">
            <div v-if="filteredActivities.length" class="overflow-x-auto min-w-full">
                <table class="min-w-full">
                    <thead>
                        <tr class="bg-gray-300 dark:bg-slate-950/40">
                            <template v-for="column in columnsHr" :key="column.name">
                                <th v-if="column.show" :width="column.width" class="px-2 py-2 text-left border-b">
                                    {{ column.label }}
                                </th>
                            </template>
                        </tr>
                    </thead>

                    <tbody>
                        <tr v-for="(act, index) in filteredActivities" :key="act.id">
                            <td v-if="showColumnHr(ColumnsHr.LP)" class="px-2 py-2 border-b">
                                {{ index + 1 }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.DATE)" class="px-4 py-2 border-b">
                                {{ formatActivityDate(act.start_date) }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.NAME)" class="px-4 py-2 border-b">
                                <strong>{{ act.name }}</strong>
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.TYPE)" class="px-4 py-2 border-b">
                                {{ act.type || act.sport_type }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.DISTANCE)" class="px-4 py-2 border-b">
                                {{ formatDistance(act.distance) }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.TIME)" class="px-4 py-2 border-b">
                                {{ formatActivityTime(act) }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.PACE)" class="px-4 py-2 border-b">
                                {{ calculatePace(act) }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.AVG_MAX_HR)" class="px-4 py-2 border-b">
                                {{ formatHeartrate(act.average_heartrate, act.max_heartrate) }}
                            </td>
                            <td v-if="showColumnHr(ColumnsHr.ELEV_GAIN)" class="px-4 py-2 border-b">
                                {{ formatMetric(act.total_elevation_gain) }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div v-else>
                No activity on the selected day.
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';
import Calendar from "@/components/ui/calendar/Calendar.vue"
import type { DateValue } from "@internationalized/date"
import { today, getLocalTimeZone } from "@internationalized/date"
import { ColumnsHr, ColumnsHrLabels, type TableColumnsHr } from '../utils/types/types';
import { calculatePace, formatActivityDate, formatActivityTime, formatDistance, formatHeartrate, formatMetric } from '../utils/ui/index';
import { groupActivitiesByLocalDay } from '~/utils/activity-dates';

const appStore = useAppStore();
const { activities } = storeToRefs(appStore);

const selectedDate = shallowRef<DateValue>(today(getLocalTimeZone()))

const formatDate = (d: DateValue): string =>
    `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`

const activitiesByDay = computed(() => groupActivitiesByLocalDay(activities.value));
const activityCount = computed(() => Object.fromEntries(
    Object.entries(activitiesByDay.value).map(([day, rows]) => [day, rows.length])
));
const filteredActivities = computed(() => activitiesByDay.value[formatDate(selectedDate.value)] ?? []);

const defaultColumnsHr: TableColumnsHr[] = [
    { name: ColumnsHr.LP, label: ColumnsHrLabels[ColumnsHr.LP], width: 20, show: true },
    { name: ColumnsHr.DATE, label: ColumnsHrLabels[ColumnsHr.DATE], width: 110, show: true },
    { name: ColumnsHr.NAME, label: ColumnsHrLabels[ColumnsHr.NAME], show: true },
    { name: ColumnsHr.TYPE, label: ColumnsHrLabels[ColumnsHr.TYPE], show: true },
    { name: ColumnsHr.DISTANCE, label: ColumnsHrLabels[ColumnsHr.DISTANCE], width: 90, show: true },
    { name: ColumnsHr.TIME, label: ColumnsHrLabels[ColumnsHr.TIME], show: true },
    { name: ColumnsHr.PACE, label: ColumnsHrLabels[ColumnsHr.PACE], show: true },
    { name: ColumnsHr.AVG_MAX_HR, label: ColumnsHrLabels[ColumnsHr.AVG_MAX_HR], show: true },
    { name: ColumnsHr.ELEV_GAIN, label: ColumnsHrLabels[ColumnsHr.ELEV_GAIN], show: true },
]

const columnsHr = ref<TableColumnsHr[]>(structuredClone(defaultColumnsHr));

const columnsHrMap = computed(() =>
    Object.fromEntries(
        columnsHr.value.map(col => [col.name, col])
    ) as Record<ColumnsHr, TableColumnsHr>
);

function showColumnHr(name: ColumnsHr): boolean {
    return columnsHrMap.value[name]?.show ?? false;
}
</script>
