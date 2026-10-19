<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { defaultChartLayout, type ChartLayout } from '~/utils/interface-preferences';
const prefs = useInterfacePreferences();
const open = defineModel<boolean>('open', { default: false });
const draft = shallowRef<ChartLayout>(defaultChartLayout());
const labels = { activities: 'Activities', distance: 'Distance', time: 'Training time', types: 'Activity types' };
watch(open, value => { if (value) draft.value = JSON.parse(JSON.stringify(prefs.state.value.layout)); });
watch(prefs.canEdit, value => { if (!value) open.value = false; });
function toggle(group: 'summaries' | 'charts', id: string) {
  const hidden = draft.value[group].hidden;
  draft.value = { ...draft.value, [group]: { ...draft.value[group], hidden: hidden.includes(id) ? hidden.filter(item => item !== id) : [...hidden, id] } };
}
function reorder(group: 'summaries' | 'charts', order: string[]) { draft.value = { ...draft.value, [group]: { ...draft.value[group], order } }; }
function toggleFullWidth(id: string) {
  const current = draft.value.charts.fullWidth;
  draft.value = { ...draft.value, charts: { ...draft.value.charts, fullWidth: current.includes(id) ? current.filter(item => item !== id) : [...current, id] } };
}
function toggleCompact() {
  draft.value = { ...draft.value, summaries: { ...draft.value.summaries, compact: !draft.value.summaries.compact } };
}
function save() {
  prefs.update({ 'layout.summaries': draft.value.summaries, 'layout.charts': draft.value.charts }, true);
  open.value = false;
}
</script>
<template>
  <Dialog v-model:open="open">
    <DialogContent>
      <template #header><DialogHeader><DialogTitle>Customize view</DialogTitle><DialogDescription>Choose visible tiles and their order. Drag a handle or use the move buttons.</DialogDescription></DialogHeader></template>
      <div class="space-y-5">
        <section>
          <h3 class="mb-2 text-sm font-semibold">Summaries</h3>
          <PreferenceReorderList :model-value="draft.summaries.order" :hidden="draft.summaries.hidden" :labels="labels" label="Summary order and visibility" @update:model-value="reorder('summaries', $event)" @toggle="toggle('summaries', $event)" />
          <label class="mt-3 flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" class="size-4 accent-primary" aria-label="Compact summaries" :checked="draft.summaries.compact" @change="toggleCompact">
            Compact summaries
          </label>
          <p class="mt-1 text-xs text-muted-foreground">Show activity count, distance and training time in a single compact bar.</p>
        </section>
        <section>
          <h3 class="mb-2 text-sm font-semibold">Charts</h3>
          <p class="mb-3 text-xs text-muted-foreground">Expand a chart to span both columns on wide screens.</p>
          <PreferenceReorderList :model-value="draft.charts.order" :hidden="draft.charts.hidden" :labels="{ ...labels, distance: 'Distance over time' }" label="Chart order and visibility" @update:model-value="reorder('charts', $event)" @toggle="toggle('charts', $event)">
            <template #options="{ id }">
              <label class="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" class="size-4 accent-primary" :aria-label="`Full width: ${id === 'distance' ? 'Distance over time' : labels[id as keyof typeof labels]}`" :checked="draft.charts.fullWidth.includes(id)" @change="toggleFullWidth(id)">
                Full width (2 columns)
              </label>
            </template>
          </PreferenceReorderList>
        </section>
      </div>
      <template #footer>
        <Button variant="ghost" @click="draft = defaultChartLayout()">Restore default layout</Button>
        <Button variant="outline" @click="open = false">Cancel</Button>
        <Button :disabled="!prefs.canEdit.value" @click="save">Save</Button>
      </template>
    </DialogContent>
  </Dialog>
</template>
