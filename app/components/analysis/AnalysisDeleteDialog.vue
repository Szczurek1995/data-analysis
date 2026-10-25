<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { plainData } from '~/utils/firestore-data';
import TrainingStatus from '../training/TrainingStatus.vue';
import CheckboxField from '../shared/CheckboxField.vue';
import DeleteButton from '../shared/DeleteButton.vue';
import type { PlannedWorkout } from '#shared/types/training';

const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ ids: string[] }>();
const emit = defineEmits<{ deleted: [ids: string[], calendarCount: number] }>();
const data = useFirestoreData(), training = data.training;
const busy = ref(false), deleteCalendar = ref(false), error = ref('');
const reviewed = ref<PlannedWorkout[] | null>(null);
const controlledOpen = computed({ get: () => open.value, set: value => { if (!busy.value) open.value = value; } });
const related = computed(() => busy.value && reviewed.value ? reviewed.value : training.workouts.value.filter(row => row.planId !== null && props.ids.includes(row.planId)));
const linkedCount = computed(() => related.value.filter(row => row.activityId !== null).length);
const noun = computed(() => props.ids.length === 1 ? 'analysis' : 'analyses');
const removeCalendar = computed(() => deleteCalendar.value && training.loaded.value && related.value.length > 0);
watch(open, value => { if (value) { deleteCalendar.value = false; error.value = ''; } });
watch(data.uid, () => { open.value = false; busy.value = false; deleteCalendar.value = false; error.value = ''; });
async function confirm() {
  if (!data.ready.value || busy.value || !props.ids.length || (deleteCalendar.value && !training.loaded.value)) return;
  const operation = data.beginAnalysis();
  if (!operation) return;
  const ids = [...props.ids], workouts = removeCalendar.value ? plainData(related.value) : undefined;
  reviewed.value = workouts ?? null;
  busy.value = true; error.value = '';
  try {
    await data.deleteAnalyses(ids, workouts ? { workouts } : undefined);
    if (!operation.isCurrent()) return;
    open.value = false;
    emit('deleted', ids, workouts?.length ?? 0);
  } catch (cause) {
    if (operation.isCurrent()) error.value = `${cause instanceof Error ? cause.message : 'Deletion did not finish.'} Some entries may already have been removed. Review the remaining items and retry.`;
  } finally {
    if (operation.isCurrent()) busy.value = false;
    operation.finish();
  }
}
</script>
<template>
  <Dialog v-model:open="controlledOpen">
    <DialogContent size="md">
      <template #header><DialogHeader><DialogTitle>Delete {{ noun }}?</DialogTitle><DialogDescription>Review what will be removed before confirming.</DialogDescription></DialogHeader></template>
      <p class="text-sm">{{ ids.length }} {{ noun }} selected.</p>
      <TrainingStatus v-if="!training.loaded.value" />
      <p v-if="!training.loaded.value" class="text-sm text-muted-foreground">Calendar workouts could not be checked yet. Deleting only the {{ noun }} will keep them.</p>
      <template v-else>
        <p v-if="related.length" class="text-sm">{{ related.length }} linked calendar {{ related.length === 1 ? 'workout' : 'workouts' }} · {{ linkedCount }} linked to Strava.</p>
        <p v-else class="text-sm text-muted-foreground">No linked calendar workouts.</p>
        <CheckboxField v-if="related.length" v-model="deleteCalendar" :disabled="busy" class="rounded-lg border border-border p-3">Also delete linked calendar workouts ({{ related.length }})</CheckboxField>
      </template>
      <p v-if="removeCalendar" class="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">This will also delete {{ related.length }} calendar {{ related.length === 1 ? 'workout' : 'workouts' }}, their notes, effort ratings and activity links. Completed workouts are included.</p>
      <p v-else class="text-sm text-muted-foreground">Calendar workouts, notes and activity links will be kept.</p>
      <p class="text-sm font-medium">Activities downloaded from Strava will be kept.</p>
      <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
      <p v-if="busy" role="status" class="text-sm text-muted-foreground">Deleting selected entries…</p>
      <template #footer>
        <Button type="button" variant="outline" :disabled="busy" @click="open = false">Cancel</Button>
        <DeleteButton size="default" variant="destructive" class="h-auto min-h-9 whitespace-normal" :disabled="!data.ready.value || busy || data.analysisBusy.value || (deleteCalendar && !training.loaded.value)" @click="confirm">{{ busy ? 'Deleting…' : removeCalendar ? `Delete ${noun} and workouts` : `Delete ${noun}` }}</DeleteButton>
      </template>
    </DialogContent>
  </Dialog>
</template>
