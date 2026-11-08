import type { AnalysisAttempt, AnalysisAttemptDetail, AnalysisAttemptFilters, AnalysisAttemptPage } from '#shared/types/analysis-attempt';
import { ref, watch, onScopeDispose, type Ref } from 'vue';

/** Query-backed pagination: filters apply before the server's page limit. */
export function useAnalysisAttempts(uid: Ref<string | null>) {
  const entries = ref<AnalysisAttempt[]>([]), loading = ref(false), error = ref('');
  const nextCursor = ref<string | null>(null);
  let epoch = 0;
  let filters: AnalysisAttemptFilters = {};
  let controller: AbortController | null = null;
  function stop() { ++epoch; controller?.abort(); entries.value = []; nextCursor.value = null; error.value = ''; loading.value = false; }
  watch(uid, stop);
  onScopeDispose(stop);
  async function load(value: AnalysisAttemptFilters = filters, more = false) {
    if (!uid.value) return;
    controller?.abort(); controller = new AbortController();
    const version = ++epoch, owner = uid.value;
    filters = { ...value }; loading.value = true; error.value = '';
    if (!more) { entries.value = []; nextCursor.value = null; }
    try {
      const page = await $fetch<AnalysisAttemptPage>('/api/analysis-attempts', { query: { ...filters, ...(more && nextCursor.value ? { cursor: nextCursor.value } : {}) }, signal: controller.signal, timeout: 20_000, retry: 0 });
      if (version !== epoch || uid.value !== owner) return;
      entries.value = more ? [...new Map([...entries.value, ...page.entries].map(entry => [entry.id, entry])).values()] : page.entries;
      nextCursor.value = page.nextCursor;
    } catch (cause) {
      const failure = cause as { data?: { code?: string; data?: { code?: string } } };
      const code = failure.data?.data?.code ?? failure.data?.code;
      if (version === epoch) error.value = code === 'analysis_log_indexes_not_ready'
        ? 'Analysis log filters are being prepared. Please retry shortly.'
        : 'Could not load analysis logs. Please retry.';
    }
    finally { if (version === epoch) loading.value = false; }
  }
  async function detail(id: string) {
    const owner = uid.value;
    const value = await $fetch<AnalysisAttemptDetail>(`/api/analysis-attempts/${encodeURIComponent(id)}`, { timeout: 20_000, retry: 0 });
    if (!owner || owner !== uid.value) throw new Error('The account has changed.');
    return value;
  }
  return { entries, loading, error, nextCursor, load, loadMore: () => load(filters, true), detail };
}
