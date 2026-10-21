<template>
    <div>
        <Teleport v-if="!embedded" defer to="#filterByType">
          <div class="flex flex-wrap items-center gap-2 sm:gap-3">
            <div v-show="active" class="grid w-96 max-w-full grid-cols-2 items-center gap-2 sm:gap-3">
                <div class="min-w-0">
                    <Select v-model="selectedType" :disabled="!prefs.canEdit.value">
                        <SelectTrigger class="w-full min-w-0 px-2 sm:px-3" aria-label="Activity type">
                            <SelectValue
                                :placeholder="`Select a type - all (${activitiesStore.length})`"
                                class="hidden text-black dark:text-white sm:inline" />
                            <span class="min-w-0 truncate sm:hidden">{{ !selectedType || selectedType === 'all' ? `All (${activitiesStore.length})` : selectedType }}</span>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem v-if="selectedType !== 'all' && !activityTypes.some(item => item.type === selectedType)" :value="selectedType">{{ selectedType }} (0)</SelectItem>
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
                    <Select v-model="selectedColumnsHr" multiple :disabled="!prefs.canEdit.value">
                        <SelectTrigger class="w-full min-w-0 px-2 sm:px-3" :aria-label="`Columns (${selectedColumnsHr.length} selected)`">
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
            <SavedActivityViews view="table" quick-target="#tableSavedViews" @applied="goToPage(1)" />
          </div>
        </Teleport>
        <div class="activity-card p-3 sm:p-5">
            <StickyTableScroll>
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
            </StickyTableScroll>
            <ListPagination
                v-model:page-size="pageSize" :current-page="currentPage" :total-items="activities.length"
                aria-label="Activity pagination" items-label="activities" page-size-label="Activities per page:" :show-page-size="!embedded"
                class="mt-4" @update:current-page="goToPage" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { storeToRefs } from 'pinia';
import SavedActivityViews from './SavedActivityViews.vue';
import { ColumnsHr, ColumnsHrLabels, type ActivityTypeWithCount, type TableColumnsHr, type ActivityModel } from '../utils/types/types';
import { calculatePace, formatActivityDate, formatActivityTime, formatDistance, formatHeartrate, formatMetric } from '../utils/ui/index';
import { groupActivitiesByWeek, UNDATED_WEEK } from '~/utils/activity-dates';
import ListPagination from '~/components/ListPagination.vue';
import StickyTableScroll from '~/components/StickyTableScroll.vue';
import { useAppStore } from '~/utils/stores/app';
import { usePagination } from '~/composables/usePagination';
import type { TablePreferences } from '~/utils/interface-preferences';
import { preferredTableColumns } from '~/utils/interface-preferences';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const props = withDefaults(defineProps<{ active?: boolean; embedded?: boolean; records?: ActivityModel[]; settings?: TablePreferences; filterKey?: string }>(), { active: true, embedded: false, records: undefined, settings: undefined, filterKey: '' });

const appStore = useAppStore();
const { activities: activitiesStore } = storeToRefs(appStore);
const prefs = useInterfacePreferences();
const tableSettings = computed(() => props.embedded && props.settings ? props.settings : prefs.state.value.table);
const selectedType = computed({ get: () => tableSettings.value.type, set: value => { if (!props.embedded) prefs.update({ 'table.type': value }); } });

const editableColumnsHr = computed(() => columnsHr.value.filter(c => c.edit));
const selectedColumnsHr = computed<ColumnsHr[]>({
    get() {
        return editableColumnsHr.value
            .filter(c => c.show)
            .map(c => c.name)
    },
    set(next) {
        const editable = new Set(editableColumnsHr.value.map(column => column.name));
        const unavailable = tableSettings.value.columns.filter(id => !editable.has(id as ColumnsHr));
        if (!props.embedded) prefs.update({ 'table.columns': [...unavailable, ...next] });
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

const columnsHr = computed(() => preferredTableColumns(defaultColumnsHr, selectedType.value, tableSettings.value.columns));

const activities = computed(() => {
    if (!selectedType.value || selectedType.value === 'all') {
        return props.records ?? activitiesStore.value;
    }

    return (props.records ?? activitiesStore.value).filter((item) => {
        return (item.type || item.sport_type) === selectedType.value;
    });
});

const grouped = computed(() => groupActivitiesByWeek(activities.value));
const tableGroups = computed(() => groupActivitiesByWeek(activities.value, true));
const orderedActivities = computed(() => Object.values(tableGroups.value).flat());
const { pageSize, currentPage, pageItems, goToPage } = usePagination(orderedActivities);
watch(() => tableSettings.value.pageSize, value => { pageSize.value = value; }, { immediate: true, flush: 'sync' });
watch(pageSize, value => { if (!props.embedded && value !== prefs.state.value.table.pageSize) prefs.update({ 'table.pageSize': value }); }, { flush: 'sync' });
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
watch([selectedType, () => props.filterKey], () => goToPage(1));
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
    selectedColumnsHr.value = allEditableSelected.value ? [] : editableColumnsHr.value.map(column => column.name);
}
function isNumericColumn(name: ColumnsHr): boolean {
    return [ColumnsHr.LP, ColumnsHr.DISTANCE, ColumnsHr.TIME, ColumnsHr.PACE, ColumnsHr.AVG_MAX_HR, ColumnsHr.ELEV_GAIN].includes(name);
}
</script>

<style scoped>
td { vertical-align: middle; }
tbody tr:hover td { background-color: hsl(var(--muted) / 0.5); }
</style>
