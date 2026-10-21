import { ref } from 'vue';
import type { AnalysisEntry } from '#shared/types/domain';

export const ANALYSIS_PAGE_SIZE = 20;

/** A growing, bounded live window keeps edits and deletions consistent across pages. */
export function createAnalysisHistory(subscribe: (limit: number, next: (entries: AnalysisEntry[]) => void, error: (cause: Error) => void) => () => void) {
  const entries = ref<AnalysisEntry[]>([]);
  const hasMore = ref(false), loading = ref(false), error = ref('');
  let visible = ANALYSIS_PAGE_SIZE;
  let epoch = 0;
  let unsubscribe: (() => void) | undefined;
  let cancel: (() => void) | undefined;
  function detach() { unsubscribe?.(); unsubscribe = undefined; }

  function stop() {
    epoch++;
    cancel?.(); cancel = undefined;
    detach();
    entries.value = []; hasMore.value = false; loading.value = false; error.value = '';
    visible = ANALYSIS_PAGE_SIZE;
  }
  async function start(count = ANALYSIS_PAGE_SIZE) {
    if (loading.value) return;
    const version = ++epoch;
    detach();
    loading.value = true; error.value = '';
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await new Promise<void>((resolve, reject) => {
        cancel = () => reject(new Error('The account has changed.'));
        timer = setTimeout(() => reject(new Error('History loading timed out. Please retry.')), 20_000);
        unsubscribe = subscribe(count + 1, values => {
          if (version !== epoch) return;
          entries.value = values.slice(0, count);
          hasMore.value = values.length > count;
          visible = count;
          resolve();
        }, cause => {
          if (version !== epoch) return;
          error.value = 'Could not load analysis history. Please retry.';
          reject(cause);
        });
      });
    } catch (cause) {
      if (version === epoch) {
        loading.value = false; cancel = undefined;
        epoch++;
        detach();
        error.value = cause instanceof Error ? cause.message : 'Could not load analysis history.';
      }
      throw cause;
    } finally {
      clearTimeout(timer);
      // An old account must not clear a new account's loading state.
      if (version === epoch) { loading.value = false; cancel = undefined; }
    }
  }
  return { entries, hasMore, loading, error, start, stop,
    loadMore: () => start(hasMore.value ? visible + ANALYSIS_PAGE_SIZE : visible),
  };
}
