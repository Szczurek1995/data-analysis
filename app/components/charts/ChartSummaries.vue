<script setup lang="ts">
import { Icon } from '@iconify/vue';
defineProps<{ items: Array<{ label: string; value: string; icon: string }>; compact: boolean }>();
</script>

<template>
  <dl
    v-if="items.length" aria-label="Training summary" class="training-summary grid grid-cols-1"
    :class="[items.length === 3 ? 'sm:grid-cols-3' : items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1', compact ? 'activity-card overflow-hidden' : 'gap-3']">
    <div
      v-for="item in items" :key="item.label" class="min-w-0"
      :class="compact ? [$slots.actions ? 'summary-with-actions grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1' : 'flex items-center justify-between gap-3 sm:flex-col sm:items-start xl:flex-row xl:items-center', 'border-t border-border p-3 first:border-t-0 sm:border-t-0 sm:border-l sm:p-4 sm:first:border-l-0'] : 'activity-card p-5 sm:p-6'">
      <dt class="flex min-w-0 items-center gap-2 text-xs font-semibold text-muted-foreground" :class="compact ? '' : 'justify-between uppercase tracking-wider'">
        <Icon v-if="compact || !$slots.actions" :icon="item.icon" class="shrink-0 text-primary" :class="compact ? 'size-4' : 'order-last size-5'" aria-hidden="true" />
        <span class="break-words">{{ item.label }}</span>
        <slot v-if="!compact" name="actions" />
      </dt>
      <dd class="summary-value m-0 min-w-0" :class="compact ? ['max-w-full shrink-0', $slots.actions ? 'col-span-2 row-start-2' : ''] : 'mt-3'">
        <span class="block break-words font-extrabold tracking-tight tabular-nums" :class="compact ? 'text-lg' : 'text-3xl'"><slot name="value" :item="item">{{ item.value }}</slot></span>
        <span v-if="!compact" class="mt-1 block text-xs text-muted-foreground">Selected period</span>
      </dd>
      <div v-if="compact && $slots.actions" class="summary-actions col-start-2 row-start-1"><slot name="actions" /></div>
    </div>
  </dl>
</template>

<style scoped>
.training-summary { container: training-summary / inline-size; }
@container training-summary (min-width: 22rem) {
  .summary-with-actions { grid-template-columns: minmax(0, 1fr) max-content minmax(0, 1fr); }
  .summary-with-actions > .summary-value { grid-column: 2; grid-row: 1; }
  .summary-with-actions > .summary-actions { grid-column: 3; grid-row: 1; justify-self: end; }
}
</style>
