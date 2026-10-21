<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const prefs = useInterfacePreferences();
const open = ref(false);
const draft = ref(prefs.state.value.tabs.defaultView);
const selectId = useId();
const labels = { custom: 'Custom', table: 'Table', charts: 'Charts', calendar: 'Calendar' };
watch(open, value => { if (value) draft.value = prefs.state.value.tabs.defaultView; });
watch(prefs.canEdit, value => { if (!value) open.value = false; });
function save() {
  if (!prefs.canEdit.value) return;
  if (draft.value !== prefs.state.value.tabs.defaultView) prefs.update({ 'tabs.defaultView': draft.value }, true);
  open.value = false;
}
</script>

<template>
  <span class="inline-flex">
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <button type="button" aria-label="Change default activity view" title="Change default activity view" :disabled="!prefs.canEdit.value" class="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
        <Icon icon="radix-icons:pencil-1" class="size-3.5" aria-hidden="true" />
      </button>
    </DialogTrigger>
    <DialogContent size="sm">
      <template #header><DialogHeader><DialogTitle>Default activity view</DialogTitle><DialogDescription>Choose which view opens when you select Activities.</DialogDescription></DialogHeader></template>
      <div class="space-y-2">
        <label :for="selectId" class="block text-sm font-medium">Activity view</label>
        <Select v-model="draft" :disabled="!prefs.canEdit.value">
          <SelectTrigger :id="selectId" class="w-full"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem v-for="view in prefs.state.value.tabs.order" :key="view" :value="view">{{ labels[view] }}</SelectItem></SelectContent>
        </Select>
      </div>
      <template #footer>
        <Button type="button" variant="outline" @click="open = false">Cancel</Button>
        <Button type="button" :disabled="!prefs.canEdit.value" @click="save">Save</Button>
      </template>
    </DialogContent>
  </Dialog>
  </span>
</template>
