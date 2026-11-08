import { getRouterParam } from 'h3';
import type { AnalysisAttempt } from '#shared/types/analysis-attempt';
import { requireStravaUser } from '../../../utils/strava-user';
import { firebaseAdmin } from '../../../utils/firebase';
import { attemptId, attemptIO } from '../../../utils/analysis-attempts';

export default defineEventHandler(async event => {
  const { uid } = await requireStravaUser(event);
  const id = attemptId(getRouterParam(event, 'id'));
  const db = firebaseAdmin().db;
  return attemptIO(db.runTransaction(async transaction => {
    const reference = db.doc(`users/${uid}/analysisAttempts/${id}`);
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) throw createError({ statusCode: 404, statusMessage: 'Analysis attempt not found' });
    const attempt = snapshot.data() as AnalysisAttempt;
    const result = await transaction.get(db.doc(`users/${uid}/analyses/${attempt.resultId}`));
    const confirmed = result.exists && result.data()?.attemptId === id;
    if (confirmed && !attempt.saveConfirmedAt) transaction.update(reference, { saveConfirmedAt: new Date().toISOString() });
    return { confirmed };
  }));
});
