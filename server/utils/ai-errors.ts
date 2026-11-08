import { createError } from 'h3';
import type { AiProvider } from '#shared/types/ai';
import { AI_PROVIDER_LABELS } from '#shared/types/ai';

/** Do not expose upstream bodies, URLs (which may contain keys), or provider error messages. */
export function aiProviderError(provider: AiProvider, error: unknown) {
  const failure = error as { status?: number; statusCode?: number; response?: { status?: number; promptFeedback?: { blockReason?: string }; candidates?: { finishReason?: string }[] }; data?: { error?: { code?: string | number; status?: string; type?: string } } } | null;
  const status = failure?.response?.status ?? failure?.status ?? failure?.statusCode;
  const code = failure?.data?.error?.code;
  const type = failure?.data?.error?.type;
  const label = AI_PROVIDER_LABELS[provider];
  if (failure?.response?.promptFeedback?.blockReason || failure?.response?.candidates?.some(item => ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT'].includes(item.finishReason ?? ''))) {
    return createError({ statusCode: 502, statusMessage: `${label} declined this analysis. Review your instructions and try again.`, data: { code: 'ai_refusal', provider } });
  }
  if (code === 'insufficient_quota' || type === 'insufficient_quota' || status === 402) {
    return createError({ statusCode: 502, statusMessage: `${label} API billing or credits are unavailable. Check the provider's API billing.`, data: { code: 'ai_billing', provider } });
  }
  if (status === 401 || status === 403) {
    return createError({ statusCode: 502, statusMessage: `${label} API access was denied. Check the server API key and model permissions.`, data: { code: 'ai_access_denied', provider } });
  }
  if (status === 429) {
    return createError({ statusCode: 429, statusMessage: `${label} API quota or rate limit reached. Check the provider's limits before retrying.`, data: { code: 'ai_rate_limit', provider } });
  }
  if (status === 404 || code === 'model_not_found') {
    return createError({ statusCode: 502, statusMessage: `${label} model is unavailable. Refresh the model list and choose another model.`, data: { code: 'ai_model_unavailable', provider } });
  }
  return createError({ statusCode: 502, statusMessage: `${label} API request failed. Please try again.`, data: { code: 'ai_provider_error', provider } });
}
