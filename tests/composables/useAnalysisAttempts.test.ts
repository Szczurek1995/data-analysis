import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref, nextTick } from 'vue';
import { useAnalysisAttempts } from '../../app/composables/useAnalysisAttempts';
import type { AnalysisAttemptPage } from '#shared/types/analysis-attempt';
const fetch = vi.fn();
beforeEach(() => { fetch.mockReset(); vi.stubGlobal('$fetch', fetch); });
afterEach(() => vi.unstubAllGlobals());
function fixture() {
  const scope = effectScope(), uid = ref<string | null>('owner');
  const history = scope.run(() => useAnalysisAttempts(uid))!;
  return { scope, uid, history };
}
describe('analysis log queries', () => {
  it('distinguishes index preparation from a generic load failure', async () => {
    const { scope, history } = fixture();
    try {
      fetch.mockRejectedValueOnce({ data: { data: { code: 'analysis_log_indexes_not_ready' } } });
      await history.load({ provider: 'gemini' });
      expect(history.error.value).toBe('Analysis log filters are being prepared. Please retry shortly.');
    } finally { scope.stop(); }
  });
  it('queries all matching history before pagination, deduplicates and preserves loaded rows on a failed next page', async () => {
    const { scope, history } = fixture();
    try {
      fetch.mockResolvedValueOnce({ entries: [{ id: 'a' }], nextCursor: 'a' });
      await history.load({ provider: 'openai', status: 'failed', model: 'old-model' });
      expect(fetch.mock.calls[0]![1].query).toEqual({ provider: 'openai', status: 'failed', model: 'old-model' });
      fetch.mockRejectedValueOnce(new Error('Offline')); await history.loadMore();
      expect(history.entries.value.map(row => row.id)).toEqual(['a']); expect(history.nextCursor.value).toBe('a');
      fetch.mockResolvedValueOnce({ entries: [{ id: 'a' }, { id: 'b' }], nextCursor: null }); await history.loadMore();
      expect(fetch.mock.calls[2]![1].query.cursor).toBe('a');
      expect(history.entries.value.map(row => row.id)).toEqual(['a', 'b']);
      expect(history.error.value).toBe('');
    } finally { scope.stop(); }
  });
  it('ignores stale filter responses and clears private history on an account change', async () => {
    const { scope, history, uid } = fixture();
    try {
      let resolve!: (value: AnalysisAttemptPage) => void;
      fetch.mockImplementationOnce(() => new Promise<AnalysisAttemptPage>(done => { resolve = done; }));
      const old = history.load({ provider: 'gemini' });
      fetch.mockResolvedValueOnce({ entries: [{ id: 'new' }], nextCursor: null });
      await history.load({ provider: 'openai' }); resolve({ entries: [], nextCursor: null }); await old;
      expect(history.entries.value.map(row => row.id)).toEqual(['new']);
      uid.value = 'other'; await nextTick(); expect(history.entries.value).toEqual([]);
    } finally { scope.stop(); }
  });
});
