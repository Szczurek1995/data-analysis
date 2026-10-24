<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';
import type { ActivityModel } from '#shared/types/domain';
import type { GoalMetric, RunningGoal } from '#shared/types/training';
import { goalProgress } from '~/utils/running';
import { formatDistance, formatDuration } from '~/utils/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TrainingStatus from './TrainingStatus.vue';
import DashboardBlockHeader from './custom/DashboardBlockHeader.vue';
import FormField from './FormField.vue';
import DeleteButton from './DeleteButton.vue';
const props = withDefaults(defineProps<{ activities: ActivityModel[]; title?: string }>(), { title: 'Running goals' });
const data = useFirestoreData(), training = data.training;
const now = useNow({ interval: 60_000 });
const period = ref<RunningGoal['period']>('week'), metric = ref<GoalMetric>('distance'), target = ref<number | string>(20), error = ref('');
const unit = computed(() => metric.value === 'distance' ? 'km' : metric.value === 'seconds' ? 'minutes' : 'runs');
const rows = computed(() => training.goals.value.map(goal => ({ ...goal, ...goalProgress(goal, props.activities, now.value) })));
const canEdit = computed(() => data.ready.value && training.loaded.value && !training.busy.value);
watch(data.uid, () => { error.value = ''; target.value = 20; });
function format(kind: GoalMetric, value: number | null) { return kind === 'distance' ? formatDistance(value) : kind === 'seconds' ? formatDuration(value) : value === null ? '—' : `${value} runs`; }
async function save() {
  try {
    await training.saveGoal({ id: `${period.value}-${metric.value}`, period: period.value, metric: metric.value, target: Number(target.value) * (metric.value === 'distance' ? 1000 : metric.value === 'seconds' ? 60 : 1) });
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
    <DashboardBlockHeader :title="title">Recurring goals for the current calendar week or month · all runs, independent of activity filters.</DashboardBlockHeader>
    <TrainingStatus />
    <div v-for="goal in rows" :key="goal.id" class="space-y-2 rounded-lg border border-border p-3">
      <div class="flex flex-wrap items-center justify-between gap-2"><span class="text-sm font-semibold">{{ goal.period === 'week' ? 'Weekly' : 'Monthly' }} {{ goal.metric === 'seconds' ? 'time' : goal.metric }}</span><DeleteButton :disabled="!canEdit" :aria-label="`Delete ${goal.period} ${goal.metric} goal`" @click="remove(goal.id)" /></div>
      <p class="text-sm">{{ format(goal.metric, goal.value) }} / {{ format(goal.metric, goal.target) }} · {{ goal.percent === null ? 'No metric data' : `${goal.percent.toFixed(0)}%` }}</p>
      <progress :value="Math.min(100, goal.percent ?? 0)" max="100" class="h-2 w-full accent-primary" :aria-label="`${goal.period} ${goal.metric} goal progress`" />
      <p class="text-xs text-muted-foreground">{{ goal.range.start }} – {{ goal.range.end }}</p>
    </div>
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="save">
      <FormField v-slot="{ controlAttrs }" label="Goal period" class="w-32 max-w-full"><Select :model-value="period" :disabled="!canEdit" @update:model-value="period = $event as RunningGoal['period']"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="week">Week</SelectItem><SelectItem value="month">Month</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" label="Goal metric" class="w-36 max-w-full"><Select :model-value="metric" :disabled="!canEdit" @update:model-value="metric = $event as GoalMetric"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="distance">Distance</SelectItem><SelectItem value="seconds">Time</SelectItem><SelectItem value="count">Runs</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" :label="`Target (${unit})`" class="w-32 max-w-full"><Input v-bind="controlAttrs" v-model="target" type="number" required :min="metric === 'count' ? 1 : 0.01" :step="metric === 'count' ? 1 : 'any'" /></FormField>
      <Button type="submit" :disabled="!canEdit">Save goal</Button>
    </form>
    <p class="text-xs text-muted-foreground">Saving the same period and metric updates that goal.</p>
    <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
  </section>
</template>
