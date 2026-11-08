<script setup lang="ts">
import { Icon } from '@iconify/vue';
defineProps<{ label: string; items: readonly { id: string; to: string; label: string; icon: string; active: boolean }[]; compact?: boolean }>();
const emit = defineEmits<{ navigate: [] }>();
</script>

<template>
  <ul :aria-label="label" class="m-0 list-none" :class="compact ? 'mt-2 flex flex-col items-center gap-1 border-y border-border py-2' : 'ml-6 mt-2 space-y-1 border-l border-border pl-3'">
    <li v-for="item in items" :key="item.id">
      <NuxtLink
        :to="item.to" :aria-current="item.active ? 'page' : undefined" :aria-label="compact ? item.label : undefined" :title="compact ? item.label : undefined"
        class="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        :class="compact ? ['rail-button text-muted-foreground', { 'rail-active': item.active }] : ['flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors', item.active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground']"
        @click="emit('navigate')">
        <Icon :icon="item.icon" :class="compact ? 'size-5' : 'size-4 shrink-0'" aria-hidden="true" /><span v-if="!compact">{{ item.label }}</span>
      </NuxtLink>
    </li>
  </ul>
</template>
