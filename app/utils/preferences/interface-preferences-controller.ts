import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { applyPreferencePatch, normalizeInterfacePreferences, type InterfacePreferences, type PreferencePatch } from './interface-preferences';

export function createInterfacePreferencesController(options: {
  uid: Ref<string | null>;
  remote: Ref<InterfacePreferences | null>;
  loaded: Ref<boolean>;
  loadError: Ref<string>;
  save: (patch: PreferencePatch) => Promise<InterfacePreferences>;
}) {
  const state = shallowRef(normalizeInterfacePreferences(null));
  const error = ref('');
  const saving = ref(false);
  let base = normalizeInterfacePreferences(null);
  let pending: PreferencePatch = {};
  let epoch = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const dirty = ref(false);
  function render() { state.value = applyPreferencePatch(base, pending); dirty.value = Object.keys(pending).length > 0; }
  watch(options.uid, () => {
    epoch++;
    clearTimeout(timer);
    pending = {};
    base = normalizeInterfacePreferences(null);
    saving.value = false;
    error.value = '';
    render();
  }, { flush: 'sync' });
  watch(options.remote, value => { base = normalizeInterfacePreferences(value); render(); }, { immediate: true, flush: 'sync' });
  async function flush() {
    clearTimeout(timer);
    if (saving.value || !dirty.value || !options.loaded.value || !options.uid.value) return;
    const generation = epoch;
    const patch = { ...pending };
    saving.value = true;
    error.value = '';
    try {
      const saved = await options.save(patch);
      if (generation !== epoch) return;
      base = normalizeInterfacePreferences(saved);
      pending = Object.fromEntries(Object.entries(pending).filter(([key, value]) => value !== patch[key]));
      render();
    } catch {
      if (generation === epoch) error.value = 'Not saved. Check your connection and try again.';
    } finally {
      if (generation === epoch) {
        saving.value = false;
        if (!error.value && dirty.value) void flush();
      }
    }
  }
  function update(patch: PreferencePatch, immediate = false) {
    if (!options.loaded.value || !options.uid.value) return;
    // Copy JSON values so later draft edits cannot mutate an in-flight write.
    pending = { ...pending, ...JSON.parse(JSON.stringify(patch)) };
    render();
    clearTimeout(timer);
    if (immediate) void flush();
    else timer = setTimeout(() => void flush(), 500);
  }
  watch(options.loaded, loaded => { if (loaded && dirty.value && !error.value) void flush(); });
  return { state, accountId: options.uid, loaded: options.loaded, loadError: options.loadError, error, saving, dirty, canEdit: computed(() => options.loaded.value && !!options.uid.value), update, retry: flush };
}
