<script setup lang="ts">
import { Icon } from '@iconify/vue';
defineProps<{ items: Array<{ label: string; value: string; icon: string }>; compact: boolean }>();
</script>

<template>
  <dl
    v-if="items.length" aria-label="Training summary" class="grid grid-cols-1"
    :class="[items.length === 3 ? 'sm:grid-cols-3' : items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1', compact ? 'activity-card overflow-hidden' : 'gap-3']">
    <div
      v-for="item in items" :key="item.label" class="min-w-0"
      :class="compact ? 'flex items-center justify-between gap-3 border-t border-border p-3 first:border-t-0 sm:flex-col sm:items-start sm:border-t-0 sm:border-l sm:p-4 sm:first:border-l-0 xl:flex-row xl:items-center' : 'activity-card p-5 sm:p-6'">
      <dt class="flex min-w-0 items-center gap-2 text-xs font-semibold text-muted-foreground" :class="compact ? '' : 'justify-between uppercase tracking-wider'">
        <Icon :icon="item.icon" class="shrink-0 text-primary" :class="compact ? 'size-4' : 'order-last size-5'" aria-hidden="true" />
        <span class="break-words">{{ item.label }}</span>
      </dt>
      <dd class="m-0 min-w-0" :class="compact ? 'max-w-full shrink-0' : 'mt-3'">
        <span class="block break-words font-extrabold tracking-tight tabular-nums" :class="compact ? 'text-lg' : 'text-3xl'">{{ item.value }}</span>
        <span v-if="!compact" class="mt-1 block text-xs text-muted-foreground">Selected period</span>
      </dd>
    </div>
  </dl>
</template>
