<script setup lang="ts">
import { computed, inject } from 'vue';
import { GripVertical, Maximize2, Minimize2, ChevronsDownUp, ChevronsUpDown } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { dashboardControlsKey } from '~/components/dashboard/context';
import { SUMMARY_WIDTH_LABELS } from '~/utils/dashboard/custom-dashboard';
const props = withDefaults(defineProps<{ blockId: string; title: string; width: 1 | 2; summaryWidth?: 1 | 2 | 3; compact?: boolean }>(), { compact: undefined, summaryWidth: undefined });
const controls = inject(dashboardControlsKey, undefined);
const action = computed(() => props.summaryWidth ? `Set ${props.title} width to ${SUMMARY_WIDTH_LABELS[(props.summaryWidth % 3 + 1) as 1 | 2 | 3]}` : `${props.width === 2 ? 'Reduce' : 'Expand'} ${props.title} to ${props.width === 2 ? 'one column' : 'two columns'}`);
const fullWidth = computed(() => props.summaryWidth ? props.summaryWidth === 3 : props.width === 2);
const compactAction = computed(() => `Show ${props.title} in ${props.compact ? 'standard' : 'compact'} mode`);
</script>
<template>
  <div v-if="controls" class="flex shrink-0 items-center gap-1">
    <Button
      type="button" variant="ghost" size="sm" class="h-8 w-8 shrink-0 cursor-grab touch-none px-0 active:cursor-grabbing" :aria-label="`Reorder ${title}`" :title="`Drag ${title} to reorder, or use the Up and Down keys`" :disabled="!controls.reorder.canEdit.value"
      @pointerdown="controls.reorder.start($event, blockId)" @pointermove="controls.reorder.track($event)" @pointerup="controls.reorder.finish()" @pointercancel="controls.reorder.cancel()" @lostpointercapture="controls.reorder.cancel()"
      @keydown.up.prevent="controls.reorder.moveBy(blockId, -1)" @keydown.down.prevent="controls.reorder.moveBy(blockId, 1)" @keydown.esc.prevent="controls.reorder.cancel()">
      <GripVertical class="size-4" aria-hidden="true" />
    </Button>
    <Button v-if="compact !== undefined" data-compact-control type="button" variant="ghost" size="sm" class="h-8 w-8 shrink-0 px-0" :aria-label="compactAction" :title="compactAction" :aria-pressed="compact" :disabled="!controls.reorder.canEdit.value" @click="controls.toggleCompact(blockId)">
      <ChevronsUpDown v-if="compact" class="size-4" aria-hidden="true" /><ChevronsDownUp v-else class="size-4" aria-hidden="true" />
    </Button>
    <Button data-width-control type="button" variant="ghost" size="sm" class="hidden h-8 w-8 shrink-0 px-0 xl:inline-flex" :aria-label="action" :title="summaryWidth ? `Width: ${SUMMARY_WIDTH_LABELS[summaryWidth]} · ${action}` : action" :aria-pressed="summaryWidth ? undefined : fullWidth" :disabled="!controls.reorder.canEdit.value" @click="controls.toggleWidth(blockId)">
      <Minimize2 v-if="fullWidth" class="size-4" aria-hidden="true" /><Maximize2 v-else class="size-4" aria-hidden="true" />
    </Button>
  </div>
</template>
