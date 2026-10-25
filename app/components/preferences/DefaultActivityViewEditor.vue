<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { Button } from '@/components/ui/button';
import FormField from '../shared/FormField.vue';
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
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Change default activity view" title="Change default activity view" :disabled="!prefs.canEdit.value" class="size-6 shrink-0 text-muted-foreground">
        <Icon icon="radix-icons:pencil-1" class="size-3.5" aria-hidden="true" />
      </Button>
    </DialogTrigger>
    <DialogContent size="sm">
      <template #header><DialogHeader><DialogTitle>Default activity view</DialogTitle><DialogDescription>Choose which view opens when you select Activities.</DialogDescription></DialogHeader></template>
      <FormField :id="selectId" v-slot="{ controlAttrs }" label="Activity view">
        <Select v-model="draft" :disabled="!prefs.canEdit.value">
          <SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem v-for="view in prefs.state.value.tabs.order" :key="view" :value="view">{{ labels[view] }}</SelectItem></SelectContent>
        </Select>
      </FormField>
      <template #footer>
        <Button type="button" variant="outline" @click="open = false">Cancel</Button>
        <Button type="button" :disabled="!prefs.canEdit.value" @click="save">Save</Button>
      </template>
    </DialogContent>
  </Dialog>
  </span>
</template>
