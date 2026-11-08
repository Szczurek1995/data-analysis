<script setup lang="ts">
import { onMounted } from 'vue';
import { useAiModels } from '~/composables/useAiModels';
import { useAiPreferences } from '~/composables/useAiPreferences';
import AiModelFields from './AiModelFields.vue';

const data = useFirestoreData();
const preferences = useAiPreferences();
const models = useAiModels(() => preferences.state.value);
onMounted(() => { void models.load(); });
</script>
<template>
  <section class="activity-card space-y-5 p-4 sm:p-6" aria-labelledby="ai-settings-heading">
    <div><h3 id="ai-settings-heading" class="text-xl font-semibold">AI</h3><p class="mt-2 text-sm text-muted-foreground">Choose the provider and model used to generate your analyses and training plans. Changes are saved automatically for your account.</p></div>
    <AiModelFields :preferences="preferences.state.value" :catalog="models.catalog.value" :loading="models.loading.value" :busy="!preferences.canEdit.value || data.analysisBusy.value" :error="models.error.value" :save-error="preferences.error.value" @update="preferences.update" @reload="models.load" @retry-save="preferences.retry" />
    <p v-if="preferences.saving.value" class="text-sm text-muted-foreground" role="status">Saving AI settings…</p>
  </section>
</template>
