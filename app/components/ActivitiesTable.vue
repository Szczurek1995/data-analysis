<template>
    <div class="flex gap-5 items-start">
        <div class="overflow-x-auto min-w-full">
            <Teleport defer to="#filterByType">
                <div class="w-80">
                    <Select v-model="selectedType" @update:modelValue="filterByType">
                        <SelectTrigger>
                            <SelectValue :placeholder="`Select a type - all (${activitiesStore.length})`" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all" v-if="selectedType">
                                All ({{ activitiesStore.length }})
                            </SelectItem>
                            <SelectItem v-for="typeItem in activityTypes" :key="typeItem.type" :value="typeItem.type">
                                {{ typeItem.type }} ({{ typeItem.count }})
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </Teleport>
            <table class="min-w-full border">
                <thead>
                    <tr class="bg-gray-300 dark:bg-gray-950">
                        <th class="px-2 py-2 text-left border-b" width="20">Week</th>
                        <th class="px-2 py-2 text-left border-b" width="20">Week Distance</th>
                        <th class="px-2 py-2 text-left border-b" width="90"
                            v-if="selectedType && selectedType !== 'all' && selectedType !== 'WeightTraining'">
                            Progress
                        </th>
                        <th class="px-2 py-2 text-left border-b" width="20">Lp</th>
                        <th class="px-4 py-2 text-left border-b" width="110">Date</th>
                        <th class="px-4 py-2 text-left border-b">Name</th>
                        <th class="px-4 py-2 text-left border-b">Type</th>
                        <th class="px-4 py-2 text-left border-b" width="90">Distance</th>
                        <th class="px-4 py-2 text-left border-b">Time</th>
                        <th class="px-4 py-2 text-left border-b"
                            v-if="!selectedType || selectedType === 'all' || selectedType === 'Run'">
                            Pace
                        </th>
                        <th class="px-4 py-2 text-left border-b">AVG/MAXHR</th>
                        <th class="px-4 py-2 text-left border-b">ElevGain</th>
                    </tr>
                </thead>
                <tbody>
                    <template v-for="(items, weekKey, index) in grouped" :key=" weekKey">
                        <template v-for="(act, indexInner) in items" :key="act.id">
                            <tr>
                                <td class="px-2 py-2 border-b border-r text-center" :rowspan="items.length"
                                    v-if="indexInner === 0" :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    <b>{{ weekKey }}</b>
                                </td>
                                <td class="px-2 py-2 border-b border-r text-center" :rowspan="items.length"
                                    v-if="indexInner === 0" :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    <template v-for="(distance, type) in items.summary" :key="type">
                                        <template v-if="selectedType == 'all' || !selectedType">
                                            {{ type }}:
                                        </template>
                                        <b>{{ distanceComputed(distance) + `&nbsp;km` }}</b><br>
                                    </template>
                                    <template
                                        v-if="getTotalSummary(items.summary) > 0 && (selectedType == 'all' || !selectedType) && items.length > 1 && Object.keys(items.summary).length > 1">
                                        Summary: <b>{{ distanceComputed(getTotalSummary(items.summary)) + `&nbsp;km`
                                        }}</b>
                                    </template>
                                </td>
                                <td class="px-2 py-2 border-b border-r text-center"
                                    v-if="selectedType && selectedType !== 'all' && selectedType !== 'WeightTraining' && indexInner === 0"
                                    :rowspan="items.length" :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    <template v-for="(distance, type) in items.summary" :key="type">
                                        <span class="flex items-center gap-1 justify-center"
                                            v-if="type === act.sport_type && selectedType == act.sport_type && getProgress(distance, weekKey, type)">
                                            {{ getProgress(distance, weekKey, type)?.percentageLabel }}
                                            <template v-if="getProgress(distance, weekKey, type)?.percentage">
                                                <svg v-if="getProgress(distance, weekKey, type)?.isIncrease"
                                                    xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                                                    stroke-width="1.5" stroke="currentColor"
                                                    class="size-3 text-green-700">
                                                    <path stroke-linecap="round" stroke-linejoin="round"
                                                        d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25" />
                                                </svg>
                                                <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none"
                                                    viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                                                    class="size-3 text-red-700">
                                                    <path stroke-linecap="round" stroke-linejoin="round"
                                                        d="m19.5 4.5-15 15m0 0h11.25m-11.25 0V8.25" />
                                                </svg>
                                            </template>
                                        </span>
                                    </template>
                                </td>
                                <td class="px-2 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    {{ items.length - indexInner }}
                                </td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    {{ new Date(act.start_date).toLocaleDateString('pl-PL', {
                                        year: 'numeric',
                                        month: '2-digit',
                                        day: '2-digit'
                                    }) }}
                                </td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    <strong>{{ act.name }}</strong>
                                </td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">{{ act.type ||
                                        act.sport_type }}</td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    {{ act.type !== 'WeightTraining' && act.distance ? distanceComputed(act.distance) +
                                        `&nbsp;km` : '-' }}
                                </td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    {{ act.moving_time || act.elapsed_time ?
                                        new Date((act.moving_time || act.elapsed_time) * 1000).toISOString().slice(11, 19)
                                        : '-' }}
                                </td>
                                <td class="px-4 py-2 border-b" :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }"
                                    v-if="!selectedType || selectedType === 'all' || selectedType === 'Run'">
                                    {{ act.type == 'Run' ? calculatePace(act) : '-' }}
                                </td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    {{ `${act.average_heartrate + '/' + act.max_heartrate}` }}
                                </td>
                                <td class="px-4 py-2 border-b"
                                    :class="{ 'bg-gray-100 dark:bg-black': index % 2 === 0 }">
                                    {{ act.type !== 'WeightTraining' ? act.total_elevation_gain : '-' }}
                                </td>
                            </tr>
                        </template>
                    </template>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { ActivityModel, ActivityTypeWithCount, WeekBucket } from '../utils/types/types';
import { useAppStore } from '~/utils/stores/app';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const appStore = useAppStore();
const { activities: activitiesStore } = storeToRefs(appStore);
const selectedType = ref<string | undefined>(undefined);

const activities = computed(() => {
    if (!selectedType.value || selectedType.value === 'all') {
        return activitiesStore.value;
    }

    return activitiesStore.value.filter((item) => {
        return (item.type || item.sport_type) === selectedType.value;
    });
});

const grouped = computed(() => groupByWeek(activities.value));
const activityTypes = computed(() => getActivityTypes());

function getISOWeekAndYear(date: Date) {
    const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);

    const isoYear = tmp.getUTCFullYear();

    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const week = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);

    return { week, isoYear };
}

function groupByWeek(activities: ActivityModel[]) {
    const grouped = activities.reduce<Record<string, WeekBucket>>((acc, activity) => {
        const d = new Date(activity.start_date);

        const { week, isoYear } = getISOWeekAndYear(d);
        const key = `W${week}-${isoYear}`;

        if (!acc[key]) {
            const bucket = [] as unknown as WeekBucket;
            bucket.summary = {};
            acc[key] = bucket;
        }

        const type = activity.type || activity.sport_type;
        if (type) {
            acc[key].summary[type] = (acc[key].summary[type] ?? 0) + (activity.distance ?? 0);
        }

        acc[key].push(activity);
        return acc;
    }, {});

    Object.values(grouped).forEach((bucket) => {
        Object.keys(bucket.summary).forEach((type) => {
            if (bucket.summary[type] === 0) delete bucket.summary[type];
        });
    });

    return grouped;
}

function distanceComputed(activity: number | undefined) {
    return `${((activity || 0) / 1000).toFixed(2)}`;
}

function getTotalSummary(summary: Record<string, number>): number {
    return Object.values(summary).reduce((total, distance) => total + (distance || 0), 0);
}

function getActivityTypes(): ActivityTypeWithCount[] {
    const typesMap = new Map<string, number>();

    activitiesStore.value.forEach((item) => {
        const type = item.type || item.sport_type;
        if (type) {
            const currentCount = typesMap.get(type) || 0;
            typesMap.set(type, currentCount + 1);
        }
    });

    return Array.from(typesMap.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => a.type.localeCompare(b.type));
}

function filterByType(value: unknown) {
    selectedType.value = (value as string | null | undefined) || undefined;
}

function getProgress(currentDistance: number, currentWeekKey: string, type: string): { percentage: number; percentageLabel: string; isIncrease: boolean } | null {
    let isIncrease = false;
    let changePercent = 0;

    const keys = Object.keys(grouped.value);
    const index = keys.indexOf(currentWeekKey);
    const previouseDistance = grouped?.value[`${keys[index + 1]}`]?.summary[type];

    if (previouseDistance) {
        changePercent = ((currentDistance - previouseDistance) / previouseDistance) * 100;
        isIncrease = changePercent > 0;
    }

    return {
        percentage: changePercent,
        percentageLabel: `${isIncrease ? '+' : ''}${changePercent.toFixed(1)}%`,
        isIncrease
    };
}

function calculatePace(activity: ActivityModel) {
    if (!activity.distance || !activity.moving_time) return '-';

    const distanceInKm = activity.distance / 1000;
    const paceInSeconds = activity.moving_time / distanceInKm;

    const minutes = Math.floor(paceInSeconds / 60);
    const seconds = Math.round(paceInSeconds % 60);

    return `${minutes}:${seconds.toString().padStart(2, '0')}/km`;
}
</script>