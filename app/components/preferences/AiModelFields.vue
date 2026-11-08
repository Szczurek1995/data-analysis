<template>
  <fieldset class="min-w-0 rounded-xl border border-border p-4">
    <legend class="px-2 text-sm font-bold text-primary">AI model</legend>
    <div class="grid gap-4 sm:grid-cols-2">
      <FormField v-slot="{ controlAttrs }" label="AI provider">
        <Select :model-value="preferences.provider" :disabled="busy" @update:model-value="changeProvider">
          <SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem v-for="provider in AI_PROVIDERS" :key="provider" :value="provider">{{ AI_PROVIDER_LABELS[provider] }}</SelectItem></SelectContent>
        </Select>
      </FormField>
      <FormField v-slot="{ controlAttrs }" label="Model" :error="modelError">
        <Select :model-value="selectedModel" :disabled="busy || loading || providerCatalog?.status !== 'ready' || !providerCatalog.models.length" @update:model-value="changeModel">
          <SelectTrigger v-bind="controlAttrs"><SelectValue placeholder="Choose a model" /></SelectTrigger>
          <SelectContent><SelectItem v-for="model in providerCatalog?.models ?? []" :key="model.id" :value="model.id">{{ model.label }}</SelectItem></SelectContent>
        </Select>
      </FormField>
      <div class="space-y-2 sm:col-span-2" aria-live="polite">
        <p v-if="loading" class="m-0 text-sm text-muted-foreground" role="status">Loading AI models…</p>
        <p v-else-if="statusMessage" class="m-0 text-sm text-muted-foreground">{{ statusMessage }}</p>
        <p v-if="saveError" class="m-0 text-sm text-destructive" role="alert">{{ saveError }}</p>
        <div class="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" :disabled="busy || loading" @click="emit('reload')">{{ error || providerCatalog?.status === 'error' ? 'Retry loading models' : 'Refresh models' }}</Button>
          <Button v-if="saveError" type="button" variant="outline" size="sm" :disabled="busy" @click="emit('retry-save')">Retry saving AI selection</Button>
        </div>
        <p class="m-0 text-xs text-muted-foreground">Models are listed for the server's API keys. API billing and generation limits apply separately from ChatGPT subscriptions.</p>
      </div>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { AI_PROVIDERS, AI_PROVIDER_LABELS, isAiProvider, type AiCatalog, type AiPreferences } from '#shared/types/ai';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '~/components/ui/select';
import { Button } from '~/components/ui/button';
import FormField from '~/components/shared/FormField.vue';

const props = defineProps<{ preferences: AiPreferences; catalog: AiCatalog; loading: boolean; busy: boolean; error: string; saveError: string }>();
const emit = defineEmits<{ update: [value: AiPreferences]; reload: []; 'retry-save': [] }>();
const providerCatalog = computed(() => props.catalog.providers.find(item => item.provider === props.preferences.provider));
const savedModel = computed(() => props.preferences.models[props.preferences.provider]);
const selectedModel = computed(() => providerCatalog.value?.models.some(item => item.id === savedModel.value) ? savedModel.value : undefined);
const modelError = computed(() => !props.loading && providerCatalog.value?.status === 'ready' && savedModel.value && !selectedModel.value ? 'Your saved model is unavailable. Choose another model.' : '');
const statusMessage = computed(() => {
  if (props.error) return props.error;
  const provider = providerCatalog.value;
  if (provider?.status === 'not_configured') return `Add ${props.preferences.provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'} to the server environment and restart the app to use this provider.`;
  if (provider?.status === 'error') return provider.message ?? 'Could not load models. Please retry.';
  if (provider?.status === 'ready' && !provider.models.length) return 'No supported analysis models are available for this API key.';
  return '';
});
function changeProvider(value: unknown) {
  if (isAiProvider(value)) emit('update', { provider: value, models: { ...props.preferences.models } });
}
function changeModel(value: unknown) {
  if (typeof value === 'string' && providerCatalog.value?.models.some(item => item.id === value)) emit('update', { provider: props.preferences.provider, models: { ...props.preferences.models, [props.preferences.provider]: value } });
}
</script>
