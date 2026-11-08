import { computed, onScopeDispose, ref } from 'vue';
import type { AiCatalog, AiPreferences, AiSelection } from '#shared/types/ai';

export function useAiModels(preferences: () => AiPreferences) {
  const catalog = ref<AiCatalog>({ providers: [] });
  const loading = ref(false);
  const error = ref('');
  let version = 0;
  onScopeDispose(() => { ++version; });
  async function load() {
    const ticket = ++version;
    loading.value = true; error.value = '';
    try {
      const result = await $fetch<AiCatalog>('/api/ai/models');
      if (ticket === version) catalog.value = result;
    } catch {
      if (ticket === version) { catalog.value = { providers: [] }; error.value = 'Could not load AI models. Please retry.'; }
    } finally { if (ticket === version) loading.value = false; }
  }
  const selection = computed<AiSelection | null>(() => {
    if (loading.value || error.value) return null;
    const saved = preferences();
    const model = saved.models[saved.provider];
    const provider = catalog.value.providers.find(item => item.provider === saved.provider);
    return model && provider?.status === 'ready' && provider.models.some(item => item.id === model) ? { provider: saved.provider, model } : null;
  });
  return { catalog, loading, error, selection, load };
}
