import { matchesSport, activitySeconds, sportId } from '#shared/utils/sports';
import type { Firestore } from 'firebase-admin/firestore';
import type { DateRange, TrainingContext } from '#shared/types/training';
import { validDay, validateWorkout } from '#shared/utils/training';
import { createError } from 'h3';

export function parseTrainingRange(value: unknown): DateRange {
  const range = value as DateRange | null;
  if (!range || !validDay(range.start) || !validDay(range.end) || range.start > range.end) throw new Error('Invalid training date range.');
  return { start: range.start, end: range.end };
}
/** Read only the authenticated account. Notes never come from a client-supplied plan. */
async function readTrainingContext(db: Firestore, uid: string, range: DateRange): Promise<TrainingContext> {
  const snapshot = await db.collection('users').doc(uid).collection('plannedWorkouts').where('date', '>=', range.start).where('date', '<=', range.end).orderBy('date', 'asc').limit(101).get();
  if (snapshot.docs.length > 100) throw createError({ statusCode: 400, statusMessage: 'Narrow the analysis period to 100 planned workouts or fewer.' });
  const workouts = snapshot.docs.map(doc => validateWorkout({ ...doc.data(), id: doc.id }));
  const linked = workouts.filter(row => row.activityId !== null);
  const completedActivities: TrainingContext['completedActivities'] = [];
  if (linked.length) {
    const activities = await db.getAll(...linked.map(row => db.doc(`users/${uid}/activities/${row.activityId}`)));
    const metric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
    activities.forEach((doc, index) => {
      const data = doc.data();
      if (!data || !matchesSport(data, linked[index]!.sport ?? 'Run')) return;
      completedActivities.push({ sport: sportId(data), workoutId: linked[index]!.id, activityId: linked[index]!.activityId!, date: typeof data.start_date === 'string' ? data.start_date : '', distance: metric(data.distance), seconds: activitySeconds(data), averageHeartrate: typeof data.average_heartrate === 'number' && data.average_heartrate > 0 ? metric(data.average_heartrate) : null });
    });
  }
  return { range, workouts, completedActivities };
}
export async function loadTrainingContext(db: Firestore, uid: string, range: DateRange): Promise<TrainingContext> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      readTrainingContext(db, uid, range),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Training read timed out')), 5_000); }),
    ]);
  } catch (cause) {
    if ((cause as { statusCode?: number })?.statusCode === 400) throw cause;
    throw createError({ statusCode: 503, statusMessage: 'Could not read your training plan. Please retry the analysis.' });
  } finally { clearTimeout(timer); }
}
