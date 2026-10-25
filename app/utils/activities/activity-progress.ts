import { sportDefinition } from '#shared/utils/sports';
import type { WeekBucket } from '#shared/types/domain';
import { localISOWeekKey } from './activity-dates';

export interface WeeklyProgress {
  percentage: number;
  label: string;
  direction: 'up' | 'down' | 'same';
}

/** Compare the same sport with the immediately preceding calendar week. */
export function weeklyActivityProgress(groups: Record<string, WeekBucket>, currentWeek: string, type: string): WeeklyProgress | null {
  if (type === 'all' || !sportDefinition(type).distance) return null;
  const current = groups[currentWeek];
  const activity = current?.find(item => Number.isFinite(Date.parse(item.start_date)));
  if (!activity) return null;
  const previousDate = new Date(activity.start_date);
  previousDate.setDate(previousDate.getDate() - 7);
  const previousWeek = localISOWeekKey(previousDate.toISOString());
  const previous = previousWeek ? groups[previousWeek]?.summary[type] : undefined;
  const distance = current?.summary[type];
  if (previous === undefined || previous <= 0 || distance === undefined || !Number.isFinite(previous) || !Number.isFinite(distance)) return null;
  const percentage = (distance - previous) / previous * 100;
  return { percentage, label: `${percentage > 0 ? '+' : ''}${percentage.toFixed(1)}%`, direction: percentage > 0 ? 'up' : percentage < 0 ? 'down' : 'same' };
}
