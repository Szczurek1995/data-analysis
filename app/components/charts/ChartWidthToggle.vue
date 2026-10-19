<script setup lang="ts">
import { computed } from 'vue';
import { Maximize2, Minimize2 } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
const props = defineProps<{ chartId: string; title: string }>();
const prefs = useInterfacePreferences();
const fullWidth = computed(() => prefs.state.value.layout.charts.fullWidth.includes(props.chartId));
const action = computed(() => fullWidth.value ? `Reduce ${props.title} to one column` : `Expand ${props.title} to two columns`);
function toggle() {
  const layout = prefs.state.value.layout.charts;
  const widths = fullWidth.value ? layout.fullWidth.filter(id => id !== props.chartId) : [...layout.fullWidth, props.chartId];
  prefs.update({ 'layout.charts': { ...layout, fullWidth: widths } }, true);
}
</script>

<template>
  <Button type="button" variant="ghost" size="sm" class="hidden h-8 w-8 shrink-0 px-0 xl:inline-flex" :aria-label="action" :title="action" :aria-pressed="fullWidth" :disabled="!prefs.canEdit.value" @click="toggle">
    <Minimize2 v-if="fullWidth" class="size-4" aria-hidden="true" />
    <Maximize2 v-else class="size-4" aria-hidden="true" />
  </Button>
</template>
