<script setup lang="ts">
import { Button } from '@/components/ui/button';
const training = useFirestoreData().training;
</script>
<template>
  <div v-if="training.error.value" class="rounded-lg border border-destructive p-3 text-sm" role="alert">
    <p>{{ training.error.value }}</p>
    <Button class="mt-2" size="sm" variant="outline" @click="training.start">Retry training connection</Button>
  </div>
  <p v-else-if="!training.loaded.value" class="text-sm text-muted-foreground" role="status">Loading training data…</p>
</template>
