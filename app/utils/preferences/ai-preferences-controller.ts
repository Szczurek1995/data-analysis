import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { normalizeAiPreferences, type AiPreferences } from '#shared/types/ai';
import type { TrainingPreferences } from '#shared/types/domain';

/** Account-scoped state shared by Settings and analysis, including writes across navigation. */
export function createAiPreferencesController(options: {
  uid: Ref<string | null>; remote: Ref<TrainingPreferences | null>; ready: Ref<boolean>;
  save: (preferences: AiPreferences) => Promise<void>;
}) {
  const state = shallowRef(normalizeAiPreferences(undefined));
  const saving = ref(false), dirty = ref(false), error = ref('');
  const canEdit = computed(() => !!options.uid.value && options.ready.value);
  let epoch = 0, version = 0;
  watch(options.uid, () => {
    ++epoch; ++version;
    state.value = normalizeAiPreferences(undefined);
    saving.value = false; dirty.value = false; error.value = '';
  }, { flush: 'sync' });
  watch(options.remote, value => {
    if (!dirty.value) state.value = normalizeAiPreferences(value?.ai);
  }, { immediate: true, flush: 'sync' });
  async function flush() {
    if (!canEdit.value || saving.value || !dirty.value) return;
    const account = epoch, ticket = version;
    const snapshot = normalizeAiPreferences(state.value);
    saving.value = true; error.value = '';
    try {
      await options.save(snapshot);
      if (account !== epoch) return;
      if (ticket === version) dirty.value = false;
    } catch {
      if (account === epoch && ticket === version) error.value = 'Could not save your AI selection. Please retry.';
    } finally {
      if (account === epoch) {
        saving.value = false;
        if (dirty.value && !error.value) void flush();
      }
    }
  }
  function update(value: AiPreferences) {
    if (!canEdit.value) return;
    state.value = normalizeAiPreferences(value);
    ++version; dirty.value = true; error.value = '';
    void flush();
  }
  watch(options.ready, ready => { if (ready && dirty.value && !error.value) void flush(); });
  return { state, saving, dirty, error, canEdit, update, retry: flush };
}
