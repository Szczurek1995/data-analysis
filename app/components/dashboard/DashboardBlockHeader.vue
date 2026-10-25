<script setup lang="ts">
import { inject } from 'vue';
import { dashboardBlockKey } from '~/composables/dashboard-controls';
import DashboardBlockControls from './DashboardBlockControls.vue';

defineProps<{ title: string; headingId?: string; descriptionId?: string }>();
const block = inject(dashboardBlockKey, undefined);
</script>
<template>
  <div class="flex min-w-0 items-start justify-between gap-3">
    <div class="min-w-0">
      <h3 :id="headingId" class="text-lg font-bold tracking-tight">{{ title }}</h3>
      <p v-if="$slots.default" :id="descriptionId" class="mt-1 text-sm text-muted-foreground"><slot /></p>
    </div>
    <slot name="actions"><DashboardBlockControls v-if="block" :block-id="block.id" :title="title" :width="block.width" /></slot>
  </div>
</template>
