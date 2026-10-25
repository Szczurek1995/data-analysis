<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';
import type { ActivityModel } from '#shared/types/domain';
import type { GoalMetric, RecurringGoal } from '#shared/types/training';
import { goalProgress } from '~/utils/training/metrics';
import { formatSportDistance, formatDuration } from '~/utils/formatting';
import { Button } from '@/components/ui/button/index';
import { Input } from '@/components/ui/input/index';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select/index';
import TrainingStatus from './TrainingStatus.vue';
import DashboardBlockHeader from '../dashboard/DashboardBlockHeader.vue';
import FormField from '../shared/FormField.vue';
import DeleteButton from '../shared/DeleteButton.vue';
import { sportDefinition, sportOptions } from '#shared/utils/sports';
import { useAppStore } from '~/stores/app';
const store = useAppStore();
const options = computed(() => sportOptions(store.activities));
const selectedSport = ref('all');
const props = withDefaults(defineProps<{ activities: ActivityModel[]; title?: string; sport?: string }>(), { title: 'Training goals', sport: 'all' });
const data = useFirestoreData(), training = data.training;
const now = useNow({ interval: 60_000 });
const period = ref<RecurringGoal['period']>('week'), metric = ref<GoalMetric>('seconds'), target = ref<number | string>(150), error = ref('');
const unit = computed(() => metric.value === 'distance' ? sportDefinition(selectedSport.value).unit : metric.value === 'seconds' ? 'minutes' : 'sessions');
const rows = computed(() => training.goals.value.filter(goal => props.sport === 'all' || (goal.sport ?? 'Run') === props.sport).map(goal => ({ ...goal, ...goalProgress(goal, props.activities, now.value) })));
const canEdit = computed(() => data.ready.value && training.loaded.value && !training.busy.value);
watch(data.uid, () => { error.value = ''; target.value = 150; selectedSport.value = props.sport; });
watch(() => props.sport, value => { selectedSport.value = value; }, { immediate: true });
watch(selectedSport, value => { if (!sportDefinition(value).distance && metric.value === 'distance') metric.value = 'seconds'; });
function format(kind: GoalMetric, value: number | null, sport = 'Run') { return kind === 'distance' ? formatSportDistance(value, sport) : kind === 'seconds' ? formatDuration(value) : value === null ? '—' : `${value} sessions`; }
async function save() {
  try {
    await training.saveGoal({ id: training.goals.value.find(goal => (goal.sport ?? 'Run') === selectedSport.value && goal.period === period.value && goal.metric === metric.value)?.id ?? [selectedSport.value, period.value, metric.value].join('-'), sport: selectedSport.value, period: period.value, metric: metric.value, target: Number(target.value) * (metric.value === 'distance' ? (sportDefinition(selectedSport.value).unit === 'm' ? 1 : 1000) : metric.value === 'seconds' ? 60 : 1) });
    error.value = '';
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not save goal.'; }
}
async function remove(id: string) {
  try { await training.deleteGoal(id); error.value = ''; }
  catch { error.value = 'Could not delete goal. Please retry.'; }
}
</script>
<template>
  <section class="activity-card min-w-0 space-y-4 p-4 sm:p-6" :aria-label="title">
    <DashboardBlockHeader :title="title">Recurring goals for the current calendar week or month · each goal uses its own sport scope and current calendar period.</DashboardBlockHeader>
    <TrainingStatus />
    <div v-for="goal in rows" :key="goal.id" class="space-y-2 rounded-lg border border-border p-3">
      <div class="flex flex-wrap items-center justify-between gap-2"><span class="text-sm font-semibold">{{ goal.sport === 'all' ? 'All sports' : sportDefinition(goal.sport ?? 'Run').label }} · {{ goal.period === 'week' ? 'Weekly' : 'Monthly' }} {{ goal.metric === 'seconds' ? 'time' : goal.metric }}</span><DeleteButton :disabled="!canEdit" :aria-label="`Delete ${goal.period} ${goal.metric} goal`" @click="remove(goal.id)" /></div>
      <p class="text-sm">{{ format(goal.metric, goal.value, goal.sport) }} / {{ format(goal.metric, goal.target, goal.sport) }} · {{ goal.percent === null ? 'No metric data' : `${goal.percent.toFixed(0)}%` }}</p>
      <progress :value="Math.min(100, goal.percent ?? 0)" max="100" class="h-2 w-full accent-primary" :aria-label="`${goal.period} ${goal.metric} goal progress`" />
      <p class="text-xs text-muted-foreground">{{ goal.range.start }} – {{ goal.range.end }}</p>
    </div>
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="save">
      <FormField v-slot="{ controlAttrs }" label="Goal sport" class="w-40 max-w-full"><Select v-model="selectedSport" :disabled="!canEdit"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All sports</SelectItem><SelectItem v-for="option in options" :key="option.id" :value="option.id">{{ option.label }}</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" label="Goal period" class="w-32 max-w-full"><Select :model-value="period" :disabled="!canEdit" @update:model-value="period = $event as RecurringGoal['period']"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="week">Week</SelectItem><SelectItem value="month">Month</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" label="Goal metric" class="w-36 max-w-full"><Select :model-value="metric" :disabled="!canEdit" @update:model-value="metric = $event as GoalMetric"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem v-if="selectedSport !== 'all' && sportDefinition(selectedSport).distance" value="distance">Distance</SelectItem><SelectItem value="seconds">Time</SelectItem><SelectItem value="count">Sessions</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" :label="`Target (${unit})`" class="w-32 max-w-full"><Input v-bind="controlAttrs" v-model="target" type="number" required :min="metric === 'count' ? 1 : 0.01" :step="metric === 'count' ? 1 : 'any'" /></FormField>
      <Button type="submit" :disabled="!canEdit">Save goal</Button>
    </form>
    <p class="text-xs text-muted-foreground">Saving the same sport, period and metric updates that goal.</p>
    <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
  </section>
</template>
