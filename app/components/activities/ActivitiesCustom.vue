<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { Button } from '@/components/ui/button';
import { useAppStore } from '~/utils/stores/app';
import DashboardGrid from '../dashboard/DashboardGrid.vue';
import DashboardEditor from '../dashboard/DashboardEditor.vue';
const props = defineProps<{ active: boolean }>();
const prefs = useInterfacePreferences();
const { activities } = storeToRefs(useAppStore());
const filters = computed(() => prefs.state.value.activityFilters);
const editOpen = ref(false);
const root = ref<HTMLElement>();
function restoreEditorFocus(event: Event) {
  event.preventDefault();
  root.value?.querySelector<HTMLButtonElement>('[data-edit-dashboard]')?.focus();
}
const theme = useColorMode();
const dark = computed(() => theme.value === 'dark');
</script>
<template>
  <div ref="root" class="min-w-0 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3"><p class="text-xs text-muted-foreground">Your dashboard</p><Button data-edit-dashboard variant="outline" size="sm" :disabled="!prefs.canEdit.value" @click="editOpen = true">Edit dashboard</Button></div>
    <div v-if="!prefs.state.value.custom.blocks.length" class="activity-card space-y-3 p-8 text-center"><h3 class="text-lg font-semibold">Build your own dashboard</h3><p class="text-sm text-muted-foreground">Choose summaries, charts, tables and calendars to see your training your way.</p><Button :disabled="!prefs.canEdit.value" @click="editOpen = true">Add block</Button></div>
    <DashboardGrid v-else :blocks="prefs.state.value.custom.blocks" :filters="filters" :activities="activities" :active="props.active" :dark="dark" @update:blocks="prefs.update({ 'custom.blocks': $event }, true)" />
    <DashboardEditor v-model:open="editOpen" @close-auto-focus="restoreEditorFocus" />
  </div>
</template>
