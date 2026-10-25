<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { ProposedWorkout } from '#shared/types/training';
import { validDay, validateProposedWorkout } from '#shared/utils/training';
import { Button } from '@/components/ui/button';
import TrainingStatus from './TrainingStatus.vue';
import WorkoutFields from './WorkoutFields.vue';
import CheckboxField from '../shared/CheckboxField.vue';
import DeleteButton from '../shared/DeleteButton.vue';
import { localDay } from '~/utils/training/metrics';
const props = defineProps<{ proposals: ProposedWorkout[]; sourceId: string }>();
const data = useFirestoreData(), training = data.training;
const draft = ref<ProposedWorkout[]>([]), replaceIds = ref<string[]>([]), error = ref('');
watch(() => [props.sourceId, data.uid.value], () => { draft.value = props.proposals.map(validateProposedWorkout); replaceIds.value = []; error.value = ''; }, { immediate: true });
const published = computed(() => training.plans.value.some(plan => plan.id === props.sourceId));
const conflicts = computed(() => training.workouts.value.filter(row => row.activityId === null && !row.skipped && draft.value.some(proposal => proposal.date === row.date)));
async function publish() {
  try {
    if (draft.value.some(row => !validDay(row.date))) throw new Error('Choose valid training dates.');
    await training.publishPlan(props.sourceId, `Training plan · ${localDay(new Date())}`, draft.value, replaceIds.value.filter(id => conflicts.value.some(row => row.id === id)));
    error.value = '';
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not save the plan.'; }
}
</script>
<template>
  <section class="mt-5 space-y-4 rounded-xl border border-primary/40 p-4" aria-label="Review proposed training plan">
    <h3 class="font-bold">Review proposed training plan</h3>
    <TrainingStatus />
    <p v-if="published" role="status" class="text-sm">This proposal has been added to the calendar. Edit its workouts there.</p>
    <template v-else>
      <p class="text-sm text-muted-foreground">Review dates and targets before adding this proposal to your calendar. Changes are applied only when you approve them.</p>
      <fieldset :disabled="training.busy.value" class="min-w-0 space-y-3">
        <details v-for="(row, index) in draft" :key="index" class="min-w-0 rounded-lg border border-border p-3">
          <summary class="cursor-pointer text-sm font-medium">{{ row.date }} · {{ row.kind || 'Workout' }}</summary>
          <div class="mt-3 space-y-3"><WorkoutFields v-model="draft[index]!" /><DeleteButton @click="draft.splice(index, 1)">Remove proposed workout</DeleteButton></div>
        </details>
        <div v-if="conflicts.length" class="space-y-2 rounded-lg bg-muted p-3">
          <p class="text-sm">Workouts already exist on these dates. Select any you want to replace; unchecked workouts and their notes stay unchanged.</p>
          <CheckboxField v-for="row in conflicts" :key="row.id" v-model:values="replaceIds" :value="row.id" :disabled="training.busy.value">Replace {{ row.date }} · {{ row.kind }}{{ row.notes ? ' (includes notes)' : '' }}</CheckboxField>
        </div>
      </fieldset>
      <Button :disabled="!draft.length || !data.ready.value || !training.loaded.value || training.busy.value" @click="publish">Approve and add to calendar</Button>
      <p v-if="!draft.length" class="text-sm text-muted-foreground">No proposed workouts selected.</p>
      <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
    </template>
  </section>
</template>
