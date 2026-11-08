import { getRouterParam } from 'h3';
import type { AnalysisAttempt } from '#shared/types/analysis-attempt';
import { requireStravaUser } from '../../utils/strava-user';
import { firebaseAdmin } from '../../utils/firebase';
import { attemptId, attemptIO } from '../../utils/analysis-attempts';

export default defineEventHandler(async event => {
  const { uid } = await requireStravaUser(event);
  setHeader(event, 'Cache-Control', 'no-store');
  const id = attemptId(getRouterParam(event, 'id'));
  const db = firebaseAdmin().db;
  const snapshot = await attemptIO(db.doc(`users/${uid}/analysisAttempts/${id}`).get());
  if (!snapshot.exists) throw createError({ statusCode: 404, statusMessage: 'Analysis attempt not found' });
  const attempt = snapshot.data() as AnalysisAttempt;
  const [source, result] = await Promise.all([
    attempt.sourceAttemptId ? attemptIO(db.doc(`users/${uid}/analysisAttempts/${attempt.sourceAttemptId}`).get()) : null,
    attemptIO(db.doc(`users/${uid}/analyses/${attempt.resultId}`).get()),
  ]);
  const resultExists = result.exists && result.data()?.attemptId === id;
  return { attempt, source: source?.exists ? source.data() as AnalysisAttempt : null, resultExists, result: resultExists ? { ...result.data(), id: result.id } : null };
});
