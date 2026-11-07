<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { defaultChartLayout, chartDashboardBlocks } from '~/utils/preferences/interface-preferences';
import { Input } from '@/components/ui/input';
import FormField from '../shared/FormField.vue';
import CheckboxField from '../shared/CheckboxField.vue';
import DeleteButton from '../shared/DeleteButton.vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ColumnsHrLabels, type ColumnsHr } from '#shared/types/domain';
import { BLOCK_LABELS, CHART_BLOCK_KINDS, TRAINING_CHART_BLOCK_KINDS, DASHBOARD_COLUMNS, createDashboardBlock, normalizeCustomDashboard, isSummaryKind, type BlockKind } from '~/utils/dashboard/custom-dashboard';
import PreferenceReorderList from '../preferences/PreferenceReorderList.vue';
import { sportOptions } from '#shared/utils/sports';
import { useAppStore } from '~/stores/app';
const store = useAppStore();
const sports = computed(() => sportOptions(store.activities));
const open = defineModel<boolean>('open', { required: true });
const props = withDefaults(defineProps<{ scope?: 'custom' | 'charts' }>(), { scope: 'custom' });
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>();
const prefs = useInterfacePreferences();
const draft = ref(normalizeCustomDashboard(null));
const editorTitle = computed(() => props.scope === 'charts' ? 'Customize view' : 'Edit dashboard');
const availableKinds = computed(() => (Object.keys(BLOCK_LABELS) as BlockKind[]).filter(kind => !kind.startsWith('running') && (props.scope !== 'charts' || CHART_BLOCK_KINDS.includes(kind))));
const kind = ref<BlockKind>('count');
watch(availableKinds, kinds => { if (!kinds.includes(kind.value)) kind.value = 'count'; });
const editorList = ref<HTMLElement>();
const addControls = ref<HTMLElement>();
const order = computed(() => draft.value.blocks.map(block => block.id));
const labels = computed(() => Object.fromEntries(draft.value.blocks.map((block, index) => [block.id, `${index + 1}. ${block.title || BLOCK_LABELS[block.kind]}`])));
const byId = computed(() => Object.fromEntries(draft.value.blocks.map(block => [block.id, block])));
watch(open, value => { if (value) draft.value = normalizeCustomDashboard(JSON.parse(JSON.stringify(props.scope === 'charts' ? { blocks: chartDashboardBlocks(prefs.state.value.layout) } : prefs.state.value.custom))); });
watch(prefs.canEdit, value => { if (!value) { open.value = false; draft.value = normalizeCustomDashboard(null); } });
watch(prefs.accountId, () => { open.value = false; draft.value = normalizeCustomDashboard(null); }, { flush: 'sync' });
function reorder(ids: string[]) { draft.value.blocks = ids.map(id => byId.value[id]!); }
async function add() {
  if (!prefs.canEdit.value || !availableKinds.value.includes(kind.value)) return;
  const block = createDashboardBlock(kind.value);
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
  else addControls.value?.querySelector<HTMLButtonElement>('[data-add-block]')?.focus();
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
      <template #header><DialogHeader><DialogTitle>{{ editorTitle }}</DialogTitle><DialogDescription>Add blocks, arrange them and adjust their size. Save to apply your changes.</DialogDescription></DialogHeader></template>
      <div ref="editorList" class="space-y-4">
        <PreferenceReorderList :model-value="order" :labels="labels" :disabled="!prefs.canEdit.value" label="Dashboard blocks" @update:model-value="reorder">
          <template #actions="{ id }"><DeleteButton icon-only variant="destructive-outline" size="icon-sm" :disabled="!prefs.canEdit.value" :aria-label="`Remove ${labels[id]}`" :title="`Remove ${labels[id]}`" @click="remove(id)" /></template>
          <template #options="{ id }">
            <div v-if="byId[id]" class="space-y-3 pb-2">
              <FormField v-slot="{ controlAttrs }" label="Title (optional)"><Input v-bind="controlAttrs" v-model="byId[id]!.title" type="text" :placeholder="BLOCK_LABELS[byId[id]!.kind]" /></FormField>
              <FormField v-if="TRAINING_CHART_BLOCK_KINDS.includes(byId[id]!.kind)" v-slot="{ controlAttrs }" label="Sport context"><Select :model-value="byId[id]!.sport ?? 'inherit'" @update:model-value="byId[id]!.sport = $event === 'inherit' ? undefined : String($event)"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="inherit">Use activity filter</SelectItem><SelectItem value="all">All sports</SelectItem><SelectItem v-for="sport in sports" :key="sport.id" :value="sport.id">{{ sport.label }}</SelectItem></SelectContent></Select></FormField>
              <FormField v-if="isSummaryKind(byId[id]!.kind)" v-slot="{ controlAttrs }" label="Width" class="w-28"><Select :model-value="byId[id]!.summaryWidth" @update:model-value="byId[id]!.summaryWidth = $event as 1 | 2 | 3"><SelectTrigger v-bind="controlAttrs" aria-label="Summary width"><SelectValue /></SelectTrigger><SelectContent><SelectItem :value="1">1/3</SelectItem><SelectItem :value="2">1/2</SelectItem><SelectItem :value="3">Full</SelectItem></SelectContent></Select></FormField>
              <FormField v-else v-slot="{ controlAttrs }" label="Width" class="w-28"><Select :model-value="byId[id]!.width" @update:model-value="byId[id]!.width = $event as 1 | 2"><SelectTrigger v-bind="controlAttrs" aria-label="Block width"><SelectValue /></SelectTrigger><SelectContent><SelectItem :value="1">1/2</SelectItem><SelectItem :value="2">Full</SelectItem></SelectContent></Select></FormField>
              <CheckboxField v-if="['count', 'distance', 'time'].includes(byId[id]!.kind)" v-model="byId[id]!.compact" label="Compact summary" />
              <div v-if="byId[id]!.kind === 'table'" class="space-y-3">
                <fieldset><legend class="mb-2 text-sm">Table columns</legend><div class="flex flex-wrap gap-3"><CheckboxField v-for="column in DASHBOARD_COLUMNS" :key="column" v-model:values="byId[id]!.columns" :value="column" :label="ColumnsHrLabels[column as ColumnsHr]" /></div></fieldset>
                <FormField v-slot="{ controlAttrs }" label="Rows per page" class="w-24"><Select v-model="byId[id]!.pageSize"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem v-for="size in ['20', '50', '75', '100']" :key="size" :value="size">{{ size }}</SelectItem></SelectContent></Select></FormField>
              </div>
            </div>
          </template>
        </PreferenceReorderList>
        <p v-if="!order.length" class="text-sm text-muted-foreground">Your dashboard is empty. Add a block to get started.</p>
      </div>
      <template #footer-top>
        <div ref="addControls" class="flex items-end gap-2" data-add-block-controls>
          <FormField v-slot="{ controlAttrs }" label="Block type" class="flex-1 sm:w-60 sm:flex-none"><Select v-model="kind" :disabled="!prefs.canEdit.value"><SelectTrigger v-bind="controlAttrs" aria-label="Block type"><SelectValue /></SelectTrigger><SelectContent><SelectItem v-for="value in availableKinds" :key="value" :value="value">{{ BLOCK_LABELS[value] }}</SelectItem></SelectContent></Select></FormField>
          <Button data-add-block type="button" :disabled="!prefs.canEdit.value" @click="add">Add block</Button>
        </div>
      </template>
      <template #footer><Button v-if="scope === 'charts'" type="button" variant="ghost" @click="draft.blocks = chartDashboardBlocks(defaultChartLayout())">Restore default layout</Button><Button type="button" variant="outline" @click="open = false">Cancel</Button><Button type="button" :disabled="!prefs.canEdit.value" @click="save">Save</Button></template>
    </DialogContent>
  </Dialog>
</template>
