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
            <table class="min-w-full bg-white border border-gray-300" :key="tableIndex">
                <thead class="bg-gray-100">
                    <tr>
                        <th class="px-2 py-2 text-left border-b" width="20">Week</th>
                        <th class="px-2 py-2 text-left border-b" width="20">Week Distance</th>
                        <th class="px-2 py-2 text-left border-b" width="20">Lp</th>
                        <th class="px-4 py-2 text-left border-b" width="170">Data</th>
                        <th class="px-4 py-2 text-left border-b">Nazwa</th>
                        <th class="px-4 py-2 text-left border-b">Typ</th>
                        <th class="px-4 py-2 text-left border-b" width="90">Dystans</th>
                        <th class="px-4 py-2 text-left border-b">Czas trwania</th>
                        <th class="px-4 py-2 text-left border-b">AVG/MAXHR</th>
                        <th class="px-4 py-2 text-left border-b">ElevGain</th>
                    </tr>
                </thead>
                <tbody>
                    <template v-for="(items, weekKey, index) in grouped" :key=" weekKey">
                        <template v-for="(act, indexInner) in items" :key="act.id">
                            <tr class="hover:bg-gray-50" :class="{ 'bg-gray-100': index % 2 === 0 }">
                                <td class="px-2 py-2 border-b border-r text-center" :rowspan="items.length"
                                    v-if="indexInner === 0" :class="{ 'bg-gray-200': index % 2 === 0 }">
                                    <b>{{ weekKey }}</b>
                                </td>
                                <td class="px-2 py-2 border-b border-r text-center" :rowspan="items.length"
                                    v-if="indexInner === 0" :class="{ 'bg-gray-200': index % 2 === 0 }">
                                    <template v-if="items.summarySoccer && items.summarySoccer > 0">
                                        Soccer: <b>{{ distanceComputed(items.summarySoccer) + `&nbsp;km` }}</b><br>
                                    </template>
                                    <template v-if="items.summaryRun && items.summaryRun > 0">
                                        Run: <b>{{ distanceComputed(items.summaryRun) + `&nbsp;km` }}</b><br>
                                    </template>
                                    <template
                                        v-if="items.summaryRun !== items.summary || items.summarySoccer !== items.summary">
                                        Summary: <b>{{ distanceComputed(items.summary) + `&nbsp;km` }}</b>
                                    </template>
                                </td>
                                <td class="px-2 py-2 border-b">
                                    {{ items.length - indexInner }}
                                </td>
                                <td class="px-4 py-2 border-b">
                                    {{ new Date(act.start_date).toLocaleString() }}
                                </td>
                                <td class="px-4 py-2 border-b">
                                    <strong>{{ act.name }}</strong>
                                </td>
                                <td class="px-4 py-2 border-b">{{ act.type || act.sport_type }}</td>
                                <td class="px-4 py-2 border-b">
                                    {{ act.type !== 'WeightTraining' && act.distance ? distanceComputed(act.distance) +
                                        `&nbsp;km` : '-' }}
                                </td>
                                <td class="px-4 py-2 border-b">
                                    {{ act.moving_time || act.elapsed_time ?
                                        new Date((act.moving_time || act.elapsed_time) * 1000).toISOString().slice(11, 19)
                                        : '-' }}
                                </td>
                                <td class="px-4 py-2 border-b">
                                    {{ `${act.average_heartrate + '/' + act.max_heartrate}` }}
                                </td>
                                <td class="px-4 py-2 border-b">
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
import type { ActivityModel, ActivityTypeWithCount } from '../utils/types/types';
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
const tableIndex = ref(0);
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

function getISOWeekNumber(date: Date) {
    const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function groupByWeek(activities: ActivityModel[]) {
    return activities.reduce((acc: Record<string, ActivityModel[] & { summaryRun?: number } & { summarySoccer?: number } & { summary?: number }>, activity: ActivityModel) => {
        const d = new Date(activity.start_date);
        const week = getISOWeekNumber(d);
        const year = d.getFullYear();
        const key = `W${week}-${year}`;

        if (!acc[key]) {
            acc[key] = [] as ActivityModel[] & { summaryRun?: number } & { summarySoccer?: number } & { summary?: number };
            acc[key].summarySoccer = 0;
            acc[key].summaryRun = 0;
            acc[key].summary = 0;
        }

        if (activity.sport_type === "Soccer") {
            acc[key].summarySoccer = (acc[key].summarySoccer || 0) + activity.distance;
        }

        if (activity.sport_type === "Run") {
            acc[key].summaryRun = (acc[key].summaryRun || 0) + activity.distance;
        }

        if (activity.sport_type === "Run" || activity.sport_type === "Soccer") {
            acc[key].summary = (acc[key].summary || 0) + activity.distance;
        }

        acc[key].push(activity);

        return acc;
    }, {} as Record<string, ActivityModel[] & { summaryRun?: number } & { summarySoccer?: number } & { summary?: number }>);
}

function distanceComputed(activity: number | undefined) {
    return `${((activity || 0) / 1000).toFixed(2)}`;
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
    tableIndex.value = tableIndex.value + 1;
}
</script>