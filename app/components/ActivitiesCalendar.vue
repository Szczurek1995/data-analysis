<template>
    <div class="flex gap-5 flex-wrap lg:flex-nowrap">
        <div class="shadow-md rounded-md border border-white/10 bg-white/5">
            <Calendar v-model="selectedDate">
                <template #day="{ date }">
                    <div class="relative flex items-center justify-center w-10 h-10">
                        <span>{{ date.day }}</span>

                        <span v-if="activityCount[formatDate(date)]"
                            class="absolute -top-1 right-0 bg-blue-600 text-white text-xs rounded-full px-1">
                            {{ activityCount[formatDate(date)] }}
                        </span>
                    </div>
                </template>
            </Calendar>
        </div>

        <div class="p-5 shadow-md w-full rounded-md border border-white/10 bg-white/5">
            <div v-if="filteredActivities.length" class="overflow-x-auto min-w-full">                
                <table class="min-w-full">
                    <thead>
                        <tr class="bg-gray-300 dark:bg-slate-950/40">
                            <template v-for="column in columnsHr" :key="column.name">
                                <th :width="column.width" class="px-2 py-2 text-left border-b" v-if="column.show">
                                    {{ column.label }}
                                </th>
                            </template>
                        </tr>
                    </thead>

                    <tbody>
                        <tr v-for="(act, index) in filteredActivities" :key="act.id">
                            <td class="px-2 py-2 border-b" v-if="showColumnHr(ColumnsHr.LP)">
                                {{ index + 1 }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.DATE)">
                                {{ new Date(act.start_date).toLocaleDateString('pl-PL', {
                                    year: 'numeric',
                                    month: '2-digit',
                                    day: '2-digit'
                                }) }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.NAME)">
                                <strong>{{ act.name }}</strong>
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.TYPE)">
                                {{ act.type || act.sport_type }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.DISTANCE)">
                                {{ act.type !== 'WeightTraining' && act.distance ? distanceComputed(act.distance) +
                                    `&nbsp;km` : '-' }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.TIME)">
                                {{ act.moving_time || act.elapsed_time ?
                                    new Date((act.moving_time || act.elapsed_time) * 1000).toISOString().slice(11, 19)
                                    : '-' }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.PACE)">
                                {{ act.type == 'Run' ? calculatePace(act) : '-' }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.AVG_MAX_HR)">
                                {{ `${act.average_heartrate + '/' + act.max_heartrate}` }}
                            </td>
                            <td class="px-4 py-2 border-b" v-if="showColumnHr(ColumnsHr.ELEV_GAIN)">
                                {{ act.total_elevation_gain }}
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
import { Calendar } from "@/components/ui/calendar"
import type { DateValue } from "@internationalized/date"
import { today, getLocalTimeZone } from "@internationalized/date"
import { ColumnsHr, ColumnsHrLabels, type ActivityModel, type TableColumnsHr } from '../utils/types/types';
import { calculatePace, distanceComputed } from '../utils/ui/index';

const appStore = useAppStore();
const { activities } = storeToRefs(appStore);

const selectedDate = ref<DateValue>(today(getLocalTimeZone()))

const formatDate = (d: DateValue): string =>
    `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`

const activityCount = computed(() => {
    const map: Record<string, number> = {}

    if (!activities.value) return map;

    for (const act of activities.value) {
        if (!act.start_date) continue
        const day = act.start_date.slice(0, 10)
        map[day] = (map[day] || 0) + 1
    }

    return map
})

const filteredActivities = computed(() => {
    const key = formatDate(selectedDate.value)
    return activities.value.filter(a => a.start_date?.startsWith(key))
})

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