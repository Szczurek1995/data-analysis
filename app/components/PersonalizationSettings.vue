<script setup lang="ts">
import { ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ActivityView } from '#shared/utils/activity-views';
const prefs = useInterfacePreferences();
const labels = { custom: 'Custom', table: 'Table', calendar: 'Calendar', charts: 'Charts' };
const draft = ref({ defaultView: prefs.state.value.tabs.defaultView, order: [...prefs.state.value.tabs.order] });
const dirty = ref(false);
function resetDraft() { draft.value = { ...prefs.state.value.tabs, order: [...prefs.state.value.tabs.order] }; dirty.value = false; }
watch(() => prefs.state.value.tabs, () => { if (!dirty.value) resetDraft(); });
watch(prefs.canEdit, value => { if (!value) resetDraft(); });
function reorder(order: string[]) { draft.value.order = order as ActivityView[]; dirty.value = true; }
function save() {
  prefs.update({ 'tabs.defaultView': draft.value.defaultView, 'tabs.order': draft.value.order }, true);
  dirty.value = false;
}
</script>
<template>
  <section class="activity-card space-y-5 p-4 sm:p-6" aria-labelledby="personalization-heading">
    <div><h3 id="personalization-heading" class="text-xl font-semibold">Personalization</h3><p class="mt-2 text-sm text-muted-foreground">Your preferences follow your account across devices. Filters and table columns are remembered automatically.</p></div>
    <div class="space-y-2">
      <label for="default-activity-view" class="block text-sm font-medium">Default activity view</label>
      <Select v-model="draft.defaultView" :disabled="!prefs.canEdit.value" @update:model-value="dirty = true">
        <SelectTrigger id="default-activity-view" class="w-60 max-w-full"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem v-for="(label, id) in labels" :key="id" :value="id">{{ label }}</SelectItem></SelectContent>
      </Select>
      <p class="text-xs text-muted-foreground">Used when opening Activities. Direct links still open their specified view.</p>
    </div>
    <div><h4 class="mb-2 text-sm font-medium">Tab order</h4><PreferenceReorderList :model-value="draft.order" :labels="labels" :disabled="!prefs.canEdit.value" label="Activity tab order" @update:model-value="reorder" /></div>
    <div class="flex flex-wrap gap-2">
      <Button :disabled="!dirty || !prefs.canEdit.value" @click="save">Save</Button>
      <Button variant="outline" :disabled="!dirty" @click="resetDraft">Cancel</Button>
      <Button variant="ghost" :disabled="!prefs.canEdit.value" @click="draft = { defaultView: 'table', order: ['table', 'calendar', 'charts', 'custom'] }; dirty = true">Restore default tabs</Button>
    </div>
    <InterfacePreferencesStatus />
  </section>
</template>
