import { activitySeconds, matchesSport, sportId } from '#shared/utils/sports';
import type { ActivityModel } from '#shared/types/domain';
import type { DateRange, PlannedWorkout, RecurringGoal } from '#shared/types/training';
import { validDay } from '#shared/utils/training';
import { toLocalDate } from '../activities/activity-dates';

export const isRun = (row: Pick<ActivityModel, 'type' | 'sport_type'>) => matchesSport(row, 'Run');
export function localDay(date: Date): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function shiftDay(day: string, amount: number): string { const date = new Date(day + 'T12:00:00'); date.setDate(date.getDate() + amount); return localDay(date); }
export function currentRange(period: 'week' | 'month', now = new Date()): DateRange {
  const day = localDay(now), date = new Date(day + 'T12:00:00');
  if (period === 'week') {
    const start = shiftDay(day, -((date.getDay() + 6) % 7));
    return { start, end: shiftDay(start, 6) };
  }
  return { start: localDay(new Date(date.getFullYear(), date.getMonth(), 1, 12)), end: localDay(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12)) };
}
export function comparisonPreset(preset: 'weeks' | 'months', now = new Date()): { current: DateRange; previous: DateRange } {
  if (preset === 'weeks') {
    const end = shiftDay(currentRange('week', now).start, -1);
    return { current: { start: shiftDay(end, -27), end }, previous: { start: shiftDay(end, -55), end: shiftDay(end, -28) } };
  }
  const current = currentRange('month', new Date(now.getFullYear(), now.getMonth() - 1, 15, 12));
  const previous = currentRange('month', new Date(now.getFullYear(), now.getMonth() - 2, 15, 12));
  return { current, previous };
}
export function validRange(range: DateRange): boolean { return validDay(range.start) && validDay(range.end) && range.start <= range.end; }
export function activitiesInRange(rows: ActivityModel[], range: DateRange, sport = 'Run'): ActivityModel[] {
  if (!validRange(range)) return [];
  return rows.filter(row => { const day = toLocalDate(row.start_date); return matchesSport(row, sport) && day >= range.start && day <= range.end; });
}
const nonNegative = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function sum(rows: ActivityModel[], get: (row: ActivityModel) => unknown): number | null {
  const values = rows.map(get).filter(nonNegative);
  return values.length ? values.reduce((total, value) => total + value, 0) : rows.length ? null : 0;
}
export function activitySummary(rows: ActivityModel[]) {
  const distance = sum(rows, row => row.distance), seconds = sum(rows, row => activitySeconds(row));
  const paceRows = rows.filter(row => nonNegative(row.distance) && row.distance > 0 && (activitySeconds(row) ?? 0) > 0);
  const paceDistance = sum(paceRows, row => row.distance) ?? 0, paceSeconds = sum(paceRows, row => activitySeconds(row)) ?? 0;
  const hrRows = rows.filter(row => nonNegative(row.average_heartrate) && row.average_heartrate > 0 && (activitySeconds(row) ?? 0) > 0);
  const hrWeight = hrRows.reduce((total, row) => total + (activitySeconds(row) ?? 0), 0);
  return { count: rows.length, distance, seconds, elevation: sum(rows, row => row.total_elevation_gain), averageDistance: rows.length && distance !== null ? distance / rows.filter(row => nonNegative(row.distance)).length : null,
    pace: paceDistance > 0 ? paceSeconds / (paceDistance / 1000) : null,
    heartrate: hrWeight ? hrRows.reduce((total, row) => total + row.average_heartrate * (activitySeconds(row) ?? 0), 0) / hrWeight : null };
}
export function difference(current: number | null, previous: number | null) {
  return { absolute: current === null || previous === null ? null : current - previous, percent: current === null || previous === null || previous === 0 ? null : (current - previous) / previous * 100 };
}
export function goalProgress(goal: RecurringGoal, activities: ActivityModel[], now = new Date()) {
  const range = currentRange(goal.period, now);
  const summary = activitySummary(activitiesInRange(activities, { ...range, end: localDay(now) }, goal.sport ?? 'Run'));
  const value = summary[goal.metric];
  return { range, value, percent: value === null ? null : value / goal.target * 100 };
}
export type WorkoutStatus = 'Completed' | 'Skipped' | 'Needs review' | 'Planned';
export function workoutStatus(workout: PlannedWorkout, activities: ActivityModel[], today = localDay(new Date())): WorkoutStatus {
  if (workout.activityId !== null && activities.some(row => row.id === workout.activityId && matchesSport(row, workout.sport ?? 'Run'))) return 'Completed';
  if (workout.skipped) return 'Skipped';
  return workout.date < today ? 'Needs review' : 'Planned';
}
/** Resolve links from the full activity history, independently of the planned date range. */
export function executionInRange(workouts: PlannedWorkout[], activities: ActivityModel[], range: DateRange, sport = 'all', today = localDay(new Date())) {
  const byId = new Map(activities.map(row => [row.id, row]));
  return (validRange(range) ? workouts : []).filter(row => row.date >= range.start && row.date <= range.end && matchesSport({ sport_type: row.sport ?? 'Run' }, sport)).map(workout => {
    const linked = workout.activityId === null ? undefined : byId.get(workout.activityId);
    const activity = linked && matchesSport(linked, workout.sport ?? 'Run') ? linked : null;
    return { workout, activity, status: workoutStatus(workout, activity ? [activity] : [], today) };
  });
}
export function matchingActivities(workout: PlannedWorkout, workouts: PlannedWorkout[], activities: ActivityModel[]) {
  const used = new Set(workouts.filter(row => row.id !== workout.id).map(row => row.activityId));
  return activities.filter(row => matchesSport(row, workout.sport ?? 'Run') && !used.has(row.id) && toLocalDate(row.start_date) === workout.date);
}
export function weeklyExecution(workouts: PlannedWorkout[], activities: ActivityModel[], now = new Date()) {
  const range = currentRange('week', now);
  const entries = executionInRange(workouts, activities, range, 'all', localDay(now));
  const rows = entries.map(row => row.workout);
  const comparable = entries.filter((row): row is typeof row & { activity: ActivityModel } => row.activity !== null);
  function metric(key: 'distance' | 'seconds') {
    const pairs = comparable.filter(({ workout, activity }) => workout[key] !== null && nonNegative(key === 'seconds' ? activitySeconds(activity) : activity.distance));
    return { planned: pairs.reduce((total, { workout }) => total + workout[key]!, 0), actual: pairs.reduce((total, { activity }) => total + (key === 'seconds' ? (activitySeconds(activity) ?? 0) : activity.distance), 0), count: pairs.length };
  }
  const sports = [...new Set(rows.map(row => row.sport ?? 'Run'))].map(sport => {
    const pairs = comparable.filter(pair => sportId(pair.workout.sport ?? 'Run') === sport && pair.workout.distance !== null && nonNegative(pair.activity.distance));
    return { sport, planned: pairs.reduce((sum, pair) => sum + pair.workout.distance!, 0), actual: pairs.reduce((sum, pair) => sum + pair.activity.distance, 0), count: pairs.length };
  });
  return { sports, range, count: rows.length, completed: comparable.length, skipped: rows.filter(row => row.skipped).length, review: entries.filter(row => row.status === 'Needs review').length, distance: metric('distance'), seconds: metric('seconds') };
}
