import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateAnalysisText } from '../../server/utils/generate-analysis';
import type { GenerativeModel } from '@google/generative-ai';

afterEach(() => vi.useRealTimers());
const request = { contents: [{ role: 'user', parts: [{ text: 'Plan' }] }] };
describe('bounded AI generation', () => {
  it('aborts a stalled provider call and releases the caller', async () => {
    vi.useFakeTimers();
    const generateContent = vi.fn<GenerativeModel['generateContent']>(() => new Promise<never>(() => {}));
    const result = generateAnalysisText({ generateContent }, request, 100);
    const assertion = expect(result).rejects.toMatchObject({ statusCode: 504 });
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
    expect(generateContent.mock.calls[0]![1]?.signal?.aborted).toBe(true);
  });
  it('rejects blank responses', async () => {
    const generateContent = vi.fn().mockResolvedValue({ response: { text: () => '  ' } });
    await expect(generateAnalysisText({ generateContent }, request)).rejects.toMatchObject({ statusCode: 502 });
  });
  it('preserves provider failures and returns successful content', async () => {
    const generateContent = vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({ response: { text: () => '<p>Plan</p>' } });
    await expect(generateAnalysisText({ generateContent }, request)).rejects.toThrow('Unavailable');
    await expect(generateAnalysisText({ generateContent }, request)).resolves.toBe('<p>Plan</p>');
  });
});
