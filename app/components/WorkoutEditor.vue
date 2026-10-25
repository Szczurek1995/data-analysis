<script setup lang="ts">
import { computed, ref, watch, useId } from 'vue';
import { useNow } from '@vueuse/core';
import { parseDate } from '@internationalized/date';
import type { PlannedWorkout, ProposedWorkout } from '#shared/types/training';
import { isRun, localDay, matchingRuns } from '~/utils/running';
import { toLocalDate } from '~/utils/activity-dates';
import { useAppStore } from '~/utils/stores/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import FormField from './FormField.vue';
import CheckboxField from './CheckboxField.vue';
import DeleteButton from './DeleteButton.vue';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import WorkoutFields from './WorkoutFields.vue';
const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ workout: PlannedWorkout | null; date: string }>();
const data = useFirestoreData(), training = data.training, store = useAppStore();
const formId = useId();
const now = useNow({ interval: 60_000 });
const minimumDate = computed(() => props.workout ? undefined : parseDate(localDay(now.value)));
const draft = ref<ProposedWorkout>({ date: props.date, kind: 'Easy run', description: '', distance: null, seconds: null });
const notes = ref(''), effort = ref<number | string>(''), selectedActivity = ref(''), skipped = ref(false), error = ref(''), confirmDelete = ref(false);
const draftId = ref('');
const used = computed(() => new Set(training.workouts.value.filter(row => row.id !== props.workout?.id).map(row => row.activityId)));
const available = computed(() => store.activities.filter(row => isRun(row) && !used.value.has(row.id)).sort((a, b) => b.start_date.localeCompare(a.start_date)));
const suggestions = computed(() => matchingRuns({ ...draft.value, id: props.workout?.id ?? '', planId: null, activityId: null, skipped: false, notes: '', effort: null }, training.workouts.value, store.activities));
watch(open, value => {
  if (!value) return;
  const row = props.workout;
  draftId.value = row?.id ?? crypto.randomUUID();
  draft.value = row ? { date: row.date, kind: row.kind, description: row.description, distance: row.distance, seconds: row.seconds } : { date: props.date < localDay(new Date()) ? localDay(new Date()) : props.date, kind: 'Easy run', description: '', distance: null, seconds: null };
  notes.value = row?.notes ?? ''; effort.value = row?.effort ?? ''; selectedActivity.value = row?.activityId != null ? String(row.activityId) : ''; skipped.value = row?.skipped ?? false;
  error.value = ''; confirmDelete.value = false;
});
watch(data.uid, () => { open.value = false; });
watch(selectedActivity, value => { if (value) skipped.value = false; });
async function save(remove = false) {
  try {
    if (remove && !props.workout) return;
    if (!props.workout && draft.value.date < localDay(new Date())) throw new Error('New runs can only be planned for today or a future date.');
    const row: PlannedWorkout = remove ? props.workout! : { ...draft.value, id: draftId.value, planId: props.workout?.planId ?? null, notes: notes.value, effort: effort.value === '' ? null : Number(effort.value), skipped: skipped.value, activityId: selectedActivity.value ? Number(selectedActivity.value) : null };
    await training.saveWorkout(row, remove, props.workout ?? undefined);
    open.value = false;
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Could not save workout. Please retry.'; }
}
</script>
<template>
  <Dialog v-model:open="open">
    <DialogContent size="lg">
      <template #header><DialogHeader><DialogTitle>{{ workout ? 'Edit planned run' : 'Add planned run' }}</DialogTitle><DialogDescription>Edit the plan and optionally link a completed Strava run. Saving confirms the selected link.</DialogDescription></DialogHeader></template>
      <form :id="formId" class="space-y-4" @submit.prevent="save()">
        <fieldset :disabled="training.busy.value" class="min-w-0 space-y-4">
          <WorkoutFields v-model="draft" :min-date="minimumDate" />
          <FormField v-slot="{ controlAttrs }" label="Completed Strava run"><Select :model-value="selectedActivity || 'unlinked'" :disabled="training.busy.value" @update:model-value="selectedActivity = $event === 'unlinked' ? '' : String($event)"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent class="max-w-[calc(100vw-2rem)]"><SelectItem value="unlinked">No linked activity</SelectItem><SelectItem v-for="row in available" :key="row.id" :value="String(row.id)">{{ toLocalDate(row.start_date) }} · {{ row.name || 'Run' }} · {{ (row.distance / 1000).toFixed(2) }} km</SelectItem></SelectContent></Select></FormField>
          <div v-if="!selectedActivity && suggestions.length" class="space-y-2 rounded-lg bg-muted p-3"><p class="text-sm">Suggested runs on the planned day (review before saving):</p><Button v-for="row in suggestions" :key="row.id" size="sm" variant="outline" type="button" class="mr-2 max-w-full" @click="selectedActivity = String(row.id)">Use {{ row.name || row.id }}</Button></div>
          <Button v-if="selectedActivity" type="button" size="sm" variant="outline" @click="selectedActivity = ''">Unlink activity</Button>
          <CheckboxField v-model="skipped" label="Mark as skipped" :disabled="!!selectedActivity || training.busy.value" />
          <FormField v-slot="{ controlAttrs }" label="Training notes (optional)"><Textarea v-bind="controlAttrs" v-model="notes" maxlength="2000" rows="3" /></FormField>
          <FormField v-slot="{ controlAttrs }" label="Perceived effort (1–10, optional)"><Input v-bind="controlAttrs" v-model="effort" type="number" min="1" max="10" step="1" class="w-32" /></FormField>
        </fieldset>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
      </form>
      <template #footer>
        <div class="flex w-full flex-wrap items-center justify-end gap-2">
          <template v-if="workout"><DeleteButton v-if="!confirmDelete" size="default" :disabled="training.busy.value" @click="confirmDelete = true">Delete workout</DeleteButton><DeleteButton v-else size="default" variant="destructive" :disabled="training.busy.value" @click="save(true)">Confirm delete workout</DeleteButton></template>
          <Button type="button" variant="outline" :disabled="training.busy.value" @click="open = false">Cancel</Button>
          <Button type="submit" :form="formId" :disabled="!data.ready.value || !training.loaded.value || training.busy.value">Save workout</Button>
        </div>
      </template>
    </DialogContent>
  </Dialog>
</template>
