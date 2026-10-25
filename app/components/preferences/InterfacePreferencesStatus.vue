<script setup lang="ts">
import { Button } from '@/components/ui/button';
const prefs = useInterfacePreferences();
const data = useFirestoreData();
defineProps<{ errorsOnly?: boolean }>();
</script>
<template>
  <div class="text-xs text-muted-foreground" role="status" aria-live="polite">
    <div v-if="prefs.loadError.value" class="flex flex-wrap items-center gap-2">
      <span>{{ prefs.loadError.value }}</span>
      <Button variant="outline" size="sm" @click="data.reloadInterfacePreferences()">Retry</Button>
    </div>
    <div v-else-if="prefs.error.value" class="flex flex-wrap items-center gap-2">
      <span>{{ prefs.error.value }}</span>
      <Button variant="outline" size="sm" :disabled="prefs.saving.value" @click="prefs.retry()">Retry</Button>
    </div>
    <span v-else-if="!errorsOnly && prefs.saving.value">Saving preferences…</span>
    <span v-else-if="!errorsOnly && prefs.dirty.value">Unsaved changes</span>
  </div>
</template>
