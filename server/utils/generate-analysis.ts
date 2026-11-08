import { createError } from 'h3';
import type { GenerativeModel, GenerateContentRequest } from '@google/generative-ai';

export const ANALYSIS_TIMEOUT_MS = 60_000;

export async function boundedAnalysis<T>(operation: (signal: AbortSignal) => Promise<T>, timeout = ANALYSIS_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(createError({ statusCode: 504, statusMessage: 'AI service timed out. Please try again.', data: { code: 'ai_timeout' } }));
          controller.abort();
        }, timeout);
      }),
    ]);
  } finally { clearTimeout(timer); }
}

/** Bound the entire provider call, including reading its response. */
export async function generateAnalysisResponse(model: Pick<GenerativeModel, 'generateContent'>, request: GenerateContentRequest, timeout = ANALYSIS_TIMEOUT_MS): Promise<{ text: string; modelVersion?: string }> {
  return boundedAnalysis(async signal => {
    const result = await model.generateContent(request, { signal });
    const text = result.response.text().trim();
    if (!text) throw createError({ statusCode: 502, statusMessage: 'AI service returned an empty response. Please try again.', data: { code: 'ai_empty_response' } });
    const version = (result.response as { modelVersion?: unknown }).modelVersion;
    return { text, ...(typeof version === 'string' && version.trim() && version.length <= 150 ? { modelVersion: version.trim() } : {}) };
  }, timeout);
}

export async function generateAnalysisText(model: Pick<GenerativeModel, 'generateContent'>, request: GenerateContentRequest, timeout = ANALYSIS_TIMEOUT_MS): Promise<string> {
  return (await generateAnalysisResponse(model, request, timeout)).text;
}
