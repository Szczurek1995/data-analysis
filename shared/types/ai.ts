export const AI_PROVIDERS = ['gemini', 'openai'] as const;
export type AiProvider = typeof AI_PROVIDERS[number];
export const AI_PROVIDER_LABELS: Record<AiProvider, string> = { gemini: 'Gemini', openai: 'OpenAI' };
export const DEFAULT_AI_SELECTION: AiSelection = { provider: 'gemini', model: 'gemini-2.5-flash' };

export interface AiSelection { provider: AiProvider; model: string }
export interface AiPreferences { provider: AiProvider; models: Partial<Record<AiProvider, string>> }
export interface AiModel { id: string; label: string }
export interface AiProviderCatalog {
  provider: AiProvider;
  status: 'ready' | 'not_configured' | 'error';
  models: AiModel[];
  message?: string;
}
export interface AiCatalog { providers: AiProviderCatalog[] }

export function isAiProvider(value: unknown): value is AiProvider {
  return value === 'gemini' || value === 'openai';
}

export function normalizeAiPreferences(value: unknown): AiPreferences {
  const fallback = () => ({ provider: 'gemini' as const, models: { gemini: DEFAULT_AI_SELECTION.model } });
  if (!value || typeof value !== 'object') return fallback();
  const saved = value as Partial<AiPreferences>;
  if (!isAiProvider(saved.provider)) return fallback();
  const models: AiPreferences['models'] = {};
  for (const provider of AI_PROVIDERS) {
    const model = saved.models?.[provider];
    if (typeof model === 'string' && model.length > 0 && model.length <= 200) models[provider] = model;
  }
  return { provider: saved.provider, models };
}
