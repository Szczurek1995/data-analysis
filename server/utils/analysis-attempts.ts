import { randomUUID } from 'node:crypto';
import { createError } from 'h3';
import type { Firestore } from 'firebase-admin/firestore';
import type { AnalysisAttempt, AnalysisAttemptRequest, AnalysisRetryMetadata, AttemptStage } from '#shared/types/analysis-attempt';

export function attemptId(value: unknown): string {
  if (typeof value !== 'string' || !/^[\w-]{1,100}$/.test(value)) throw createError({ statusCode: 400, statusMessage: 'Invalid analysis attempt ID' });
  return value;
}
export function parseAttemptRequest(value: unknown, activityCount: number): AnalysisAttemptRequest {
  if (value === undefined) return { id: randomUUID() };
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw createError({ statusCode: 400, statusMessage: 'Invalid analysis attempt' });
  const input = value as Record<string, unknown>;
  const id = attemptId(input.id);
  const sourceAttemptId = input.sourceAttemptId === undefined ? undefined : attemptId(input.sourceAttemptId);
  if (sourceAttemptId === id) throw createError({ statusCode: 400, statusMessage: 'An attempt cannot retry itself' });
  if (input.retry === undefined) return { id, ...(sourceAttemptId ? { sourceAttemptId } : {}) };
  const retry = input.retry as AnalysisRetryMetadata;
  const ids = (v: unknown): v is number[] => Array.isArray(v) && v.length <= 100 && v.every(id => Number.isSafeInteger(id) && id > 0) && new Set(v).size === v.length;
  if (!retry || !ids(retry.candidateActivityIds) || !ids(retry.selectedActivityIds) || retry.selectedActivityIds.length !== activityCount || !retry.selectedActivityIds.every(id => retry.candidateActivityIds.includes(id)) || !Number.isInteger(retry.days) || retry.days < 1 || retry.days > 7 || typeof retry.daysAISuggestion !== 'boolean' || typeof retry.distance !== 'string' || retry.distance.length > 20 || typeof retry.customDistance !== 'string' || retry.customDistance.length > 20) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid analysis retry options' });
  }
  return { id, ...(sourceAttemptId ? { sourceAttemptId } : {}), retry: { candidateActivityIds: retry.candidateActivityIds, selectedActivityIds: retry.selectedActivityIds, days: retry.days, daysAISuggestion: retry.daysAISuggestion, distance: retry.distance, customDistance: retry.customDistance } };
}

/** Bound metadata IO; failure must never initiate a second model call. */
export async function attemptIO<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Attempt storage timed out')), 5000); })]); }
  finally { clearTimeout(timer); }
}

const messages: Record<string, string> = {
  analysis_cancelled: 'The analysis was cancelled.',
  ai_timeout: 'The model timed out.', ai_refusal: 'The model declined this analysis.',
  ai_billing: 'Provider billing or credits are unavailable.', ai_access_denied: 'Provider access was denied.',
  ai_rate_limit: 'The provider rate limit was reached.', ai_model_unavailable: 'The selected model is unavailable.',
  ai_invalid_plan_dates: 'The plan contains dates outside the allowed planning period.',
  ai_invalid_plan: 'The model returned an invalid training plan.', ai_empty_response: 'The model returned an empty response.',
  ai_invalid_schedule: 'The plan does not match the available days or requested number of training days.',
  ai_incomplete: 'The model returned an incomplete response.', ai_provider_error: 'The provider request failed.',
  app_rate_limit: 'The application analysis limit was reached.', ai_availability: 'The selected provider or model could not be used.',
  analysis_context_error: 'Analysis context could not be prepared.', analysis_error: 'The analysis could not be completed.',
};
export function safeAttemptError(cause: unknown, stage: AttemptStage): NonNullable<AnalysisAttempt['error']> {
  const error = cause as { statusCode?: number; data?: { code?: string } } | null;
  const candidate = error?.data?.code;
  const code = candidate && Object.hasOwn(messages, candidate) ? candidate : stage === 'limits' && error?.statusCode === 429 ? 'app_rate_limit' : stage === 'availability' ? 'ai_availability' : stage === 'validation' ? 'ai_invalid_plan' : stage === 'context' ? 'analysis_context_error' : 'analysis_error';
  return { code, message: messages[code]!, stage };
}

export async function createAnalysisAttempt(db: Firestore, uid: string, metadata: AnalysisAttemptRequest, input: Pick<AnalysisAttempt, 'options' | 'requestedAi'>) {
  const reference = db.doc(`users/${uid}/analysisAttempts/${metadata.id}`);
  let rootAttemptId = metadata.id;
  if (metadata.sourceAttemptId) {
    const source = await attemptIO(db.doc(`users/${uid}/analysisAttempts/${metadata.sourceAttemptId}`).get());
    if (!source.exists) throw createError({ statusCode: 404, statusMessage: 'Source attempt not found' });
    rootAttemptId = (source.data() as AnalysisAttempt).rootAttemptId;
  }
  const createdAt = new Date().toISOString();
  const entry: AnalysisAttempt = {
    version: 1, id: metadata.id, rootAttemptId, sourceAttemptId: metadata.sourceAttemptId ?? null,
    createdAt, finishedAt: null, durationMs: null, status: 'running', requestedAi: input.requestedAi, actualAi: null,
    options: input.options, candidateActivityIds: metadata.retry?.candidateActivityIds ?? [], selectedActivityIds: metadata.retry?.selectedActivityIds ?? [],
    retryAvailable: !!metadata.retry, stages: [], error: null, resultId: metadata.id, saveConfirmedAt: null,
  };
  try { await attemptIO(reference.create(JSON.parse(JSON.stringify(entry)))); }
  catch (cause) {
    if ((cause as { code?: number }).code === 6) throw createError({ statusCode: 409, statusMessage: 'This attempt already exists. Check its log before retrying.', data: { attemptId: metadata.id } });
    throw createError({ statusCode: 503, statusMessage: 'Could not create the analysis log. No model request was made.' });
  }
  let stage: AttemptStage = 'availability';
  let terminal = false;
  const started = performance.now();
  const stageStarts: number[] = [];
  function finishStage() {
    const last = entry.stages.at(-1);
    if (last && !last.finishedAt) { last.finishedAt = new Date().toISOString(); last.durationMs = Math.round(performance.now() - stageStarts.at(-1)!); }
  }
  async function persist() {
    const update = JSON.parse(JSON.stringify({ stages: entry.stages, status: entry.status, finishedAt: entry.finishedAt, durationMs: entry.durationMs, actualAi: entry.actualAi, error: entry.error }));
    try { await attemptIO(db.runTransaction(async transaction => {
      const current = (await transaction.get(reference)).data() as AnalysisAttempt | undefined;
      // A timed-out metadata write may finish late. Never roll a final or newer stage backwards.
      if (current?.status !== 'running' || current.stages.length > update.stages.length) return;
      transaction.update(reference, update);
    })); }
    catch { /* A valid result or the original error must survive unavailable log storage. */ }
  }
  return {
    id: entry.id,
    async stage(name: AttemptStage, actualAi?: AnalysisAttempt['actualAi']) {
      if (terminal) return;
      if (actualAi) entry.actualAi = actualAi;
      finishStage(); stage = name; stageStarts.push(performance.now());
      entry.stages.push({ name, startedAt: new Date().toISOString(), finishedAt: null, durationMs: null });
      await persist();
    },
    async finish(actualAi?: AnalysisAttempt['actualAi'], cause?: unknown) {
      if (terminal) return;
      terminal = true; finishStage();
      entry.status = actualAi ? 'generated' : 'failed'; entry.actualAi = actualAi ?? entry.actualAi;
      entry.error = actualAi ? null : safeAttemptError(cause, stage);
      if (entry.error?.code === 'analysis_cancelled') entry.status = 'cancelled';
      entry.finishedAt = new Date().toISOString(); entry.durationMs = Math.round(performance.now() - started);
      await persist();
    },
  };
}
