import { GoogleGenerativeAI } from '@google/generative-ai';
import { $fetch } from 'ofetch';
import { createError } from 'h3';
import type { AiSelection } from '#shared/types/ai';
import { boundedAnalysis, generateAnalysisResponse } from './generate-analysis';
import { aiKey, type AiKeys } from './ai-models';
import { aiProviderError } from './ai-errors';
import type { AnalysisPrompt } from './analysis-prompt';

const workoutSchema = {
  type: 'object', additionalProperties: false,
  required: ['date', 'sport', 'kind', 'description', 'distance', 'seconds'],
  properties: {
    date: { type: 'string' }, sport: { type: 'string' }, kind: { type: 'string' }, description: { type: 'string' },
    distance: { type: ['number', 'null'] }, seconds: { type: ['number', 'null'] },
  },
};
const planSchema = {
  type: 'object', additionalProperties: false, required: ['analysis', 'workouts'],
  properties: { analysis: { type: 'string' }, workouts: { type: 'array', items: workoutSchema, maxItems: 14 } },
};

export async function generateProviderAnalysis(selection: AiSelection, keys: AiKeys, prompt: AnalysisPrompt, signal?: AbortSignal): Promise<{ text: string; ai: AiSelection }> {
  try {
    if (selection.provider === 'gemini') {
      const model = new GoogleGenerativeAI(aiKey(keys, 'gemini')).getGenerativeModel({
        model: selection.model, systemInstruction: prompt.systemInstruction,
        ...(prompt.structuredPlan ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
      });
      const response = await generateAnalysisResponse(model, { contents: prompt.messages.map(text => ({ role: 'user', parts: [{ text }] })) }, undefined, signal);
      return { text: response.text, ai: { ...selection, model: response.modelVersion ?? selection.model } };
    }
    return await boundedAnalysis(async signal => {
      const result = await $fetch<{
        status: string;
        model?: string;
        output?: { type: string; content?: { type: string; text?: string }[] }[];
      }>('https://api.openai.com/v1/responses', {
        method: 'POST', retry: 0, signal,
        headers: { Authorization: `Bearer ${aiKey(keys, 'openai')}` },
        body: {
          model: selection.model, store: false, instructions: prompt.systemInstruction,
          input: prompt.messages.map(content => ({ role: 'user', content })),
          ...(prompt.structuredPlan ? { text: { format: { type: 'json_schema', name: 'training_plan', strict: true, schema: planSchema } } } : {}),
        },
      });
      if (result.status !== 'completed') throw createError({ statusCode: 502, statusMessage: 'OpenAI did not complete the analysis. Please try again.', data: { code: 'ai_incomplete' } });
      const content = (result.output ?? []).filter(item => item.type === 'message').flatMap(item => item.content ?? []);
      if (content.some(item => item.type === 'refusal')) throw createError({ statusCode: 502, statusMessage: 'OpenAI declined this analysis. Review your instructions and try again.', data: { code: 'ai_refusal' } });
      const text = content.filter(item => item.type === 'output_text').map(item => item.text ?? '').join('\n').trim();
      if (!text) throw createError({ statusCode: 502, statusMessage: 'AI service returned an empty response. Please try again.', data: { code: 'ai_empty_response' } });
      return { text, ai: { provider: 'openai', model: result.model ?? selection.model } };
    }, undefined, signal);
  } catch (error) {
    const failure = error as { statusCode?: number; data?: { code?: string }; response?: unknown };
    if (!failure.response && (failure.statusCode === 504 || failure.data?.code === 'analysis_cancelled' || failure.data?.code?.startsWith('ai_'))) throw error;
    // The Google SDK uses local H3 errors only for empty/invalid responses.
    if (!failure.response && failure.statusCode === 502) throw error;
    throw aiProviderError(selection.provider, error);
  }
}
