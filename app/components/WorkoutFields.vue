<script setup lang="ts">
import { computed, useId } from 'vue';
import { parseDate, type CalendarDate } from '@internationalized/date';
import type { ProposedWorkout } from '#shared/types/training';
import { Label } from '@/components/ui/label';
import DatePicker from './DatePicker.vue';
const model = defineModel<ProposedWorkout>({ required: true });
const dateId = useId();
const date = computed<CalendarDate | null>({
  get: () => { try { return model.value.date ? parseDate(model.value.date) : null; } catch { return null; } },
  set: value => { model.value.date = value?.toString() ?? ''; },
});
const distance = computed({ get: () => model.value.distance === null ? '' : model.value.distance / 1000, set: (value: number | string) => { model.value.distance = value === '' ? null : Number(value) * 1000; } });
const minutes = computed({ get: () => model.value.seconds === null ? '' : model.value.seconds / 60, set: (value: number | string) => { model.value.seconds = value === '' ? null : Number(value) * 60; } });
</script>
<template>
  <div class="grid min-w-0 gap-3 sm:grid-cols-2">
    <div class="min-w-0 space-y-1"><Label :for="dateId">Training date</Label><DatePicker :id="dateId" v-model="date" /></div>
    <label class="min-w-0 text-sm">Workout type<input v-model="model.kind" required maxlength="100" placeholder="Easy run, intervals, long run…" class="mt-1 block w-full rounded-md border border-border bg-background p-2"></label>
    <label class="min-w-0 text-sm">Planned distance (km, optional)<input v-model="distance" type="number" min="0.001" max="1000" step="any" class="mt-1 block w-full rounded-md border border-border bg-background p-2"></label>
    <label class="min-w-0 text-sm">Planned time (minutes, optional)<input v-model="minutes" type="number" min="0.01" max="10080" step="any" class="mt-1 block w-full rounded-md border border-border bg-background p-2"></label>
    <label class="min-w-0 text-sm sm:col-span-2">Workout description<textarea v-model="model.description" maxlength="2000" rows="3" class="mt-1 block w-full rounded-md border border-border bg-background p-2" /></label>
  </div>
</template>
