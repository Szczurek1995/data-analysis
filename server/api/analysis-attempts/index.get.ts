import { getQuery, createError } from 'h3';
import type { Query } from 'firebase-admin/firestore';
import type { AnalysisAttempt } from '#shared/types/analysis-attempt';
import { ANALYSIS_ATTEMPT_PAGE_SIZE } from '#shared/types/analysis-attempt';
import { requireStravaUser } from '../../utils/strava-user';
import { firebaseAdmin } from '../../utils/firebase';
import { attemptId, attemptIO } from '../../utils/analysis-attempts';

export default defineEventHandler(async event => {
  const { uid } = await requireStravaUser(event);
  setHeader(event, 'Cache-Control', 'no-store');
  const filters = getQuery(event);
  if (filters.rootAttemptId && ['status', 'provider', 'model', 'from', 'to'].some(key => filters[key])) throw createError({ statusCode: 400, statusMessage: 'Related attempts cannot be combined with history filters' });
  const collection = firebaseAdmin().db.collection(`users/${uid}/analysisAttempts`);
  let query: Query = collection;
  if (filters.status) {
    if (!['running', 'generated', 'failed', 'cancelled'].includes(String(filters.status))) throw createError({ statusCode: 400, statusMessage: 'Invalid attempt status' });
    query = query.where('status', '==', filters.status);
  }
  if (filters.provider) {
    if (!['gemini', 'openai'].includes(String(filters.provider))) throw createError({ statusCode: 400, statusMessage: 'Invalid provider' });
    query = query.where('requestedAi.provider', '==', filters.provider);
  }
  if (filters.model) {
    if (typeof filters.model !== 'string' || filters.model.length > 150) throw createError({ statusCode: 400, statusMessage: 'Invalid model ID' });
    query = query.where('requestedAi.model', '==', filters.model);
  }
  if (filters.rootAttemptId) query = query.where('rootAttemptId', '==', attemptId(filters.rootAttemptId));
  for (const key of ['from', 'to'] as const) {
    const value = filters[key];
    if (!value) continue;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(Date.parse(value))) throw createError({ statusCode: 400, statusMessage: 'Invalid log date range' });
    query = query.where('createdAt', key === 'from' ? '>=' : '<=', new Date(value).toISOString());
  }
  if (filters.from && filters.to && String(filters.from) > String(filters.to)) throw createError({ statusCode: 400, statusMessage: 'Invalid log date range' });
  query = query.orderBy('createdAt', 'desc').orderBy('__name__', 'desc');
  if (filters.cursor) {
    const cursor = await attemptIO(collection.doc(attemptId(filters.cursor)).get());
    if (!cursor.exists) throw createError({ statusCode: 400, statusMessage: 'Invalid log cursor' });
    query = query.startAfter(cursor);
  }
  const result = await attemptIO(query.limit(ANALYSIS_ATTEMPT_PAGE_SIZE + 1).get()).catch((cause: unknown) => {
    const failure = cause as { code?: number; message?: string };
    if (failure.code === 9 && /requires an index/i.test(failure.message ?? '')) throw createError({
      statusCode: 503, statusMessage: 'Analysis log filters are being prepared. Please retry shortly.',
      data: { code: 'analysis_log_indexes_not_ready' },
    });
    throw cause;
  });
  const entries = result.docs.slice(0, ANALYSIS_ATTEMPT_PAGE_SIZE).map(doc => ({ ...doc.data(), id: doc.id }) as AnalysisAttempt);
  return { entries, nextCursor: result.size > ANALYSIS_ATTEMPT_PAGE_SIZE ? entries.at(-1)!.id : null };
});
