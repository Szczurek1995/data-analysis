<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2 } from 'lucide-vue-next';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { chartDashboardBlocks, suggestSavedViewName, type SavedActivityView } from '~/utils/interface-preferences';
const props = defineProps<{ quickTarget?: string; active?: boolean }>();
const emit = defineEmits<{ applied: [] }>();
const prefs = useInterfacePreferences();
const data = useFirestoreData();
const open = ref(false);
const selected = ref('');
const name = ref('');
const includeLayout = ref(false);
const includeTable = ref(false);
watch(() => props.active, value => { if (value === false) open.value = false; });
const entries = computed(() => prefs.state.value.presetOrder
  .map(id => [id, prefs.state.value.presets[id]!] as const));
const current = computed<SavedActivityView>(() => ({
  name: '', activityFilters: prefs.state.value.activityFilters,
  ...(includeTable.value ? { table: prefs.state.value.table } : {}),
  ...(includeLayout.value ? { layout: prefs.state.value.layout } : {}),
}));
const chosen = computed(() => prefs.state.value.presets[selected.value]);
const suggestedName = computed(() => suggestSavedViewName(current.value));
function matches(item: SavedActivityView) {
  if (JSON.stringify(item.activityFilters) !== JSON.stringify(prefs.state.value.activityFilters)) return false;
  if (item.table && JSON.stringify(item.table) !== JSON.stringify(prefs.state.value.table)) return false;
  return !item.layout || JSON.stringify(chartDashboardBlocks(item.layout)) === JSON.stringify(chartDashboardBlocks(prefs.state.value.layout));
}
const modified = computed(() => chosen.value && !matches(chosen.value));
const busy = computed(() => prefs.saving.value || (prefs.dirty.value && !prefs.error.value));
const buttonLabel = computed(() => {
  if (prefs.loadError.value) return 'Reload filters';
  if (prefs.error.value) return 'Retry save';
  if (!prefs.loaded.value) return 'Loading…';
  if (busy.value) return 'Saving…';
  return modified.value ? 'Modified filters' : 'Saved filters';
});
function activate() {
  if (prefs.loadError.value) void data.reloadInterfacePreferences();
  else if (prefs.error.value) void prefs.retry();
  else open.value = true;
}
watch(selected, () => {
  name.value = chosen.value?.name ?? '';
  includeLayout.value = !!chosen.value?.layout;
  includeTable.value = !!chosen.value?.table;
});
watch(prefs.canEdit, value => { if (!value) { open.value = false; selected.value = ''; name.value = ''; includeLayout.value = false; includeTable.value = false; } });
watch(chosen, value => { if (!value) selected.value = ''; });
function apply(id: string) {
  const item = prefs.state.value.presets[id];
  if (!item) return;
  selected.value = id;
  prefs.update({
    'activityFilters.type': item.activityFilters.type, 'activityFilters.period': item.activityFilters.period,
    ...(item.table ? { 'table.columns': item.table.columns, 'table.pageSize': item.table.pageSize } : {}),
    ...(item.layout ? { 'layout.summaries': item.layout.summaries, 'layout.charts': item.layout.charts, 'layout.blocks': item.layout.blocks ?? null } : {}),
  }, true);
  emit('applied');
  open.value = false;
}
function saveNew() {
  if (!name.value.trim()) return;
  const id = crypto.randomUUID();
  prefs.update({ [`presets.${id}`]: { ...current.value, name: name.value.trim() } }, true);
  selected.value = id;
}
function rename() {
  if (chosen.value && name.value.trim()) prefs.update({ [`presets.${selected.value}`]: { ...chosen.value, name: name.value.trim() } }, true);
}
function overwrite() {
  if (chosen.value && name.value.trim()) prefs.update({ [`presets.${selected.value}`]: { ...current.value, name: name.value.trim() } }, true);
}
function remove() {
  if (chosen.value) prefs.update({ [`presets.${selected.value}`]: null }, true);
  selected.value = '';
  name.value = '';
}
</script>
<template>
  <div class="flex shrink-0 items-center gap-2">
  <Button
    type="button" variant="outline" size="sm" class="h-9 w-40 shrink-0"
    :disabled="busy || (!prefs.canEdit.value && !prefs.loadError.value)"
    :aria-busy="busy || (!prefs.loaded.value && !prefs.loadError.value)"
    @click="activate">
    <Loader2 v-if="busy || (!prefs.loaded.value && !prefs.loadError.value)" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
    <span aria-live="polite">{{ buttonLabel }}</span>
  </Button>
  </div>
  <Teleport defer :to="quickTarget || 'body'" :disabled="!quickTarget">
    <div v-if="entries.length" class="flex flex-wrap items-center gap-2 pt-3" role="group" aria-label="Quick saved filters">
      <Button
        v-for="[id, item] in entries" :key="id" type="button" size="sm"
        :variant="matches(item) ? 'default' : 'outline'" class="h-8 min-w-0 max-w-full rounded-md"
        :aria-label="`Apply saved filter: ${item.name}`" :aria-pressed="matches(item)" :title="item.name"
        :disabled="!prefs.canEdit.value" @click="apply(id)">
        <span class="max-w-64 truncate">{{ item.name }}</span>
      </Button>
    </div>
  </Teleport>
  <Dialog v-model:open="open">
    <DialogContent>
      <template #header><DialogHeader><DialogTitle>Saved filters</DialogTitle><DialogDescription>Share sport and period across Table, Charts and Custom. Optionally include settings for a specific view.</DialogDescription></DialogHeader></template>
      <div class="space-y-4">
        <p v-if="!entries.length" class="text-sm text-muted-foreground">No saved filters yet.</p>
        <div v-for="[id, item] in entries" :key="id" class="flex items-center gap-2 rounded-lg border border-border p-2" :class="{ 'border-primary': selected === id }">
          <button type="button" class="min-w-0 flex-1 break-words text-left text-sm font-medium" @click="selected = id">{{ item.name }}</button>
          <span v-if="item.layout" class="text-xs text-muted-foreground">With layout</span>
          <Button variant="outline" size="sm" @click="apply(id)">Apply</Button>
        </div>
        <div class="space-y-2">
          <label class="block text-sm font-medium">Filter name<Input v-model="name" class="mt-2" placeholder="Enter a name or use the suggestion below" /></label>
          <div class="text-xs text-muted-foreground">
            Suggested:
            <button type="button" class="break-words text-left text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring" aria-label="Use suggested name" @click="name = suggestedName">{{ suggestedName }}</button>
          </div>
        </div>
        <div class="space-y-1">
          <label class="flex items-center gap-2 text-sm font-medium">
            <input v-model="includeTable" type="checkbox" class="size-4 accent-primary" aria-label="Include table settings">
            Include table settings
          </label>
          <p class="text-xs text-muted-foreground">Restore columns and page size in Table.</p>
        </div>
        <div class="space-y-1">
          <label class="flex items-center gap-2 text-sm font-medium">
            <input v-model="includeLayout" type="checkbox" class="size-4 accent-primary" aria-label="Include chart layout">
            Include chart layout
          </label>
          <p class="text-xs text-muted-foreground">Restore the current tile order, visibility and widths with this filter. Leave unchecked to keep the current layout.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button :disabled="!name.trim() || !prefs.canEdit.value" @click="saveNew">Save as new</Button>
          <Button v-if="chosen" variant="outline" :disabled="!name.trim()" @click="rename">Rename selected</Button>
          <Button v-if="chosen" variant="outline" :disabled="!name.trim()" @click="overwrite">Overwrite with current filters</Button>
          <Button v-if="chosen" variant="ghost" @click="remove">Delete selected</Button>
        </div>
      </div>
      <template #footer><Button variant="outline" @click="open = false">Close</Button></template>
    </DialogContent>
  </Dialog>
</template>
