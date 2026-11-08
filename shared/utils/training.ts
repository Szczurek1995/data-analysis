import { sportDefinition, sportId, validSport } from './sports';
import type { PlannedWorkout, ProposedWorkout, RecurringGoal } from '../types/training';

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid training data.');
  return value as Record<string, unknown>;
};
export function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validId(value: unknown): value is string { return typeof value === 'string' && /^[\w-]{1,100}$/.test(value); }
/** Stable positions in the original proposal array; never renumber after a rejection. */
export function proposalIds(value: unknown): number[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is number => Number.isSafeInteger(id) && id >= 0 && id < 100))] : [];
}
function text(value: unknown, maximum: number, required = false): string {
  if (typeof value !== 'string' || value.length > maximum || (required && !value.trim())) throw new Error('Invalid training text.');
  return value.trim();
}
function optionalPositive(value: unknown, maximum: number): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > maximum) throw new Error('Invalid training target.');
  return value;
}
export function validateProposedWorkout(value: unknown): ProposedWorkout {
  const row = record(value);
  if (!validDay(row.date)) throw new Error('Choose a valid training date.');
  if (row.sport !== undefined && !validSport(row.sport)) throw new Error('Choose a valid sport.');
  return { sport: sportId(row.sport as string ?? 'Run'), date: row.date, kind: text(row.kind, 100, true), description: text(row.description, 2000), distance: optionalPositive(row.distance, 1_000_000), seconds: optionalPositive(row.seconds, 604_800) };
}
export function validateWorkout(value: unknown): PlannedWorkout {
  const row = record(value);
  if (!validId(row.id) || (row.planId !== null && !validId(row.planId))) throw new Error('Invalid workout ID.');
  if (row.activityId !== null && (!Number.isSafeInteger(row.activityId) || (row.activityId as number) <= 0)) throw new Error('Invalid activity ID.');
  if (typeof row.skipped !== 'boolean' || (row.skipped && row.activityId !== null)) throw new Error('A linked workout cannot be skipped.');
  if (row.effort !== null && (!Number.isInteger(row.effort) || (row.effort as number) < 1 || (row.effort as number) > 10)) throw new Error('Effort must be a whole number from 1 to 10.');
  return { ...validateProposedWorkout(row), id: row.id, planId: row.planId as string | null, activityId: row.activityId as number | null, skipped: row.skipped, notes: text(row.notes, 2000), effort: row.effort as number | null };
}
export function validateGoal(value: unknown): RecurringGoal {
  const row = record(value);
  if (!validId(row.id) || !['week', 'month'].includes(String(row.period)) || !['distance', 'seconds', 'count'].includes(String(row.metric))) throw new Error('Invalid training goal.');
  const target = optionalPositive(row.target, 100_000_000);
  if (target === null || (row.metric === 'count' && !Number.isInteger(target))) throw new Error('Enter a positive goal (whole number for sessions).');
  const sport = row.sport === undefined ? 'Run' : row.sport;
  if (sport !== 'all' && !validSport(sport)) throw new Error('Invalid goal sport.');
  if (row.metric === 'distance' && (sport === 'all' || !sportDefinition(sport).distance)) throw new Error('Distance goals require a distance sport.');
  return { sport: sportId(sport), id: row.id, period: row.period as RecurringGoal['period'], metric: row.metric as RecurringGoal['metric'], target };
}
export function parsePlanResponse(raw: string, allowedSports?: string[]): { analysis: string; proposedWorkouts: ProposedWorkout[] } {
  const parsed = record(JSON.parse(raw));
  if (typeof parsed.analysis !== 'string' || !parsed.analysis.trim() || parsed.analysis.length > 150_000 || !Array.isArray(parsed.workouts) || parsed.workouts.length > 100) throw new Error('Invalid AI plan response.');
  if (allowedSports && parsed.workouts.some(value => { const row = record(value); return !validSport(row.sport) || !allowedSports.includes(sportId(row.sport)); })) throw new Error('Invalid proposed sport.');
  return { analysis: parsed.analysis.trim(), proposedWorkouts: parsed.workouts.map(validateProposedWorkout) };
}
