<template>
    <div>
        <Teleport defer to="#filterByType">
            <div v-show="active" class="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap sm:gap-5">
                <div class="min-w-0 sm:w-55">
                    <Select v-model="selectedType" @update:model-value="filterByType">
                        <SelectTrigger class="w-full min-w-0 px-2 sm:px-3" aria-label="Activity type">
                            <SelectValue
                                :placeholder="`Select a type - all (${activitiesStore.length})`"
                                class="hidden text-black dark:text-white sm:inline" />
                            <span class="min-w-0 truncate sm:hidden">{{ !selectedType || selectedType === 'all' ? `All (${activitiesStore.length})` : selectedType }}</span>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem v-if="selectedType" value="all">
                                All ({{ activitiesStore.length }})
                            </SelectItem>
                            <SelectItem v-for="typeItem in activityTypes" :key="typeItem.type" :value="typeItem.type">
                                {{ typeItem.type }} ({{ typeItem.count }})
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div class="min-w-0">
                    <Select v-model="selectedColumnsHr" multiple>
                        <SelectTrigger class="w-full min-w-0 px-2 sm:w-[240px] sm:px-3" :aria-label="`Columns (${selectedColumnsHr.length} selected)`">
                            <SelectValue placeholder="Select columns" class="hidden text-black dark:text-white sm:inline" />
                            <span class="min-w-0 truncate sm:hidden">Columns ({{ selectedColumnsHr.length }})</span>
                        </SelectTrigger>

                        <SelectContent>
                            <SelectItem value="__all__" @select.prevent="toggleAllEditable">
                                {{ allEditableSelected ? 'Unselect all' : 'Select all' }}
                            </SelectItem>
                            <template v-for="column in columnsHr" :key="column.name">
                                <SelectItem v-if="column.edit" :value="column.name">
                                    {{ column.label }}
                                </SelectItem>
                            </template>
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </Teleport>
        <details :open="desktop || weeklyExpanded" class="activity-card p-4 sm:p-5 mb-5" @toggle="onWeeklyToggle">
            <summary class="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-muted/60 p-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 sm:cursor-default" @click="desktop && $event.preventDefault()">
                Weekly distance
                <Icon :icon="weeklyExpanded ? 'radix-icons:chevron-up' : 'radix-icons:chevron-down'" class="size-4 sm:hidden" aria-hidden="true" />
            </summary>
            <div class="mt-3">
                <Dragscrollrow>
                    <template v-for="(items, weekKey) in grouped" :key="weekKey">
                        <div class="rounded-xl border border-border bg-muted/30 p-3 text-center">
                            <div class="mt-1 dark:text-white">
                                <b>{{ weekKey === UNDATED_WEEK ? '-' : weekKey }}</b>
                            </div>
                            <template v-for="(act, indexInner) in items" :key="act.id">
                                <template v-if="indexInner === 0">
                                    <div class="mt-1 w-24">
                                        {{ formatDistance(getTotalSummary(items.summary)) }}
                                    </div>
                                    <div v-if="selectedType && selectedType !== 'all'">
                                        <template v-for="(distance, type) in items.summary" :key="type">
                                            <div class="flex items-center gap-1 justify-center">
                                                {{ getProgress(distance, weekKey, act.sport_type)?.percentageLabel
                                                }}
                                                <svg
                                                    v-if="getProgress(distance, weekKey, act.sport_type)?.isIncrease"
                                                    xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                                                    stroke-width="1.5" stroke="currentColor" class="size-3 text-green-700">
                                                    <path
                                                        stroke-linecap="round" stroke-linejoin="round"
                                                        d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25" />
                                                </svg>
                                                <svg
                                                    v-else xmlns="http://www.w3.org/2000/svg" fill="none"
                                                    viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                                                    class="size-3 text-red-700">
                                                    <path
                                                        stroke-linecap="round" stroke-linejoin="round"
                                                        d="m19.5 4.5-15 15m0 0h11.25m-11.25 0V8.25" />
                                                </svg>
                                            </div>
                                        </template>
                                    </div>
                                </template>
                            </template>
                        </div>
                    </template>
                </Dragscrollrow>
            </div>
        </details>

        <div class="activity-card p-3 sm:p-5">
            <div class="overflow-x-auto min-w-full">
                <table class="min-w-full text-sm">
                    <thead>
                        <tr class="bg-muted/60">
                            <template v-for="column in columnsHr" :key="column.name">
                                <th
                                    v-if="column.show" :width="column.width"
                                    class="px-3 py-3 border-b border-border text-xs font-semibold text-muted-foreground whitespace-nowrap"
                                    :class="isNumericColumn(column.name) ? 'text-right' : 'text-left'">
                                    {{ column.label }}
                                </th>
                            </template>
                        </tr>
                    </thead>
                    <tbody>
                        <template v-for="(items, weekKey, index) in paginatedGrouped" :key="weekKey">
                            <template v-for="(act, indexInner) in items" :key="act.id">
                                <tr>
                                    <td
                                        v-if="indexInner === 0 && showColumnHr(ColumnsHr.WEEK)"
                                        class="px-2 py-2 border-b border-r text-center border-border"
                                        :rowspan="items.length"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        <b>{{ weekKey === UNDATED_WEEK ? '-' : weekKey }}</b>
                                    </td>
                                    <td
                                        v-if="indexInner === 0 && showColumnHr(ColumnsHr.WEEK_DISTANCE)"
                                        class="px-2 py-2 border-b border-r text-center border-border"
                                        :rowspan="items.length"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        <span v-if="weekKey === UNDATED_WEEK">-</span>
                                        <template v-for="(distance, type) in items.summary" :key="type">
                                            <template v-if="selectedType == 'all' || !selectedType">
                                                {{ type }}:
                                            </template>
                                            <b>{{ formatDistance(distance) }}</b><br>
                                        </template>
                                        <template
                                            v-if="getTotalSummary(items.summary) > 0 && (selectedType == 'all' || !selectedType) && items.length > 1 && Object.keys(items.summary).length > 1">
                                            Summary: <b>{{ formatDistance(getTotalSummary(items.summary))
                                            }}</b>
                                        </template>
                                    </td>
                                    <td
                                        v-if="indexInner === 0 && showColumnHr(ColumnsHr.PROGRESS)"
                                        class="px-2 py-2 border-b border-r text-center border-border"
                                        :rowspan="items.length"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        <template v-for="(distance, type) in items.summary" :key="type">
                                            <span class="flex items-center justify-center flex-col">
                                                <template v-if="selectedType == 'all' || !selectedType">
                                                    {{ type }}: <br>
                                                </template>
                                                <div class="flex items-center gap-1 justify-center">
                                                    <b>
                                                        {{ getProgress(distance, weekKey,
                                                            act.sport_type)?.percentageLabel
                                                        }}
                                                    </b>
                                                    <svg
                                                        v-if="getProgress(distance, weekKey, act.sport_type)?.isIncrease"
                                                        xmlns="http://www.w3.org/2000/svg" fill="none"
                                                        viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                                                        class="size-3 text-green-700">
                                                        <path
                                                            stroke-linecap="round" stroke-linejoin="round"
                                                            d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25" />
                                                    </svg>
                                                    <svg
                                                        v-else xmlns="http://www.w3.org/2000/svg" fill="none"
                                                        viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                                                        class="size-3 text-red-700">
                                                        <path
                                                            stroke-linecap="round" stroke-linejoin="round"
                                                            d="m19.5 4.5-15 15m0 0h11.25m-11.25 0V8.25" />
                                                    </svg>
                                                </div>
                                            </span>
                                        </template>
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.LP)" class="px-2 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ activityNumbers.get(act.id) }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.DATE)" class="px-4 py-2 border-b border-border whitespace-nowrap"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ formatActivityDate(act.start_date) }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.NAME)" class="px-4 py-2 border-b border-border"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        <strong>{{ act.name }}</strong>
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.TYPE)" class="px-4 py-2 border-b border-border"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ act.type || act.sport_type }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.DISTANCE)"
                                        class="px-4 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ formatDistance(act.distance) }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.TIME)" class="px-4 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ formatActivityTime(act) }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.PACE)" class="px-4 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ calculatePace(act) }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.AVG_MAX_HR)"
                                        class="px-4 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ formatHeartrate(act.average_heartrate, act.max_heartrate) }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.ELEV_GAIN)"
                                        class="px-4 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ formatMetric(act.total_elevation_gain) }}
                                    </td>
                                </tr>
                            </template>
                        </template>
                    </tbody>
                </table>
            </div>
            <ListPagination
                v-model:page-size="pageSize" :current-page="currentPage" :total-items="activities.length"
                aria-label="Activity pagination" items-label="activities" page-size-label="Activities per page:"
                class="mt-4" @update:current-page="goToPage" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { useMediaQuery } from '@vueuse/core';
import { ColumnsHr, ColumnsHrLabels, type ActivityTypeWithCount, type TableColumnsHr } from '../utils/types/types';
import { calculatePace, formatActivityDate, formatActivityTime, formatDistance, formatHeartrate, formatMetric } from '../utils/ui/index';
import { groupActivitiesByWeek, UNDATED_WEEK } from '~/utils/activity-dates';
import ListPagination from '~/components/ListPagination.vue';
import { useAppStore } from '~/utils/stores/app';
import { usePagination } from '~/composables/usePagination';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

import { Dragscrollrow } from '@/components/ui/dragscrollrow';

withDefaults(defineProps<{ active?: boolean }>(), { active: true });

const desktop = useMediaQuery('(min-width: 640px)');
const weeklyExpanded = ref(false);
function onWeeklyToggle(event: Event) {
    if (!desktop.value) weeklyExpanded.value = (event.target as HTMLDetailsElement).open;
}
const appStore = useAppStore();
const { activities: activitiesStore } = storeToRefs(appStore);
const selectedType = ref<string | undefined>(undefined);

const editableColumnsHr = computed(() => columnsHr.value.filter(c => c.edit));
const selectedColumnsHr = computed<ColumnsHr[]>({
    get() {
        return editableColumnsHr.value
            .filter(c => c.show)
            .map(c => c.name)
    },
    set(next) {
        const nextSet = new Set(next)
        columnsHr.value.forEach(c => {
            if (c.edit) c.show = nextSet.has(c.name)
        })
    },
});

const defaultColumnsHr: TableColumnsHr[] = [
    { name: ColumnsHr.WEEK, label: ColumnsHrLabels[ColumnsHr.WEEK], width: 20, show: true, edit: false },
    { name: ColumnsHr.WEEK_DISTANCE, label: ColumnsHrLabels[ColumnsHr.WEEK_DISTANCE], width: 20, show: true, edit: false, hideOnlyForActivities: ['WeightTraining'] },
    { name: ColumnsHr.PROGRESS, label: ColumnsHrLabels[ColumnsHr.PROGRESS], width: 90, show: false, edit: false, showOnlyForActivities: ['Run'] },
    { name: ColumnsHr.LP, label: ColumnsHrLabels[ColumnsHr.LP], width: 20, show: true, edit: false },
    { name: ColumnsHr.DATE, label: ColumnsHrLabels[ColumnsHr.DATE], width: 110, show: true, edit: true },
    { name: ColumnsHr.NAME, label: ColumnsHrLabels[ColumnsHr.NAME], show: true, edit: false },
    { name: ColumnsHr.TYPE, label: ColumnsHrLabels[ColumnsHr.TYPE], show: true, edit: true, showOnlyForActivities: ['all'] },
    { name: ColumnsHr.DISTANCE, label: ColumnsHrLabels[ColumnsHr.DISTANCE], width: 90, show: true, edit: true },
    { name: ColumnsHr.TIME, label: ColumnsHrLabels[ColumnsHr.TIME], show: true, edit: true },
    { name: ColumnsHr.PACE, label: ColumnsHrLabels[ColumnsHr.PACE], show: true, edit: true, showOnlyForActivities: ['Run'] },
    { name: ColumnsHr.AVG_MAX_HR, label: ColumnsHrLabels[ColumnsHr.AVG_MAX_HR], show: true, edit: true },
    { name: ColumnsHr.ELEV_GAIN, label: ColumnsHrLabels[ColumnsHr.ELEV_GAIN], show: true, edit: true },
]

const columnsHr = ref<TableColumnsHr[]>(structuredClone(defaultColumnsHr));

const activities = computed(() => {
    if (!selectedType.value || selectedType.value === 'all') {
        return activitiesStore.value;
    }

    return activitiesStore.value.filter((item) => {
        return (item.type || item.sport_type) === selectedType.value;
    });
});

const grouped = computed(() => groupActivitiesByWeek(activities.value));
const tableGroups = computed(() => groupActivitiesByWeek(activities.value, true));
const orderedActivities = computed(() => Object.values(tableGroups.value).flat());
const { pageSize, currentPage, pageItems, goToPage } = usePagination(orderedActivities);
const paginatedGrouped = computed(() => {
    const buckets = groupActivitiesByWeek(pageItems.value, true);
    // Weekly totals and progress always use the complete filtered history.
    for (const [key, bucket] of Object.entries(buckets)) {
        bucket.summary = grouped.value[key]?.summary ?? {};
    }
    return buckets;
});
const activityNumbers = computed(() => new Map(
    Object.values(tableGroups.value).flatMap((items) => items.map((activity, index) => [activity.id, items.length - index] as const))
));
watch(selectedType, () => goToPage(1));
const activityTypes = computed(() => getActivityTypes());

const allEditableSelected = computed(() =>
    editableColumnsHr.value.length > 0 && editableColumnsHr.value.every(c => c.show)
);

const columnsHrMap = computed(() =>
    Object.fromEntries(
        columnsHr.value.map(col => [col.name, col])
    ) as Record<ColumnsHr, TableColumnsHr>
);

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

function applyActivityVisibilityRules(column: TableColumnsHr, type: string) {
    const showOnly = column.showOnlyForActivities
    const hideOnly = column.hideOnlyForActivities

    const hasShowOnly = !!showOnly?.length
    const hasHideOnly = !!hideOnly?.length

    if (!hasShowOnly && !hasHideOnly) return

    let allowed = true

    if (hasShowOnly) {
        allowed = showOnly!.includes(type)
    }

    if (hasHideOnly) {
        allowed = allowed && !hideOnly!.includes(type)
    }

    column.show = allowed
    column.edit = allowed
}

function normalizeType(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const v = value.trim();
    return v ? v : undefined;
}

function filterByType(value: unknown) {
    const type = normalizeType(value)

    selectedType.value = type;

    if (!type) {
        columnsHr.value = structuredClone(defaultColumnsHr)
        return
    }

    for (const column of columnsHr.value) {
        applyActivityVisibilityRules(column, type)
    }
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

function showColumnHr(name: ColumnsHr): boolean {
    return columnsHrMap.value[name]?.show ?? false;
}

function toggleAllEditable() {
    const next = !allEditableSelected.value;

    columnsHr.value.forEach(c => {
        if (c.edit) c.show = next;
    })
}
function isNumericColumn(name: ColumnsHr): boolean {
    return [ColumnsHr.LP, ColumnsHr.DISTANCE, ColumnsHr.TIME, ColumnsHr.PACE, ColumnsHr.AVG_MAX_HR, ColumnsHr.ELEV_GAIN].includes(name);
}
</script>

<style scoped>
td { vertical-align: middle; }
tbody tr:hover td { background-color: hsl(var(--muted) / 0.5); }
</style>
