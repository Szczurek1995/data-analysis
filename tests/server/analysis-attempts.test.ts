import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase-admin/firestore';
import { attemptIO, createAnalysisAttempt, parseAttemptRequest, safeAttemptError } from '../../server/utils/analysis-attempts';
import type { AnalysisAttempt } from '#shared/types/analysis-attempt';

const options: AnalysisAttempt['options'] = { days: 3, daysAISuggestion: false, distance: '', customDistance: '', date: null, description: 'Easy', selectedDays: [], longRunDay: null, trainingGoal: 'endurance', activitySelection: { mode: 'latest', limit: 2 } };
const input = { options, requestedAi: { provider: 'gemini', model: 'gemini-2.5-flash' } } as const;
const retry = { candidateActivityIds: [1, 2], selectedActivityIds: [2], days: 3, daysAISuggestion: false, distance: '', customDistance: '' };
function database() {
  const docs = new Map<string, AnalysisAttempt>();
  const update = vi.fn((reference: { path: string }, value: object) => docs.set(reference.path, { ...docs.get(reference.path)!, ...structuredClone(value) }));
  const doc = vi.fn((path: string) => ({ path,
    get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }),
    create: vi.fn(async (entry: AnalysisAttempt) => { if (docs.has(path)) throw { code: 6 }; docs.set(path, structuredClone(entry)); }),
  }));
  const transaction = { get: async (ref: ReturnType<typeof doc>) => ref.get(), update };
  const db = { doc, runTransaction: vi.fn(async (fn: (tx: typeof transaction) => unknown) => fn(transaction)) };
  return { db: db as unknown as Firestore, docs, doc, update, runTransaction: db.runTransaction };
}

describe('analysis attempt metadata', () => {
  it('allows legacy requests and only stores bounded retry IDs and form fields', () => {
    expect(parseAttemptRequest(undefined, 1).id).toBeTruthy();
    expect(parseAttemptRequest({ id: 'attempt-1', retry: { ...retry, apiKey: 'never store', activities: [{}] } }, 1)).toEqual({ id: 'attempt-1', retry });
  });
  it.each([
    { id: '../other' }, { id: 'a', sourceAttemptId: 'a' }, { id: 'a', retry: { ...retry, selectedActivityIds: [99] } },
    { id: 'a', retry: { ...retry, candidateActivityIds: [1, 1] } }, { id: 'a', retry: { ...retry, days: 8 } },
    { id: 'a', retry: { ...retry, selectedActivityIds: [1, 2] } }, { id: 'a', retry: { ...retry, distance: 'x'.repeat(21) } },
  ])('rejects invalid metadata %j', value => { expect(() => parseAttemptRequest(value, 1)).toThrow(); });
  it.each(['ai_timeout', 'ai_refusal', 'ai_billing', 'ai_access_denied', 'ai_rate_limit', 'ai_model_unavailable', 'ai_invalid_plan_dates', 'ai_invalid_plan', 'ai_empty_response', 'ai_incomplete', 'ai_provider_error'])('retains safe category %s without exposing provider details', code => {
    const error = safeAttemptError({ data: { code }, message: 'secret-key https://provider/private' }, 'generation');
    expect(error.code).toBe(code); expect(JSON.stringify(error)).not.toContain('secret');
  });
  it('distinguishes the app limit, catalog failures and validation failures', () => {
    expect(safeAttemptError({ statusCode: 429 }, 'limits').code).toBe('app_rate_limit');
    expect(safeAttemptError(new Error('private'), 'availability').code).toBe('ai_availability');
    expect(safeAttemptError(new Error('private'), 'validation').code).toBe('ai_invalid_plan');
  });
});

describe('durable analysis lifecycle', () => {
  beforeEach(() => vi.useRealTimers());
  it('records cancellation separately from provider failures and ignores later completions', async () => {
    const { db, docs } = database();
    const lifecycle = await createAnalysisAttempt(db, 'owner', { id: 'cancelled', retry }, input);
    await lifecycle.stage('generation');
    await lifecycle.finish(undefined, { data: { code: 'analysis_cancelled' } });
    const path = 'users/owner/analysisAttempts/cancelled';
    expect(docs.get(path)).toMatchObject({ status: 'cancelled', error: { code: 'analysis_cancelled' }, finishedAt: expect.any(String) });
    const cancelled = structuredClone(docs.get(path));
    await lifecycle.finish(input.requestedAi);
    expect(docs.get(path)).toEqual(cancelled);
  });
  it('creates before generation, records durations, actual model, stages and an immutable terminal status', async () => {
    const { db, docs } = database();
    const lifecycle = await createAnalysisAttempt(db, 'owner', { id: 'one', retry }, input);
    const path = 'users/owner/analysisAttempts/one';
    expect(docs.get(path)).toMatchObject({ status: 'running', retryAvailable: true, options, selectedActivityIds: [2], rootAttemptId: 'one' });
    await lifecycle.stage('availability'); await lifecycle.stage('generation');
    const actual = { provider: 'gemini', model: 'actual-version' } as const;
    await lifecycle.stage('validation', actual); await lifecycle.finish(actual);
    const entry = structuredClone(docs.get(path));
    expect(entry).toMatchObject({ status: 'generated', actualAi: actual, error: null, durationMs: expect.any(Number), finishedAt: expect.any(String) });
    expect(entry?.stages.every(stage => stage.finishedAt && stage.durationMs !== null)).toBe(true);
    await lifecycle.stage('generation'); await lifecycle.finish(undefined, new Error('late'));
    expect(docs.get(path)).toEqual(entry);
  });
  it('links retry roots and protects same IDs and cross-account sources', async () => {
    const { db, docs } = database();
    await createAnalysisAttempt(db, 'owner', { id: 'first', retry }, input);
    await createAnalysisAttempt(db, 'owner', { id: 'second', sourceAttemptId: 'first', retry }, input);
    await createAnalysisAttempt(db, 'owner', { id: 'third', sourceAttemptId: 'second', retry }, input);
    expect(docs.get('users/owner/analysisAttempts/third')).toMatchObject({ rootAttemptId: 'first', sourceAttemptId: 'second' });
    await expect(createAnalysisAttempt(db, 'owner', { id: 'first' }, input)).rejects.toMatchObject({ statusCode: 409 });
    await expect(createAnalysisAttempt(db, 'other', { id: 'other', sourceAttemptId: 'first' }, input)).rejects.toMatchObject({ statusCode: 404 });
  });
  it('records failed response validation with the actual model still visible', async () => {
    const { db, docs } = database();
    const lifecycle = await createAnalysisAttempt(db, 'owner', { id: 'one' }, input);
    await lifecycle.stage('validation', input.requestedAi); await lifecycle.finish(undefined, { data: { code: 'ai_invalid_plan_dates' } });
    expect(docs.get('users/owner/analysisAttempts/one')).toMatchObject({ status: 'failed', actualAi: input.requestedAi, error: { code: 'ai_invalid_plan_dates', stage: 'validation' } });
  });
  it('blocks work when initial log storage fails', async () => {
    const db = { doc: () => ({ create: async () => { throw new Error('offline'); } }) } as unknown as Firestore;
    await expect(createAnalysisAttempt(db, 'owner', { id: 'one' }, input)).rejects.toMatchObject({ statusCode: 503 });
  });
  it('does not lose a generated result when subsequent log updates fail', async () => {
    const { db, runTransaction } = database();
    const lifecycle = await createAnalysisAttempt(db, 'owner', { id: 'one' }, input);
    runTransaction.mockRejectedValue(new Error('offline'));
    await expect(lifecycle.stage('generation')).resolves.toBeUndefined();
    await expect(lifecycle.finish(input.requestedAi)).resolves.toBeUndefined();
  });
  it('does not overwrite a final record with a delayed earlier stage', async () => {
    const { db, docs } = database();
    const lifecycle = await createAnalysisAttempt(db, 'owner', { id: 'one' }, input);
    const path = 'users/owner/analysisAttempts/one';
    docs.set(path, { ...docs.get(path)!, status: 'generated', finishedAt: new Date().toISOString() });
    const terminal = structuredClone(docs.get(path));
    await lifecycle.stage('generation');
    expect(docs.get(path)).toEqual(terminal);
  });
  it('bounds stalled metadata writes', async () => {
    vi.useFakeTimers();
    try {
      const work = expect(attemptIO(new Promise(() => {}))).rejects.toThrow('timed out');
      await vi.advanceTimersByTimeAsync(5000); await work;
    } finally { vi.useRealTimers(); }
  });
});
