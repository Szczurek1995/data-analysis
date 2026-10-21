<template>
  <div v-if="appStore.isAuth" class="mt-3 border border-border bg-muted/30 rounded-lg font-normal break-words" :class="compact ? 'p-2 text-center text-xs [&_p]:text-xs [&_p]:my-0' : 'p-3 text-sm'" aria-live="polite">
    <template v-if="data.error.value">
      <p>{{ data.error.value }}</p>
      <button class="underline" @click="data.initialize()">Retry connection</button>
    </template>
    <p v-else-if="!data.ready.value">Connecting to the database…</p>
    <template v-else-if="data.migrationAvailable.value">
      <p>Local history was found on this computer. Import it into account {{ data.uid.value }}? The local backup will be kept.</p>
      <button :disabled="busy" class="underline mr-4" @click="importHistory">Import history</button>
      <button :disabled="busy" class="underline" @click="data.migrationAvailable.value = false">Skip for now</button>
      <p v-if="importError">{{ importError }}</p>
    </template>
    <p v-else>Connected to Firestore.</p>
  </div>
</template>

<script setup lang="ts">
import { useAppStore } from "~/utils/stores/app";
defineProps<{ compact?: boolean }>();
const appStore = useAppStore();
const data = useFirestoreData();
const busy = ref(false);
const importError = ref("");
async function importHistory() {
  busy.value = true;
  importError.value = "";
  try { await data.importLegacy(); }
  catch (cause) { importError.value = cause instanceof Error ? cause.message : "Import failed. Please try again."; }
  finally { busy.value = false; }
}
</script>
