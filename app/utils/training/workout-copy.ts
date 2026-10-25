import type { PlannedWorkout, ProposedWorkout } from '#shared/types/training';
import { validateProposedWorkout, validDay } from '#shared/utils/training';
import { currentRange, localDay, shiftDay } from './metrics';

export function copyWeekStart(day: string): string {
  return currentRange('week', new Date(day + 'T12:00:00')).start;
}
export function defaultCopyDate(rows: PlannedWorkout[], today = localDay(new Date())): string {
  const first = rows.map(row => row.date).sort()[0] ?? today;
  let destination = shiftDay(first, 7);
  // Advance by complete weeks until the earliest copied workout is not in the past.
  while (destination < today) destination = shiftDay(destination, 7);
  return destination;
}
export function workoutCopyProposals(rows: PlannedWorkout[], destination: string, week: boolean): ProposedWorkout[] {
  if (!validDay(destination)) return [];
  const first = rows.map(row => row.date).sort()[0];
  if (!first) return [];
  const sourceStart = week ? copyWeekStart(first) : first;
  const target = week ? copyWeekStart(destination) : destination;
  // UTC date-only arithmetic measures calendar days, including DST transitions.
  const offset = Math.round((Date.parse(target) - Date.parse(sourceStart)) / 86400000);
  return rows.map(row => validateProposedWorkout({ sport: row.sport ?? 'Run', date: shiftDay(row.date, offset), kind: row.kind, description: row.description, distance: row.distance, seconds: row.seconds }));
}
