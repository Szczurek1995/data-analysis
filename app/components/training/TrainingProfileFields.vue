<script setup lang="ts">
import { computed } from 'vue';
import type { TrainingProfile } from '#shared/utils/training-profile';
import { TRIATHLON_PRESETS } from '#shared/utils/training-profile';
import { sportDefinition, sportOptions } from '#shared/utils/sports';
import { DISTANCE_PRESETS } from '#shared/types/domain';
import { useAppStore } from '~/utils/stores/app';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import FormField from '../shared/FormField.vue';
const model = defineModel<TrainingProfile>({ required: true });
const props = defineProps<{ disabled?: boolean; race: boolean }>();
const store = useAppStore();
const options = computed(() => sportOptions([...store.activities, ...model.value.sports.map(type => ({ type })), ...(model.value.primarySport ? [{ type: model.value.primarySport }] : [])]));
const eventSports = computed(() => model.value.focus === 'triathlon' ? ['Swim', 'Ride', 'Run'] : model.value.focus === 'sport' && model.value.primarySport && sportDefinition(model.value.primarySport).distance ? [model.value.primarySport] : []);
function patch(value: Partial<TrainingProfile>) { model.value = { ...model.value, ...value }; }
function focus(value: string) {
  patch({ focus: value as TrainingProfile['focus'], primarySport: null, sports: value === 'triathlon' ? model.value.sports.filter(sport => !['Swim', 'Ride', 'Run'].includes(sport)) : model.value.sports, event: props.race ? { name: '', distances: {} } : null });
}
function distance(sport: string, value: string | number) {
  patch({ event: { name: model.value.event?.name ?? '', distances: { ...model.value.event?.distances, [sport]: Number(value) * (sportDefinition(sport).unit === 'm' ? 1 : 1000) } } });
}
</script>
<template>
  <div class="space-y-5">
    <FormField v-slot="{ controlAttrs }" label="Preparation focus">
      <Select :model-value="model.focus" :disabled="disabled" @update:model-value="focus(String($event))"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="general">General fitness</SelectItem><SelectItem value="sport">Leading sport</SelectItem><SelectItem value="triathlon">Triathlon</SelectItem></SelectContent></Select>
    </FormField>
    <FormField v-if="model.focus === 'sport'" v-slot="{ controlAttrs }" label="Leading sport">
      <Select :model-value="model.primarySport || undefined" :disabled="disabled" @update:model-value="patch({ primarySport: String($event), sports: model.sports.filter(sport => sport !== $event), event: race ? { name: model.event?.name ?? '', distances: {} } : null })"><SelectTrigger v-bind="controlAttrs"><SelectValue placeholder="Choose sport" /></SelectTrigger><SelectContent><SelectItem v-for="sport in options" :key="sport.id" :value="sport.id">{{ sport.label }}</SelectItem></SelectContent></Select>
    </FormField>
    <FormField v-slot="{ controlAttrs }" :label="model.focus === 'general' ? 'Sports to plan' : 'Additional sports to plan'" description="All selected historical activities still inform effort and recovery.">
      <Select :model-value="model.sports" multiple :disabled="disabled" @update:model-value="patch({ sports: $event as string[] })"><SelectTrigger v-bind="controlAttrs"><SelectValue placeholder="Choose sports" /></SelectTrigger><SelectContent><SelectItem v-for="sport in options.filter(row => row.id !== model.primarySport && !(model.focus === 'triathlon' && ['Run', 'Ride', 'Swim'].includes(row.id)))" :key="sport.id" :value="sport.id">{{ sport.label }}</SelectItem></SelectContent></Select>
    </FormField>
    <template v-if="race">
      <FormField v-slot="{ controlAttrs }" label="Event or preparation goal">
        <Input v-bind="controlAttrs" :model-value="model.event?.name ?? ''" :disabled="disabled" maxlength="200" placeholder="Event name or goal" @update:model-value="patch({ event: { name: String($event), distances: model.event?.distances ?? {} } })" />
      </FormField>
      <FormField v-if="model.focus === 'triathlon'" label="Triathlon format" group>
        <div class="flex flex-wrap gap-2"><Button v-for="preset in TRIATHLON_PRESETS" :key="preset.id" type="button" size="sm" variant="outline" :disabled="disabled" @click="patch({ event: { name: model.event?.name ?? '', distances: { ...preset.distances } } })">{{ preset.label }}</Button></div>
      </FormField>
      <FormField v-if="model.primarySport === 'Run'" label="Running distance presets" group>
        <div class="flex flex-wrap gap-2"><Button v-for="preset in DISTANCE_PRESETS" :key="preset.value" type="button" size="sm" variant="outline" :disabled="disabled" @click="distance('Run', Number.parseFloat(preset.value))">{{ preset.label }}</Button></div>
      </FormField>
      <FormField v-for="sport in eventSports" :key="sport" v-slot="{ controlAttrs }" :label="sportDefinition(sport).label + ' event distance (' + sportDefinition(sport).unit + ')'">
        <Input v-bind="controlAttrs" type="number" min="0.001" step="any" :disabled="disabled" :model-value="model.event?.distances[sport] ? model.event.distances[sport]! / (sportDefinition(sport).unit === 'm' ? 1 : 1000) : ''" @update:model-value="distance(sport, $event)" />
      </FormField>
    </template>
  </div>
</template>
