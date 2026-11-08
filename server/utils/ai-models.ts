import { createHash } from 'node:crypto';
import { $fetch } from 'ofetch';
import { createError } from 'h3';
import { AI_PROVIDERS, DEFAULT_AI_SELECTION, isAiProvider, type AiCatalog, type AiModel, type AiProvider, type AiProviderCatalog, type AiSelection } from '#shared/types/ai';
import { aiProviderError } from './ai-errors';

export interface AiKeys { googleApiKey?: string; openaiApiKey?: string }
export const aiKey = (keys: AiKeys, provider: AiProvider) => (provider === 'gemini' ? keys.googleApiKey : keys.openaiApiKey)?.trim() ?? '';
const CACHE_MS = 5 * 60_000;

// Only known text-generating families; specialized endpoints and fine-tunes are intentionally excluded.
export function supportsAnalysis(provider: AiProvider, id: string): boolean {
  if (/image|audio|live|realtime|tts|transcrib|embedding|codex|computer|search|deep-research|cyber|rosalind|robotics/i.test(id)) return false;
  if (provider === 'openai' && /^gpt-4o-\d{4}-\d{2}-\d{2}$/.test(id) && id.slice(-10) < '2024-08-06') return false;
  return provider === 'gemini'
    ? /^gemini-(?:2\.5|3(?:\.\d+)?)-(?:flash|pro)(?:-|$)/.test(id)
    : /^gpt-(?:4o(?:-mini)?|4\.1(?:-mini|-nano)?|[56](?:\.\d+)?(?:-(?:mini|nano|sol|terra|luna|astra))?)(?:-\d{4}-\d{2}-\d{2})?$/.test(id);
}

async function fetchModels(provider: AiProvider, key: string): Promise<AiModel[]> {
  const signal = AbortSignal.timeout(20_000);
  const found = new Map<string, AiModel>();
  let cursor: string | undefined;
  const seen = new Set<string>();
  for (let page = 0; page < 100; page++) {
    if (provider === 'gemini') {
      const result: { models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[]; nextPageToken?: string } = await $fetch('https://generativelanguage.googleapis.com/v1beta/models', {
        headers: { 'x-goog-api-key': key }, query: { pageSize: 100, ...(cursor ? { pageToken: cursor } : {}) }, timeout: 10_000, retry: 0, signal,
      });
      if (!Array.isArray(result.models)) throw new Error('Invalid model catalog');
      for (const model of result.models) {
        const id = model.name.replace(/^models\//, '');
        if (supportsAnalysis(provider, id) && model.supportedGenerationMethods?.includes('generateContent')) found.set(id, { id, label: model.displayName ? `${model.displayName} (${id})` : id });
      }
      cursor = result.nextPageToken;
    } else {
      const result: { data: { id: string; shutdown_date?: string | null }[]; has_more?: boolean; last_id?: string } = await $fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${key}` }, ...(cursor ? { query: { after: cursor } } : {}), timeout: 10_000, retry: 0, signal,
      });
      if (!Array.isArray(result.data)) throw new Error('Invalid model catalog');
      for (const model of result.data) {
        if (supportsAnalysis(provider, model.id) && (!model.shutdown_date || Date.parse(model.shutdown_date) > Date.now())) found.set(model.id, { id: model.id, label: model.id });
      }
      cursor = result.has_more ? result.last_id ?? result.data.at(-1)?.id : undefined;
      if (result.has_more && !cursor) throw new Error('Missing model catalog cursor');
    }
    if (!cursor) return [...found.values()].sort((a, b) => a.id.localeCompare(b.id));
    if (seen.has(cursor)) throw new Error('Repeated model catalog cursor');
    seen.add(cursor);
  }
  throw new Error('Model catalog pagination limit exceeded');
}

export function createAiCatalog() {
  const cache = new Map<AiProvider, { fingerprint: string; expires: number; value?: AiProviderCatalog; pending?: Promise<AiProviderCatalog> }>();
  async function providerCatalog(provider: AiProvider, keys: AiKeys): Promise<AiProviderCatalog> {
    const key = aiKey(keys, provider);
    if (!key) { cache.delete(provider); return { provider, status: 'not_configured', models: [] }; }
    const fingerprint = createHash('sha256').update(key).digest('hex');
    const previous = cache.get(provider);
    if (previous?.fingerprint === fingerprint) {
      if (previous.pending) return previous.pending;
      if (previous.value && previous.expires > Date.now()) return previous.value;
    }
    const entry: { fingerprint: string; expires: number; value?: AiProviderCatalog; pending?: Promise<AiProviderCatalog> } = { fingerprint, expires: 0 };
    const pending = (async (): Promise<AiProviderCatalog> => {
      try {
        const value: AiProviderCatalog = { provider, status: 'ready', models: await fetchModels(provider, key) };
        entry.value = value; entry.expires = Date.now() + CACHE_MS;
        return value;
      } catch (error) {
        return { provider, status: 'error', models: [], message: aiProviderError(provider, error).statusMessage };
      } finally { entry.pending = undefined; }
    })();
    entry.pending = pending; cache.set(provider, entry);
    return pending;
  }
  return {
    providerCatalog,
    async list(keys: AiKeys): Promise<AiCatalog> { return { providers: await Promise.all(AI_PROVIDERS.map(provider => providerCatalog(provider, keys))) }; },
  };
}

export const aiCatalog = createAiCatalog();

export function parseAiSelection(value: unknown): AiSelection {
  if (value === undefined) return { ...DEFAULT_AI_SELECTION };
  const selection = value as Partial<AiSelection> | null;
  if (!selection || typeof selection !== 'object' || Array.isArray(selection) || !isAiProvider(selection.provider) || typeof selection.model !== 'string' || selection.model.length > 200 || !supportsAnalysis(selection.provider, selection.model)) {
    throw createError({ statusCode: 400, statusMessage: 'Choose a supported AI provider and model.' });
  }
  return { provider: selection.provider, model: selection.model };
}

export async function validateAiSelection(selection: AiSelection, keys: AiKeys, legacy = false) {
  if (!aiKey(keys, selection.provider)) throw createError({ statusCode: 503, statusMessage: 'The selected AI provider has no server API key.', data: { code: 'ai_not_configured' } });
  // Existing clients retain the fixed Gemini route without a new catalog dependency.
  if (legacy) return;
  const catalog = await aiCatalog.providerCatalog(selection.provider, keys);
  if (catalog.status !== 'ready') throw createError({ statusCode: 503, statusMessage: catalog.message ?? 'Could not load AI models. Please retry.', data: { code: 'ai_catalog_error' } });
  if (!catalog.models.some(model => model.id === selection.model)) throw createError({ statusCode: 400, statusMessage: 'The selected AI model is unavailable. Refresh the list and choose another model.', data: { code: 'ai_model_unavailable' } });
}
