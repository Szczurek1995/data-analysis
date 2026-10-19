<script setup lang="ts">
import { inject } from 'vue';
import { GripVertical } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { chartReorderingKey } from '~/composables/useChartReordering';
defineProps<{ chartId: string; title: string }>();
const reorder = inject(chartReorderingKey, undefined);
</script>

<template>
  <Button
    type="button" variant="ghost" size="sm" class="h-8 w-8 shrink-0 cursor-grab touch-none px-0 active:cursor-grabbing"
    :aria-label="`Reorder ${title}`" :title="`Drag ${title} to reorder, or use the Up and Down keys`"
    :disabled="!reorder?.canEdit.value"
    @pointerdown="reorder?.start($event, chartId)" @pointermove="reorder?.track($event)" @pointerup="reorder?.finish()" @pointercancel="reorder?.cancel()" @lostpointercapture="reorder?.cancel()"
    @keydown.up.prevent="reorder?.moveBy(chartId, -1)" @keydown.down.prevent="reorder?.moveBy(chartId, 1)" @keydown.esc.prevent="reorder?.cancel()">
    <GripVertical class="size-4" aria-hidden="true" />
  </Button>
</template>
