<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { onMounted, ref } from 'vue';
const mobile = useMediaQuery('(max-width: 639px)');
// Render ordinary inline markup during SSR and hydration. Only mount a
// Teleport on the client, where the custom header target actually exists.
const mounted = ref(false);
onMounted(() => { mounted.value = true; });
</script>
<template>
  <div v-if="!mounted" class="flex shrink-0 items-center gap-2"><slot /></div>
  <Teleport v-else defer to="#mobile-page-actions" :disabled="!mobile">
    <div class="flex shrink-0 items-center gap-2"><slot /></div>
  </Teleport>
</template>
