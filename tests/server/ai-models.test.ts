import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAiCatalog, parseAiSelection, supportsAnalysis } from '../../server/utils/ai-models';

const { fetch, user } = vi.hoisted(() => ({ fetch: vi.fn(), user: vi.fn() }));
vi.mock('ofetch', () => ({ $fetch: fetch }));
vi.mock('../../server/utils/strava-user', () => ({ requireStravaUser: user }));
beforeEach(() => { fetch.mockReset(); user.mockReset(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const keys = { googleApiKey: 'gemini-secret', openaiApiKey: 'openai-secret' };
const googleModel = (id: string, methods = ['generateContent']) => ({ name: `models/${id}`, supportedGenerationMethods: methods });

describe('AI catalog', () => {
  it('does not contact unconfigured providers', async () => {
    const result = await createAiCatalog().list({});
    expect(result.providers.map(item => item.status)).toEqual(['not_configured', 'not_configured']);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('paginates both providers, deduplicates and filters incompatible or retired models', async () => {
    fetch.mockImplementation(async (url: string, options: { query?: { pageToken?: string; after?: string } }) => {
      if (url.includes('googleapis')) return options.query?.pageToken
        ? { models: [googleModel('gemini-2.5-pro'), googleModel('gemini-2.5-flash')] }
        : { models: [googleModel('gemini-2.5-flash'), googleModel('gemini-2.5-flash-image'), googleModel('gemini-3-pro', ['embedContent'])], nextPageToken: 'next-google' };
      return options.query?.after
        ? { data: [{ id: 'gpt-6-astra' }, { id: 'gpt-4o', shutdown_date: '2020-01-01' }] }
        : { data: [{ id: 'gpt-6-luna' }, { id: 'gpt-realtime' }, { id: 'text-embedding-3-small' }], has_more: true, last_id: 'next-openai' };
    });
    const result = await createAiCatalog().list(keys);
    expect(result.providers[0]?.models.map(model => model.id)).toEqual(['gemini-2.5-flash', 'gemini-2.5-pro']);
    expect(result.providers[1]?.models.map(model => model.id)).toEqual(['gpt-6-astra', 'gpt-6-luna']);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(result)).not.toContain('secret');
  });
  it('shares concurrent loads, expires after five minutes and invalidates on key change', async () => {
    vi.useFakeTimers();
    fetch.mockResolvedValue({ data: [{ id: 'gpt-6-luna' }] });
    const catalog = createAiCatalog();
    await Promise.all([catalog.list({ openaiApiKey: 'one' }), catalog.list({ openaiApiKey: 'one' })]);
    await catalog.list({ openaiApiKey: 'one' });
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(300_001);
    await catalog.list({ openaiApiKey: 'one' });
    await catalog.list({ openaiApiKey: 'two' });
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it('isolates invalid keys and does not cache failures', async () => {
    fetch.mockImplementation(async (url: string) => {
      if (url.includes('googleapis')) throw { response: { status: 401 }, message: 'https://example?key=secret' };
      return { data: [{ id: 'gpt-6-luna' }] };
    });
    const catalog = createAiCatalog();
    const result = await catalog.list(keys);
    expect(result.providers[0]).toMatchObject({ status: 'error', models: [] });
    expect(result.providers[1]).toMatchObject({ status: 'ready' });
    expect(JSON.stringify(result)).not.toContain('secret');
    await catalog.list(keys);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it('fails safely on malformed or looping catalogs', async () => {
    fetch.mockResolvedValueOnce({ models: [googleModel('gemini-2.5-flash')], nextPageToken: 'repeat' }).mockResolvedValueOnce({ models: [], nextPageToken: 'repeat' });
    expect((await createAiCatalog().list({ googleApiKey: 'key' })).providers[0]?.status).toBe('error');
    fetch.mockResolvedValueOnce({ data: null });
    expect((await createAiCatalog().list({ openaiApiKey: 'key' })).providers[1]?.status).toBe('error');
  });
  it('authenticates the catalog endpoint before contacting providers', async () => {
    user.mockRejectedValueOnce(new Error('Unauthorized'));
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
    const endpoint = (await import('../../server/api/ai/models.get')).default;
    await expect(endpoint({} as never)).rejects.toThrow('Unauthorized');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('analysis model compatibility', () => {
  it.each(['gpt-4o', 'gpt-4.1-mini', 'gpt-5-mini', 'gpt-6.1-sol', 'gpt-6.1-terra', 'gpt-6-luna', 'gpt-6-astra-2026-10-01'])('accepts text families: %s', id => expect(supportsAnalysis('openai', id)).toBe(true));
  it.each(['gpt-4-turbo', 'gpt-4o-2024-05-13', 'gpt-4o-audio-preview', 'gpt-6-codex', 'gpt-6-cyber', 'ft:gpt-4o:private', '../../models'])('excludes incompatible OpenAI models: %s', id => expect(supportsAnalysis('openai', id)).toBe(false));
  it('preserves the legacy selection and rejects incomplete selections', () => {
    expect(parseAiSelection(undefined)).toEqual({ provider: 'gemini', model: 'gemini-2.5-flash' });
    expect(() => parseAiSelection({ provider: 'openai' })).toThrow();
    expect(() => parseAiSelection({ provider: 'openai', model: 'gpt-image-2' })).toThrow();
  });
});
