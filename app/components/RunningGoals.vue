<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';
import type { ActivityModel } from '#shared/types/domain';
import type { GoalMetric, RunningGoal } from '#shared/types/training';
import { goalProgress } from '~/utils/running';
import { formatDistance, formatDuration } from '~/utils/ui';
import { Button } from '@/components/ui/button';
import TrainingStatus from './TrainingStatus.vue';
const props = defineProps<{ activities: ActivityModel[]; embedded?: boolean }>();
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
  <section class="min-w-0 space-y-4" :class="embedded ? 'rounded-lg border border-border p-4' : 'activity-card p-4 sm:p-6'" aria-label="Running goals">
    <div><h3 v-if="!embedded" class="text-lg font-bold">Running goals</h3><p class="mt-1 text-sm text-muted-foreground">Recurring goals for the current calendar week or month · all runs, independent of activity filters.</p></div>
    <TrainingStatus />
    <div v-for="goal in rows" :key="goal.id" class="space-y-2 rounded-lg border border-border p-3">
      <div class="flex flex-wrap items-center justify-between gap-2"><span class="text-sm font-semibold">{{ goal.period === 'week' ? 'Weekly' : 'Monthly' }} {{ goal.metric === 'seconds' ? 'time' : goal.metric }}</span><Button size="sm" variant="ghost" :disabled="!canEdit" :aria-label="`Delete ${goal.period} ${goal.metric} goal`" @click="remove(goal.id)">Delete</Button></div>
      <p class="text-sm">{{ format(goal.metric, goal.value) }} / {{ format(goal.metric, goal.target) }} · {{ goal.percent === null ? 'No metric data' : `${goal.percent.toFixed(0)}%` }}</p>
      <progress :value="Math.min(100, goal.percent ?? 0)" max="100" class="h-2 w-full accent-primary" :aria-label="`${goal.period} ${goal.metric} goal progress`" />
      <p class="text-xs text-muted-foreground">{{ goal.range.start }} – {{ goal.range.end }}</p>
    </div>
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="save">
      <label class="text-sm">Goal period<select v-model="period" class="mt-1 block rounded-md border border-border bg-background p-2"><option value="week">Week</option><option value="month">Month</option></select></label>
      <label class="text-sm">Goal metric<select v-model="metric" class="mt-1 block rounded-md border border-border bg-background p-2"><option value="distance">Distance</option><option value="seconds">Time</option><option value="count">Runs</option></select></label>
      <label class="min-w-0 text-sm">Target ({{ unit }})<input v-model="target" type="number" required :min="metric === 'count' ? 1 : 0.01" :step="metric === 'count' ? 1 : 'any'" class="mt-1 block w-32 max-w-full rounded-md border border-border bg-background p-2"></label>
      <Button type="submit" :disabled="!canEdit">Save goal</Button>
    </form>
    <p class="text-xs text-muted-foreground">Saving the same period and metric updates that goal.</p>
    <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
  </section>
</template>
