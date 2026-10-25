<script setup lang="ts">
import { computed } from 'vue';
import { parseDate, type CalendarDate, type DateValue } from '@internationalized/date';
import type { ProposedWorkout } from '#shared/types/training';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import FormField from '../shared/FormField.vue';
import DatePicker from '../shared/DatePicker.vue';
import { sportDefinition, sportOptions } from '#shared/utils/sports';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
const sports = computed(() => sportOptions([...(props.sports ?? []).map(type => ({ type })), ...(model.value.sport ? [{ type: model.value.sport }] : [])]));
const sport = computed(() => sportDefinition(model.value.sport || 'Unknown'));
const model = defineModel<ProposedWorkout>({ required: true });
const props = defineProps<{ minDate?: DateValue; sports?: string[] }>();
const date = computed<CalendarDate | null>({
  get: () => { try { return model.value.date ? parseDate(model.value.date) : null; } catch { return null; } },
  set: value => { model.value.date = value?.toString() ?? ''; },
});
const distance = computed({ get: () => model.value.distance === null ? '' : model.value.distance / (sport.value.unit === 'm' ? 1 : 1000), set: (value: number | string) => { model.value.distance = value === '' ? null : Number(value) * (sport.value.unit === 'm' ? 1 : 1000); } });
const minutes = computed({ get: () => model.value.seconds === null ? '' : model.value.seconds / 60, set: (value: number | string) => { model.value.seconds = value === '' ? null : Number(value) * 60; } });
</script>
<template>
  <div class="grid min-w-0 gap-3 sm:grid-cols-2">
    <FormField v-slot="{ controlAttrs }" label="Training date"><DatePicker v-bind="controlAttrs" v-model="date" :min-value="minDate" /></FormField>
    <FormField v-slot="{ controlAttrs }" label="Sport"><Select :model-value="model.sport || undefined" @update:model-value="model.sport = String($event); model.distance = null; model.kind = ''"><SelectTrigger v-bind="controlAttrs"><SelectValue placeholder="Choose sport" /></SelectTrigger><SelectContent><SelectItem v-for="option in sports" :key="option.id" :value="option.id">{{ option.label }}</SelectItem></SelectContent></Select></FormField>
    <FormField v-slot="{ controlAttrs }" label="Workout type"><Input v-bind="controlAttrs" v-model="model.kind" required maxlength="100" :placeholder="sport.placeholder" /></FormField>
    <FormField v-slot="{ controlAttrs }" :label="'Planned distance (' + sport.unit + ', optional)'"><Input v-bind="controlAttrs" v-model="distance" type="number" min="0.001" :max="sport.unit === 'm' ? 1000000 : 1000" step="any" /></FormField>
    <FormField v-slot="{ controlAttrs }" label="Planned time (minutes, optional)"><Input v-bind="controlAttrs" v-model="minutes" type="number" min="0.01" max="10080" step="any" /></FormField>
    <FormField v-slot="{ controlAttrs }" label="Workout description" class="sm:col-span-2"><Textarea v-bind="controlAttrs" v-model="model.description" maxlength="2000" rows="3" /></FormField>
  </div>
</template>
