<template>
    <div>
        <Teleport v-if="!embedded" defer to="#filterByType">
          <div class="flex flex-wrap items-center gap-2 sm:gap-3">
            <div class="flex w-48 min-w-0 max-w-full items-center gap-2">
                <div class="min-w-0 flex-1">
                    <Select v-model="selectedColumnsHr" multiple :disabled="!prefs.canEdit.value">
                        <SelectTrigger :aria-label="`Columns (${selectedColumnsHr.length} selected)`">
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
                <PreferenceResetButton scope="table" />
            </div>
          </div>
        </Teleport>
        <div class="activity-card p-3 sm:p-5">
            <div class="mb-4 flex flex-wrap items-end gap-2">
                <FormField :id="searchId" v-slot="{ controlAttrs }" label="Search activities" class="w-80 max-w-full"><Input v-bind="controlAttrs" v-model="search" type="search" placeholder="Activity name" /></FormField>
                <Button v-if="search" variant="outline" @click="search = ''">Clear search</Button>
                <p class="text-sm text-muted-foreground" role="status">{{ orderedActivities.length }} results</p>
            </div>
            <p v-if="search.trim()" class="mb-3 text-sm text-muted-foreground">Search limits the activity list only. Weekly totals and Progress are unchanged.</p>
            <p v-if="activities.length && !orderedActivities.length" class="p-3 text-sm text-muted-foreground" role="status">No activities match this search. Clear search to show all activities in this period.</p>
            <p v-if="!activities.length" class="p-3 text-sm text-muted-foreground" role="status">No activities match the selected sport and period.</p>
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
                                            <b>{{ formatSportDistance(distance, String(type)) }}</b><br>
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
                                                <span v-if="progressByWeek[weekKey]?.[type]" class="flex items-center justify-center gap-1" :class="progressByWeek[weekKey]![type]!.direction === 'up' ? 'text-green-700' : progressByWeek[weekKey]![type]!.direction === 'down' ? 'text-red-700' : 'text-muted-foreground'">
                                                    <b>{{ progressByWeek[weekKey]![type]!.label }}</b>
                                                    <span aria-hidden="true">{{ { up: '↑', down: '↓', same: '–' }[progressByWeek[weekKey]![type]!.direction] }}</span>
                                                </span>
                                                <span v-else class="text-muted-foreground" aria-label="No previous week data">—</span>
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
                                        {{ sportDefinition(act).label }}
                                    </td>
                                    <td
                                        v-if="showColumnHr(ColumnsHr.DISTANCE)"
                                        class="px-4 py-2 border-b border-border text-right whitespace-nowrap tabular-nums"
                                        :class="{ 'bg-muted/30': index % 2 === 0 }">
                                        {{ formatSportDistance(act.distance, activityType(act)) }}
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
                v-model:page-size="pageSize" :current-page="currentPage" :total-items="orderedActivities.length"
                aria-label="Activity pagination" items-label="activities" page-size-label="Activities per page:" :show-page-size="!embedded"
                class="mt-4" @update:current-page="goToPage" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import FormField from '../shared/FormField.vue';
import { searchActivities } from '~/utils/activities/activity-search';
import { useNow } from '@vueuse/core';
import { activityType, filterActivitiesByPeriod } from '~/utils/activities/activity-charts';
import PreferenceResetButton from '../preferences/PreferenceResetButton.vue';
import { weeklyActivityProgress } from '~/utils/activities/activity-progress';
import { storeToRefs } from 'pinia';
import { ColumnsHr, ColumnsHrLabels, type TableColumnsHr, type ActivityModel } from '#shared/types/domain';
import { calculatePace, formatActivityDate, formatActivityTime, formatSportDistance, formatHeartrate, formatMetric } from '../../utils/formatting';
import { groupActivitiesByWeek, UNDATED_WEEK, toLocalDate } from '~/utils/activities/activity-dates';
import ListPagination from '~/components/shared/ListPagination.vue';
import StickyTableScroll from '~/components/shared/StickyTableScroll.vue';
import { useAppStore } from '~/stores/app';
import { usePagination } from '~/composables/usePagination';
import type { TablePreferences } from '~/utils/preferences/interface-preferences';
import { preferredTableColumns } from '~/utils/preferences/interface-preferences';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

import { sportDefinition, matchesSport } from '#shared/utils/sports';
const props = withDefaults(defineProps<{ active?: boolean; embedded?: boolean; records?: ActivityModel[]; comparisonRecords?: ActivityModel[]; settings?: TablePreferences; filterKey?: string; sport?: string }>(), { active: true, embedded: false, records: undefined, comparisonRecords: undefined, settings: undefined, filterKey: '', sport: undefined });

const appStore = useAppStore();
const { activities: activitiesStore } = storeToRefs(appStore);
const prefs = useInterfacePreferences();
const tableSettings = computed(() => props.embedded && props.settings ? props.settings : prefs.state.value.table);
const selectedType = computed(() => props.sport ?? prefs.state.value.activityFilters.type);
const period = computed(() => prefs.state.value.activityFilters.period);
const now = useNow({ interval: 60_000 });
const today = computed(() => toLocalDate(now.value.toISOString()));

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

const defaultColumnsHr = computed<TableColumnsHr[]>(() => [
    { name: ColumnsHr.WEEK, label: ColumnsHrLabels[ColumnsHr.WEEK], width: 20, show: true, edit: false },
    { name: ColumnsHr.WEEK_DISTANCE, label: ColumnsHrLabels[ColumnsHr.WEEK_DISTANCE], width: 20, show: true, edit: false, hideOnlyForActivities: ['WeightTraining'] },
    { name: ColumnsHr.PROGRESS, label: ColumnsHrLabels[ColumnsHr.PROGRESS], width: 90, show: true, edit: true, hideOnlyForActivities: ['all'] },
    { name: ColumnsHr.LP, label: ColumnsHrLabels[ColumnsHr.LP], width: 20, show: true, edit: false },
    { name: ColumnsHr.DATE, label: ColumnsHrLabels[ColumnsHr.DATE], width: 110, show: true, edit: true },
    { name: ColumnsHr.NAME, label: ColumnsHrLabels[ColumnsHr.NAME], show: true, edit: false },
    { name: ColumnsHr.TYPE, label: ColumnsHrLabels[ColumnsHr.TYPE], show: true, edit: true, showOnlyForActivities: ['all'] },
    { name: ColumnsHr.DISTANCE, label: ColumnsHrLabels[ColumnsHr.DISTANCE], width: 90, show: true, edit: true },
    { name: ColumnsHr.TIME, label: ColumnsHrLabels[ColumnsHr.TIME], show: true, edit: true },
    { name: ColumnsHr.PACE, label: selectedType.value === 'Ride' ? 'Speed' : selectedType.value === 'Swim' ? 'Pace /100 m' : ColumnsHrLabels[ColumnsHr.PACE], show: true, edit: true, showOnlyForActivities: ['Run', 'Ride', 'Swim'] },
    { name: ColumnsHr.AVG_MAX_HR, label: ColumnsHrLabels[ColumnsHr.AVG_MAX_HR], show: true, edit: true },
    { name: ColumnsHr.ELEV_GAIN, label: ColumnsHrLabels[ColumnsHr.ELEV_GAIN], show: true, edit: true },
])

const columnsHr = computed(() => preferredTableColumns(defaultColumnsHr.value.map(column => column.name === ColumnsHr.PROGRESS && !sportDefinition(selectedType.value).distance ? { ...column, show: false, edit: false, hideOnlyForActivities: [selectedType.value] } : column), selectedType.value, tableSettings.value.columns));

const activities = computed(() => props.embedded && props.records ? props.records : filterActivitiesByPeriod(
    activitiesStore.value, period.value, selectedType.value, new Date(today.value + 'T12:00:00'), true, prefs.state.value.activityFilters.range,
));
const comparisonGroups = computed(() => groupActivitiesByWeek((props.comparisonRecords ?? props.records ?? activitiesStore.value)
    .filter(item => selectedType.value === 'all' || matchesSport(item, selectedType.value))));

const grouped = computed(() => groupActivitiesByWeek(activities.value));
const tableGroups = computed(() => groupActivitiesByWeek(activities.value, true));
const search = ref('');
const searchId = useId();
const orderedActivities = computed(() => searchActivities(Object.values(tableGroups.value).flat(), search.value));
const { pageSize, currentPage, pageItems, goToPage } = usePagination(orderedActivities);
watch(search, () => goToPage(1), { flush: 'sync' });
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
watch([selectedType, period, () => JSON.stringify(prefs.state.value.activityFilters.range), () => props.filterKey], () => goToPage(1));

const allEditableSelected = computed(() =>
    editableColumnsHr.value.length > 0 && editableColumnsHr.value.every(c => c.show)
);

const columnsHrMap = computed(() =>
    Object.fromEntries(
        columnsHr.value.map(col => [col.name, col])
    ) as Record<ColumnsHr, TableColumnsHr>
);


const progressByWeek = computed(() => Object.fromEntries(Object.entries(grouped.value).map(([week, bucket]) => [week,
    Object.fromEntries(Object.keys(bucket.summary).map(type => [type, weeklyActivityProgress(comparisonGroups.value, week, type)]))
])));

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
