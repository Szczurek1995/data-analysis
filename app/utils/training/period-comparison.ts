import type { ActivityModel } from '#shared/types/domain';
import type { DateRange } from '#shared/types/training';
import { groupActivitiesByLocalDay } from '../activities/activity-dates';
import { activitiesInRange, activitySummary, shiftDay, validRange } from './metrics';

export type ComparisonMetric = 'seconds' | 'count' | 'distance';
export interface ComparisonDay {
  date: string;
  seconds: number | null;
  count: number;
  distance: number | null;
}

/** Calendar-day iteration avoids 23/25-hour days shifting the comparison axis. */
export function buildComparisonPeriod(activities: ActivityModel[], range: DateRange, sport: string) {
  const rows = activitiesInRange(activities, range, sport);
  const groups = groupActivitiesByLocalDay(rows);
  const days: ComparisonDay[] = [];
  if (validRange(range)) {
    for (let date = range.start; date <= range.end; date = shiftDay(date, 1)) {
      const { seconds, count, distance } = activitySummary(groups[date] ?? []);
      days.push({ date, seconds, count, distance });
    }
  }
  return { rows, days, summary: activitySummary(rows) };
}

export type ComparisonPeriod = ReturnType<typeof buildComparisonPeriod>;
