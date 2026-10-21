<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { defaultChartLayout, chartDashboardBlocks } from '~/utils/interface-preferences';
import { Trash2 } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ColumnsHrLabels, type ColumnsHr } from '~/utils/types/types';
import { BLOCK_LABELS, CHART_BLOCK_KINDS, DASHBOARD_COLUMNS, createDashboardBlock, normalizeCustomDashboard, isSummaryKind, type BlockKind } from '~/utils/custom-dashboard';
import PreferenceReorderList from '../PreferenceReorderList.vue';
import DashboardFilters from './DashboardFilters.vue';
const open = defineModel<boolean>('open', { required: true });
const props = withDefaults(defineProps<{ types: string[]; scope?: 'custom' | 'charts' }>(), { scope: 'custom' });
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>();
const prefs = useInterfacePreferences();
const draft = ref(normalizeCustomDashboard(null));
const filters = computed(() => props.scope === 'charts' ? prefs.state.value.charts : prefs.state.value.custom.filters);
const editorTitle = computed(() => props.scope === 'charts' ? 'Customize view' : 'Edit dashboard');
const availableKinds = computed(() => (Object.keys(BLOCK_LABELS) as BlockKind[]).filter(kind => props.scope !== 'charts' || CHART_BLOCK_KINDS.includes(kind)));
const kind = ref<BlockKind>('count');
watch(availableKinds, kinds => { if (!kinds.includes(kind.value)) kind.value = 'count'; });
const editorList = ref<HTMLElement>();
const order = computed(() => draft.value.blocks.map(block => block.id));
const labels = computed(() => Object.fromEntries(draft.value.blocks.map((block, index) => [block.id, `${index + 1}. ${block.title || BLOCK_LABELS[block.kind]}`])));
const byId = computed(() => Object.fromEntries(draft.value.blocks.map(block => [block.id, block])));
watch(open, value => { if (value) draft.value = normalizeCustomDashboard(JSON.parse(JSON.stringify(props.scope === 'charts' ? { filters: filters.value, blocks: chartDashboardBlocks(prefs.state.value.layout) } : prefs.state.value.custom))); });
watch(prefs.canEdit, value => { if (!value) { open.value = false; draft.value = normalizeCustomDashboard(null); } });
watch(prefs.accountId, () => { open.value = false; draft.value = normalizeCustomDashboard(null); }, { flush: 'sync' });
function reorder(ids: string[]) { draft.value.blocks = ids.map(id => byId.value[id]!); }
async function add() {
  if (!prefs.canEdit.value || !availableKinds.value.includes(kind.value)) return;
  const block = createDashboardBlock(kind.value, filters.value);
  draft.value.blocks.push(block);
  await nextTick();
  editorList.value?.querySelector<HTMLInputElement>(`[data-reorder-id="${block.id}"] input[type="text"]`)?.focus();
}
async function remove(id: string) {
  const index = draft.value.blocks.findIndex(block => block.id === id);
  draft.value.blocks = draft.value.blocks.filter(block => block.id !== id);
  await nextTick();
  const next = draft.value.blocks[Math.min(index, draft.value.blocks.length - 1)];
  if (next) editorList.value?.querySelector<HTMLInputElement>(`[data-reorder-id="${next.id}"] input[type="text"]`)?.focus();
  else editorList.value?.querySelector<HTMLButtonElement>('[data-add-block]')?.focus();
}
function save() {
  if (!prefs.canEdit.value) return;
  prefs.update({ [props.scope === 'charts' ? 'layout.blocks' : 'custom.blocks']: draft.value.blocks }, true);
  open.value = false;
}
</script>
<template>
  <Dialog v-model:open="open">
    <DialogContent size="lg" @close-auto-focus="emit('closeAutoFocus', $event)">
      <template #header><DialogHeader><DialogTitle>{{ editorTitle }}</DialogTitle><DialogDescription>Add blocks, arrange them and choose their filters. Save to apply your changes.</DialogDescription></DialogHeader></template>
      <div ref="editorList" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <Select v-model="kind"><SelectTrigger class="w-60 max-w-full" aria-label="Block type"><SelectValue /></SelectTrigger><SelectContent><SelectItem v-for="value in availableKinds" :key="value" :value="value">{{ BLOCK_LABELS[value] }}</SelectItem></SelectContent></Select>
          <Button data-add-block type="button" :disabled="!prefs.canEdit.value" @click="add">Add block</Button>
        </div>
        <PreferenceReorderList :model-value="order" :labels="labels" :disabled="!prefs.canEdit.value" label="Dashboard blocks" @update:model-value="reorder">
          <template #options="{ id }">
            <div v-if="byId[id]" class="space-y-3 pb-2">
              <label class="block text-sm">Title (optional)<input v-model="byId[id]!.title" type="text" class="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-3" :placeholder="BLOCK_LABELS[byId[id]!.kind]"></label>
              <label class="flex items-center gap-2 text-sm"><input v-model="byId[id]!.inheritFilters" type="checkbox" class="accent-primary">Use dashboard filters</label>
              <DashboardFilters v-if="!byId[id]!.inheritFilters" v-model="byId[id]!.filters" :types="types" />
              <label v-if="isSummaryKind(byId[id]!.kind)" class="flex items-center gap-2 text-sm">Width<select v-model.number="byId[id]!.summaryWidth" aria-label="Summary width" class="rounded-md border border-border bg-background p-2"><option :value="1">1/3</option><option :value="2">1/2</option><option :value="3">Full</option></select></label>
              <label v-else class="flex items-center gap-2 text-sm">Width<select v-model.number="byId[id]!.width" aria-label="Block width" class="rounded-md border border-border bg-background p-2"><option :value="1">1/2</option><option :value="2">Full</option></select></label>
              <label v-if="['count', 'distance', 'time'].includes(byId[id]!.kind)" class="flex items-center gap-2 text-sm"><input v-model="byId[id]!.compact" type="checkbox" class="accent-primary">Compact summary</label>
              <div v-if="byId[id]!.kind === 'table'" class="space-y-3">
                <fieldset><legend class="mb-2 text-sm">Table columns</legend><div class="flex flex-wrap gap-3"><label v-for="column in DASHBOARD_COLUMNS" :key="column" class="flex items-center gap-2 text-sm"><input v-model="byId[id]!.columns" type="checkbox" :value="column" class="accent-primary">{{ ColumnsHrLabels[column as ColumnsHr] }}</label></div></fieldset>
                <label class="block text-sm">Rows per page<select v-model="byId[id]!.pageSize" aria-label="Rows per page" class="ml-2 rounded-md border border-border bg-background p-2"><option v-for="size in ['20', '50', '75', '100']" :key="size">{{ size }}</option></select></label>
              </div>
              <Button type="button" variant="outline" class="border-red-500/50 bg-red-500/10 text-red-700 hover:bg-red-500/20 hover:text-red-800 dark:border-red-400/50 dark:text-red-400 dark:hover:text-red-300" :aria-label="`Remove ${labels[id]}`" @click="remove(id)"><Trash2 class="size-4" aria-hidden="true" />Remove block</Button>
            </div>
          </template>
        </PreferenceReorderList>
        <div v-if="order.length" class="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <Select v-model="kind"><SelectTrigger class="w-60 max-w-full" aria-label="Block type at end of list"><SelectValue /></SelectTrigger><SelectContent><SelectItem v-for="value in availableKinds" :key="value" :value="value">{{ BLOCK_LABELS[value] }}</SelectItem></SelectContent></Select>
          <Button data-add-block="bottom" type="button" :disabled="!prefs.canEdit.value" @click="add">Add block</Button>
        </div>
        <p v-if="!order.length" class="text-sm text-muted-foreground">Your dashboard is empty. Add a block to get started.</p>
      </div>
      <template #footer><Button v-if="scope === 'charts'" type="button" variant="ghost" @click="draft.blocks = chartDashboardBlocks(defaultChartLayout())">Restore default layout</Button><Button type="button" variant="outline" @click="open = false">Cancel</Button><Button type="button" :disabled="!prefs.canEdit.value" @click="save">Save</Button></template>
    </DialogContent>
  </Dialog>
</template>
