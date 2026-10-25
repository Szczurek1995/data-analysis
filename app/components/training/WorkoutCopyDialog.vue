<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue';
import { parseDate, type CalendarDate } from '@internationalized/date';
import type { PlannedWorkout, ProposedWorkout } from '#shared/types/training';
import { localDay, shiftDay } from '~/utils/training/metrics';
import { copyWeekStart, defaultCopyDate, workoutCopyProposals } from '~/utils/training/workout-copy';
import { formatSportDistance, formatDuration } from '~/utils/formatting';
import { sportDefinition } from '#shared/utils/sports';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import DatePicker from '../shared/DatePicker.vue';
import FormField from '../shared/FormField.vue';
import CheckboxField from '../shared/CheckboxField.vue';

const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ rows: PlannedWorkout[]; week: boolean; sourceDate: string }>();
const data = useFirestoreData(), training = data.training;
const source = ref<PlannedWorkout[]>([]), selected = ref<string[]>([]);
const destination = shallowRef<CalendarDate | null>(null);
const operationId = ref(''), error = ref(''), attempted = ref(false), saving = ref(false);
const submitted = ref<ProposedWorkout[]>([]);
let opener: HTMLElement | null = null;
const minimum = computed(() => parseDate(localDay(new Date())));
const proposals = computed(() => workoutCopyProposals(source.value, destination.value?.toString() ?? '', props.week));
const chosen = computed(() => proposals.value.filter((_, index) => selected.value.includes(source.value[index]!.id)));
const valid = computed(() => chosen.value.length > 0 && chosen.value.length <= 100 && chosen.value.every(row => row.date >= localDay(new Date())));
const sourceWeek = computed(() => copyWeekStart(props.sourceDate));
const targetWeek = computed(() => destination.value ? copyWeekStart(destination.value.toString()) : '');
const disabled = computed(() => attempted.value || saving.value || training.busy.value);
watch(open, value => {
  if (!value) return;
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  source.value = props.rows.map(row => ({ ...row })).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  selected.value = source.value.map(row => row.id);
  destination.value = parseDate(defaultCopyDate(source.value));
  operationId.value = crypto.randomUUID(); error.value = ''; attempted.value = false; submitted.value = []; saving.value = false;
});
watch(data.uid, () => { open.value = false; });
function select(id: string, value: boolean) { selected.value = value ? [...selected.value, id] : selected.value.filter(item => item !== id); }
function conflicts(date: string) { return training.workouts.value.filter(row => row.date === date); }
async function save() {
  if (saving.value || training.busy.value || (!attempted.value && !valid.value)) return;
  if (!attempted.value) submitted.value = chosen.value.map(row => ({ ...row }));
  attempted.value = true; saving.value = true; error.value = '';
  const owner = data.uid.value;
  const operation = operationId.value;
  const current = () => data.uid.value === owner && operationId.value === operation;
  try {
    await training.copyWorkouts(operation, submitted.value);
    if (current()) open.value = false;
  } catch (cause) {
    if (current()) error.value = cause instanceof Error ? cause.message : 'Could not confirm the copy. Retry to check the same operation.';
  } finally { if (current()) saving.value = false; }
}
async function restoreFocus(event: Event) {
  event.preventDefault(); await nextTick();
  if (opener?.isConnected) opener.focus();
}
</script>
<template>
  <Dialog v-model:open="open">
    <DialogContent size="lg" @close-auto-focus="restoreFocus">
      <template #header><DialogHeader><DialogTitle>{{ week ? 'Copy week' : 'Copy workout' }}</DialogTitle><DialogDescription>Copy the last saved plan. Unsaved edits, completion status, Strava links, analysis links, notes and perceived effort are not copied. Existing workouts are kept.</DialogDescription></DialogHeader></template>
      <div class="space-y-4">
        <p v-if="week" class="text-sm">Source week: {{ sourceWeek }} – {{ shiftDay(sourceWeek, 6) }}</p>
        <FormField v-slot="{ controlAttrs }" :label="week ? 'Destination week' : 'Destination date'"><DatePicker v-bind="controlAttrs" v-model="destination" :min-value="minimum" :disabled="disabled" /></FormField>
        <p v-if="week && targetWeek" class="text-sm">Destination week: {{ targetWeek }} – {{ shiftDay(targetWeek, 6) }}</p>
        <p v-if="!source.length" role="status" class="text-sm text-muted-foreground">There are no planned workouts in this week to copy.</p>
        <div v-for="(row, index) in source" :key="row.id" class="space-y-2 rounded-lg border border-border p-3">
          <CheckboxField :model-value="selected.includes(row.id)" :label="`${row.date} → ${proposals[index]?.date ?? 'Choose a date'} · ${sportDefinition(row.sport ?? 'Run').label} · ${row.kind}`" :disabled="disabled" @update:model-value="select(row.id, $event)" />
          <p class="text-sm">{{ row.description }} <span v-if="row.distance !== null"> · {{ formatSportDistance(row.distance, row.sport ?? 'Run') }}</span><span v-if="row.seconds !== null"> · {{ formatDuration(row.seconds) }}</span></p>
          <div v-if="proposals[index] && conflicts(proposals[index]!.date).length" class="text-sm text-muted-foreground"><p>Already planned on this day (kept):</p><ul class="list-disc pl-5"><li v-for="existing in conflicts(proposals[index]!.date)" :key="existing.id">{{ sportDefinition(existing.sport ?? 'Run').label }} · {{ existing.kind }}</li></ul></div>
        </div>
        <p v-if="source.length && !valid && !attempted" role="alert" class="text-sm text-destructive">Select 1–100 workouts with destination dates today or later.</p>
        <p v-if="attempted && error" class="text-sm text-muted-foreground">The copy may already be saved. Retry confirms the same operation without creating duplicates. To change the selection, close this dialog and check the calendar first.</p>
        <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
      </div>
      <template #footer><Button variant="outline" :disabled="saving" @click="open = false">Cancel</Button><Button :disabled="saving || training.busy.value || !data.ready.value || !training.loaded.value || (!attempted && !valid)" @click="save">{{ saving ? 'Saving…' : attempted ? 'Retry copy' : 'Copy selected workouts' }}</Button></template>
    </DialogContent>
  </Dialog>
</template>
