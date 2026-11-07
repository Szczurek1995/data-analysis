import type { ActivityModel } from '#shared/types/domain';
import type { DateRange, PlannedWorkout } from '#shared/types/training';
import { activitySeconds, sportDefinition, sportId } from '#shared/utils/sports';
import { activityPeriodBounds, type ChartPeriod } from '../activities/activity-charts';
import type { ActivityDateRange } from '../activities/activity-filters';
import { currentRange, executionInRange, localDay, shiftDay } from './metrics';

export const EXECUTION_STATUSES = ['Completed', 'Skipped', 'Needs review', 'Planned'] as const;
export type ExecutionEntry = ReturnType<typeof executionInRange>[number];
export interface ExecutionMetric {
  planned: number | null;
  actual: number | null;
  targets: number;
  missingTarget: number;
  missingActual: number;
  notCompleted: number;
}
const validMetric = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
export function executionActual(entry: ExecutionEntry, key: 'distance' | 'seconds'): number | null {
  if (!validMetric(entry.workout[key]) || !entry.activity) return null;
  const value = key === 'distance' ? entry.activity.distance : activitySeconds(entry.activity);
  return validMetric(value) ? value : null;
}
function metric(entries: ExecutionEntry[], key: 'distance' | 'seconds'): ExecutionMetric {
  const targets = entries.filter(row => validMetric(row.workout[key]));
  const completed = targets.filter(row => row.activity !== null);
  const actuals = completed.map(row => executionActual(row, key)).filter(validMetric);
  return {
    planned: targets.length ? targets.reduce((total, row) => total + row.workout[key]!, 0) : null,
    actual: actuals.length ? actuals.reduce((total, value) => total + value, 0) : null,
    targets: targets.length, missingTarget: entries.length - targets.length,
    missingActual: completed.length - actuals.length, notCompleted: targets.length - completed.length,
  };
}
export function summarizeExecution(entries: ExecutionEntry[]) {
  const statuses = Object.fromEntries(EXECUTION_STATUSES.map(status => [status, 0])) as Record<ExecutionEntry['status'], number>;
  for (const row of entries) statuses[row.status]++;
  return {
    count: entries.length, statuses,
    percent: entries.length ? statuses.Completed / entries.length * 100 : null,
    seconds: metric(entries, 'seconds'),
    sports: [...new Set(entries.map(row => sportId(row.workout.sport ?? 'Run')))].filter(sport => sportDefinition(sport).distance).map(sport => ({
      sport, ...metric(entries.filter(row => sportId(row.workout.sport ?? 'Run') === sport), 'distance'),
    })),
  };
}
export type ExecutionSummary = ReturnType<typeof summarizeExecution>;
export interface ExecutionWeek {
  key: string;
  range: DateRange;
  partial: boolean;
  entries: ExecutionEntry[];
  summary: ExecutionSummary;
}
/** Always weekly, including All history; bucket membership follows the planned date. */
export function buildExecutionHistory(workouts: PlannedWorkout[], activities: ActivityModel[], period: ChartPeriod, sport = 'all', now = new Date(), customRange?: ActivityDateRange) {
  const today = localDay(now);
  const bounds = activityPeriodBounds(period, now, customRange);
  const end = bounds.end < today ? bounds.end : today;
  const candidates = executionInRange(workouts, activities, { start: bounds.start || '0001-01-01', end }, sport, today)
    .sort((a, b) => a.workout.date.localeCompare(b.workout.date) || a.workout.id.localeCompare(b.workout.id));
  const start = bounds.start || candidates[0]?.workout.date || end;
  const range = { start, end };
  const byWeek = new Map<string, ExecutionEntry[]>();
  for (const row of candidates) {
    const key = currentRange('week', new Date(row.workout.date + 'T12:00:00')).start;
    const entries = byWeek.get(key) ?? [];
    entries.push(row); byWeek.set(key, entries);
  }
  const weeks: ExecutionWeek[] = [];
  if (period !== 'all' || candidates.length) {
    for (let key = currentRange('week', new Date(start + 'T12:00:00')).start; key <= end; key = shiftDay(key, 7)) {
      const last = shiftDay(key, 6);
      const entries = byWeek.get(key) ?? [];
      weeks.push({ key, range: { start: key < start ? start : key, end: last > end ? end : last }, partial: key < start || last > end, entries, summary: summarizeExecution(entries) });
    }
  }
  return { range, weeks, summary: summarizeExecution(candidates) };
}
