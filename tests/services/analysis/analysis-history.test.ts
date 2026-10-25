import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAnalysisHistory } from '../../../app/services/analysis/analysis-history';
import type { AnalysisEntry } from '#shared/types/domain';

afterEach(() => vi.useRealTimers());
const entries = Array.from({ length: 45 }, (_, i) => ({ id: String(i), date: String(100 - i), analysis: 'Plan ' + i }));
function fixture() {
  let receive: (rows: AnalysisEntry[]) => void = () => {};
  const detach = vi.fn();
  const subscribe = vi.fn((count: number, next: typeof receive, _error: (cause: Error) => void) => { receive = next; next(entries.slice(0, count)); return detach; });
  return { history: createAnalysisHistory(subscribe), subscribe, detach, deliver: (rows: AnalysisEntry[]) => receive(rows) };
}
describe('bounded live analysis history', () => {
  it('loads 20 records at a time and preserves live updates and deletions without duplicates', async () => {
    const { history, subscribe, deliver } = fixture();
    await history.start();
    expect(subscribe.mock.calls[0]![0]).toBe(21);
    expect(history.entries.value).toHaveLength(20);
    expect(history.hasMore.value).toBe(true);
    await history.loadMore();
    expect(subscribe.mock.calls[1]![0]).toBe(41);
    expect(history.entries.value).toHaveLength(40);
    deliver([{ id: 'new', date: '101', analysis: 'New' }, ...entries.slice(0, 40)]);
    expect(history.entries.value[0]!.id).toBe('new');
    deliver(entries.filter(entry => entry.id !== '1').slice(0, 41));
    expect(history.entries.value.some(entry => entry.id === '1')).toBe(false);
    expect(new Set(history.entries.value.map(entry => entry.id)).size).toBe(40);
    await history.loadMore();
    expect(history.entries.value).toHaveLength(45);
    expect(history.hasMore.value).toBe(false);
    history.stop();
  });
  it('ignores callbacks and pending loads from a previous account', async () => {
    const { history, subscribe, deliver } = fixture();
    await history.start();
    const old = subscribe.mock.calls[0]![1];
    history.stop();
    await history.start();
    old([{ id: 'other-account', date: '999', analysis: 'Private' }]);
    expect(history.entries.value[0]!.id).toBe('0');
    history.stop();
    deliver(entries);
    expect(history.entries.value).toEqual([]);
  });
  it('retains the current page on timeout and allows a retry', async () => {
    const { history, subscribe } = fixture();
    await history.start();
    subscribe.mockImplementationOnce(() => () => {});
    vi.useFakeTimers();
    const pending = history.loadMore();
    const assertion = expect(pending).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(20_000); await assertion;
    expect(history.entries.value).toHaveLength(20);
    expect(history.loading.value).toBe(false);
    expect(history.error.value).toContain('timed out');
    await history.loadMore();
    expect(history.entries.value).toHaveLength(40);
    expect(history.error.value).toBe('');
    history.stop();
  });
  it('does not let a cancelled load clear the loading state of a new account', async () => {
    const callbacks: Array<(entries: AnalysisEntry[]) => void> = [];
    const history = createAnalysisHistory((_count, next) => { callbacks.push(next); return () => {}; });
    const previous = history.start();
    const cancelled = expect(previous).rejects.toThrow('account has changed');
    history.stop();
    const current = history.start();
    await cancelled;
    expect(history.loading.value).toBe(true);
    callbacks[0]!(entries);
    expect(history.entries.value).toEqual([]);
    callbacks[1]!([{ id: 'current', date: 'today', analysis: 'Current account' }]);
    await current;
    expect(history.entries.value[0]!.id).toBe('current');
    expect(history.loading.value).toBe(false);
    history.stop();
  });
});
