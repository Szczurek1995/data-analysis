import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateProviderAnalysis } from '../../server/utils/ai-generation';
import type { AnalysisPrompt } from '../../server/utils/analysis-prompt';

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), generate: vi.fn(), model: vi.fn() }));
vi.mock('ofetch', () => ({ $fetch: mocks.fetch }));
vi.mock('@google/generative-ai', () => ({ GoogleGenerativeAI: class { getGenerativeModel(options: unknown) { mocks.model(options); return { generateContent: mocks.generate }; } } }));
const prompt: AnalysisPrompt = { systemInstruction: 'Odpowiadaj po polsku', messages: ['Plan', 'Synthetic activities'], structuredPlan: true };
const keys = { googleApiKey: 'google-secret', openaiApiKey: 'openai-secret' };
const selection = { provider: 'openai', model: 'gpt-6-luna' } as const;
function response(text = '{"analysis":"<p>Plan</p>","workouts":[]}', model = selection.model as string) {
  return { status: 'completed', model, output: [{ type: 'message', content: [{ type: 'output_text', text }] }] };
}
beforeEach(() => { vi.clearAllMocks(); mocks.fetch.mockResolvedValue(response()); mocks.generate.mockResolvedValue({ response: { text: () => 'Gemini plan' } }); });
afterEach(() => vi.useRealTimers());

describe('AI generation adapters', () => {
  it.each(['gemini', 'openai'] as const)('cancels %s generation without waiting for a provider that ignores abort', async provider => {
    const call = provider === 'gemini' ? mocks.generate : mocks.fetch;
    let release!: (value: unknown) => void;
    call.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    const controller = new AbortController();
    const result = generateProviderAnalysis({ provider, model: provider === 'gemini' ? 'gemini-2.5-flash' : selection.model }, keys, prompt, controller.signal);
    const assertion = expect(result).rejects.toMatchObject({ statusCode: 499, data: { code: 'analysis_cancelled' } });
    await vi.waitFor(() => expect(call).toHaveBeenCalledTimes(1));
    controller.abort();
    await assertion;
    expect(call.mock.calls[0]?.[1].signal.aborted).toBe(true);
    release(provider === 'gemini' ? { response: { text: () => 'Late result' } } : response());
    expect(call).toHaveBeenCalledTimes(1);
  });
  it('does not start a provider call for a request already cancelled', async () => {
    const controller = new AbortController(); controller.abort();
    await expect(generateProviderAnalysis(selection, keys, prompt, controller.signal)).rejects.toMatchObject({ data: { code: 'analysis_cancelled' } });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('records a resolved Gemini model version when supplied by the provider', async () => {
    mocks.generate.mockResolvedValueOnce({ response: { text: () => 'Plan', modelVersion: 'gemini-2.5-flash-001' } });
    expect(await generateProviderAnalysis({ provider: 'gemini', model: 'gemini-2.5-flash' }, keys, prompt)).toEqual({ text: 'Plan', ai: { provider: 'gemini', model: 'gemini-2.5-flash-001' } });
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it('sends the shared prompt to Gemini with the selected model and JSON mode', async () => {
    const ai = { provider: 'gemini', model: 'gemini-2.5-pro' } as const;
    expect(await generateProviderAnalysis(ai, keys, prompt)).toEqual({ text: 'Gemini plan', ai });
    expect(mocks.model).toHaveBeenCalledWith({ model: ai.model, systemInstruction: prompt.systemInstruction, generationConfig: { responseMimeType: 'application/json' } });
    expect(mocks.generate.mock.calls[0]?.[0].contents[1].parts[0].text).toBe(prompt.messages[1]);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('uses Responses Structured Outputs, disables retries/storage and returns resolved model metadata', async () => {
    mocks.fetch.mockResolvedValueOnce(response('<p>Plan</p>', 'gpt-6-luna-2026-10-01'));
    expect(await generateProviderAnalysis(selection, keys, prompt)).toEqual({ text: '<p>Plan</p>', ai: { provider: 'openai', model: 'gpt-6-luna-2026-10-01' } });
    const request = mocks.fetch.mock.calls[0]?.[1];
    expect(request).toMatchObject({ method: 'POST', retry: 0, body: { model: selection.model, store: false, instructions: prompt.systemInstruction, text: { format: { type: 'json_schema', strict: true } } } });
    expect(request.body.input.map((item: { content: string }) => item.content)).toEqual(prompt.messages);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it.each(['gemini', 'openai'] as const)('aborts stalled %s calls without retrying or falling back', async provider => {
    vi.useFakeTimers();
    const call = provider === 'gemini' ? mocks.generate : mocks.fetch;
    call.mockImplementationOnce(() => new Promise(() => {}));
    const result = generateProviderAnalysis({ provider, model: provider === 'gemini' ? 'gemini-2.5-flash' : selection.model }, keys, prompt);
    const assertion = expect(result).rejects.toMatchObject({ statusCode: 504, data: { code: 'ai_timeout' } });
    await vi.advanceTimersByTimeAsync(60_000);
    await assertion;
    const signal = call.mock.calls[0]?.[1].signal;
    expect(signal.aborted).toBe(true);
    expect(call).toHaveBeenCalledTimes(1);
  });
  it.each([
    [401, undefined, 'ai_access_denied', 502], [403, undefined, 'ai_access_denied', 502],
    [429, 'insufficient_quota', 'ai_billing', 502], [429, undefined, 'ai_rate_limit', 429],
    [404, undefined, 'ai_model_unavailable', 502], [500, undefined, 'ai_provider_error', 502],
  ])('maps provider status %s safely', async (status, code, expectedCode, expectedStatus) => {
    mocks.fetch.mockRejectedValueOnce({ response: { status }, data: { error: { code, message: 'secret API key' } } });
    await expect(generateProviderAnalysis(selection, keys, prompt)).rejects.toMatchObject({ statusCode: expectedStatus, data: { code: expectedCode } });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it.each([
    { status: 'incomplete', output: [] },
    { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] },
    response('   '),
  ])('rejects incomplete, refused and blank OpenAI responses', async value => {
    mocks.fetch.mockResolvedValueOnce(value);
    await expect(generateProviderAnalysis(selection, keys, prompt)).rejects.toMatchObject({ statusCode: 502 });
  });
  it.each([
    [{ status: 403 }, 'ai_access_denied'],
    [{ status: 429 }, 'ai_rate_limit'],
    [{ response: { promptFeedback: { blockReason: 'SAFETY' } } }, 'ai_refusal'],
  ])('maps Gemini errors without exposing upstream messages', async (error, code) => {
    mocks.generate.mockRejectedValueOnce({ ...error, message: 'google-secret' });
    await expect(generateProviderAnalysis({ provider: 'gemini', model: 'gemini-2.5-flash' }, keys, prompt)).rejects.toMatchObject({ data: { code } });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
