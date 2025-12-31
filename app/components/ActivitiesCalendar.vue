<template>
    <div class="flex gap-5">
        <div class="rounded-md border shadow-lg">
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

        <div class="rounded-md border p-5 shadow-lg w-full">
            <div v-if="filteredActivities.length">
                <table class="min-w-full bg-white border border-gray-300">
                    <thead class="bg-gray-100">
                        <tr>
                            <th class="px-4 py-2 text-left border-b">Data</th>
                            <th class="px-4 py-2 text-left border-b">Nazwa</th>
                            <th class="px-4 py-2 text-left border-b">Typ</th>
                            <th class="px-4 py-2 text-left border-b">Dystans</th>
                            <th class="px-4 py-2 text-left border-b">Czas trwania</th>
                            <th class="px-4 py-2 text-left border-b">AVG/MAXHR</th>
                            <th class="px-4 py-2 text-left border-b">ElevGain</th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr v-for="act in filteredActivities" :key="act.id">
                            <td class="px-4 py-2 border-b">
                                {{ new Date(act.start_date).toLocaleString() }}
                            </td>
                            <td class="px-4 py-2 border-b"><strong>{{ act.name }}</strong></td>
                            <td class="px-4 py-2 border-b">{{ act.type || act.sport_type }}</td>
                            <td class="px-4 py-2 border-b">
                                {{ act.type !== 'WeightTraining' && act.distance ? (act.distance / 1000).toFixed(2) +
                                    'km' : '-'
                                }}
                            </td>
                            <td class="px-4 py-2 border-b">
                                {{
                                    act.moving_time || act.elapsed_time
                                        ? new Date((act.moving_time || act.elapsed_time) * 1000).toISOString().slice(11, 19)
                                        : '-'
                                }}
                            </td>
                            <td class="px-4 py-2 border-b">
                                {{ act.average_heartrate + '/' + act.max_heartrate }}
                            </td>
                            <td class="px-4 py-2 border-b">
                                {{ act.type !== 'WeightTraining' ? act.total_elevation_gain : '-' }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div v-else>
                Brak aktywności w wybranym dniu.
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';
import { Calendar } from "@/components/ui/calendar"
import type { DateValue } from "@internationalized/date"
import { today, getLocalTimeZone } from "@internationalized/date"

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
</script>