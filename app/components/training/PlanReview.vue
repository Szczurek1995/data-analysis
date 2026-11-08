<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Check, Pencil } from 'lucide-vue-next';
import type { ProposedWorkout } from '#shared/types/training';
import { proposalIds, validDay, validateProposedWorkout } from '#shared/utils/training';
import { Button } from '@/components/ui/button';
import TrainingStatus from './TrainingStatus.vue';
import WorkoutFields from './WorkoutFields.vue';
import CheckboxField from '../shared/CheckboxField.vue';
import DeleteButton from '../shared/DeleteButton.vue';
import { localDay } from '~/utils/training/metrics';
const props = defineProps<{ proposals: ProposedWorkout[]; sourceId: string; rejectedProposalIds?: number[] }>();
const data = useFirestoreData(), training = data.training;
type DraftProposal = { id: number; workout: ProposedWorkout; expanded: boolean };
const reviewId = useId();
const draft = ref<DraftProposal[]>([]), replaceIds = ref<string[]>([]), error = ref('');
const locallyApproved = ref<number[]>([]), locallyCompleted = ref(false), saving = ref(false), notice = ref('');
const locallyRejected = ref<number[]>([]);
watch(() => [props.sourceId, data.uid.value], () => {
  draft.value = props.proposals.map((proposal, id) => ({ id, workout: validateProposedWorkout(proposal), expanded: false }));
  replaceIds.value = []; error.value = ''; locallyApproved.value = []; locallyRejected.value = []; locallyCompleted.value = false; notice.value = ''; saving.value = false;
}, { immediate: true });
const plan = computed(() => training.plans.value.find(plan => plan.id === props.sourceId));
const published = computed(() => locallyCompleted.value || (!!plan.value && plan.value.completed !== false));
const approvedIds = computed(() => new Set([...(plan.value?.approvedProposalIds ?? []), ...locallyApproved.value]));
const rejectedIds = computed(() => new Set([...proposalIds(props.rejectedProposalIds), ...locallyRejected.value]));
const pending = computed(() => draft.value.filter(row => !approvedIds.value.has(row.id) && !rejectedIds.value.has(row.id)));
const busy = computed(() => saving.value || training.busy.value || data.analysisBusy.value);
const canPublish = computed(() => data.ready.value && training.loaded.value && !busy.value);
const canReject = computed(() => !busy.value && (data.pendingAnalysis.value?.id === props.sourceId || (data.ready.value && training.loaded.value)));
const conflicts = computed(() => training.workouts.value.filter(row => row.activityId === null && !row.skipped && pending.value.some(proposal => proposal.workout.date === row.date)));
async function reject(rows: DraftProposal[]) {
  if (!canReject.value || !rows.length) return;
  const owner = data.uid.value, sourceId = props.sourceId;
  const current = () => owner === data.uid.value && sourceId === props.sourceId;
  const ids = rows.map(row => row.id);
  saving.value = true; error.value = '';
  try {
    const unsaved = data.pendingAnalysis.value;
    if (unsaved?.id === sourceId) {
      data.rememberAnalysis({ ...unsaved, rejectedProposalIds: [...new Set([...proposalIds(unsaved.rejectedProposalIds), ...ids])] });
    } else await training.rejectProposals(sourceId, ids);
    if (!current()) return;
    locallyRejected.value.push(...ids);
    replaceIds.value = replaceIds.value.filter(id => conflicts.value.some(row => row.id === id));
    notice.value = `${ids.length === 1 ? 'Proposed workout' : 'Proposed workouts'} rejected.`;
  } catch (cause) { if (current()) error.value = cause instanceof Error ? cause.message : 'Could not reject the proposed workouts.'; }
  finally { if (current()) saving.value = false; }
}
async function publish(rows = pending.value, complete = true) {
  if (!canPublish.value || !rows.length) return;
  const owner = data.uid.value, sourceId = props.sourceId;
  const current = () => owner === data.uid.value && sourceId === props.sourceId;
  saving.value = true;
  try {
    if (rows.some(row => !validDay(row.workout.date))) throw new Error('Choose valid training dates.');
    await training.publishPlan(sourceId, `Training plan · ${localDay(new Date())}`, rows.map(row => row.workout), replaceIds.value.filter(id => conflicts.value.some(conflict => conflict.id === id && rows.some(row => row.workout.date === conflict.date))), { proposalIds: rows.map(row => row.id), complete });
    if (!current()) return;
    locallyApproved.value.push(...rows.map(row => row.id));
    locallyCompleted.value = complete;
    notice.value = `${rows.length === 1 ? 'Workout' : 'Workouts'} added to the calendar.`;
    error.value = '';
  } catch (cause) { if (current()) error.value = cause instanceof Error ? cause.message : 'Could not save the plan.'; }
  finally { if (current()) saving.value = false; }
}
</script>
<template>
  <section v-if="!published && pending.length" class="mt-5 space-y-4 rounded-xl border border-primary/40 p-4" aria-label="Review proposed training plan">
    <h3 class="font-bold">Review proposed training plan</h3>
    <TrainingStatus />
    <p class="text-sm text-muted-foreground">Review dates and targets before adding this proposal to your calendar. Changes are applied only when you approve them.</p>
    <p v-if="notice" role="status" class="text-sm">{{ notice }}</p>
    <fieldset :disabled="busy" class="min-w-0 space-y-3">
      <div v-for="row in pending" :key="row.id" class="relative min-w-0 rounded-lg border border-border p-3">
        <details :id="`${reviewId}-proposal-${row.id}`" :open="row.expanded" class="min-w-0" @toggle="row.expanded = ($event.target as HTMLDetailsElement).open">
          <summary class="cursor-pointer pr-28 text-sm font-medium [overflow-wrap:anywhere]">{{ row.workout.date }} · {{ row.workout.kind || 'Workout' }}</summary>
          <div class="mt-3"><WorkoutFields v-model="row.workout" /></div>
        </details>
        <div class="absolute right-2 top-2 flex items-center gap-1">
          <Button type="button" size="icon-sm" variant="outline" :disabled="!canPublish" :aria-label="`Approve proposed workout: ${row.workout.date} · ${row.workout.kind || 'Workout'}`" title="Approve and add this workout to calendar" @click="publish([row], pending.length === 1)"><Check aria-hidden="true" /></Button>
          <Button type="button" size="icon-sm" variant="outline" :disabled="busy" :aria-label="`Edit proposed workout: ${row.workout.date} · ${row.workout.kind || 'Workout'}`" :aria-controls="`${reviewId}-proposal-${row.id}`" :aria-expanded="row.expanded" title="Edit proposed workout" @click="row.expanded = !row.expanded"><Pencil aria-hidden="true" /></Button>
          <DeleteButton icon-only size="icon-sm" variant="destructive-outline" :disabled="!canReject" :aria-label="`Remove proposed workout: ${row.workout.date} · ${row.workout.kind || 'Workout'}`" title="Remove proposed workout" @click="reject([row])" />
        </div>
      </div>
      <div v-if="conflicts.length" class="space-y-2 rounded-lg bg-muted p-3">
        <p class="text-sm">Workouts already exist on these dates. Select any you want to replace; unchecked workouts and their notes stay unchanged.</p>
        <CheckboxField v-for="row in conflicts" :key="row.id" v-model:values="replaceIds" :value="row.id" :disabled="busy">Replace {{ row.date }} · {{ row.kind }}{{ row.notes ? ' (includes notes)' : '' }}</CheckboxField>
      </div>
    </fieldset>
    <div class="flex flex-wrap items-center gap-3">
      <Button :disabled="!pending.length || !canPublish" @click="publish()">Approve and add to calendar</Button>
      <DeleteButton size="default" variant="destructive-outline" :disabled="!pending.length || !canReject" @click="reject(pending)">Reject all proposed workouts</DeleteButton>
    </div>
    <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
  </section>
</template>
