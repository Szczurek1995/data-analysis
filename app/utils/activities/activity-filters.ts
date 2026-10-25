import { sportId } from '#shared/utils/sports';
import type { ChartPeriod } from './activity-charts';
import { validDay } from '#shared/utils/training';
import { toLocalDate } from './activity-dates';

export interface ActivityDateRange { start: string; end: string }
export interface ActivityFilters { type: string; period: ChartPeriod; range?: ActivityDateRange }

export function validActivityRange(value: unknown, now = new Date()): value is ActivityDateRange {
  if (!value || typeof value !== 'object') return false;
  const range = value as ActivityDateRange;
  return validDay(range.start) && validDay(range.end) && range.start <= range.end && range.end <= toLocalDate(now.toISOString());
}
export function activityPeriodLabel(filters: ActivityFilters): string {
  return filters.period === 'custom' && filters.range ? `${filters.range.start} – ${filters.range.end}` : filters.period === 'all' ? 'All history' : `${filters.period} weeks`;
}
/** Period and dates form one setting, including when only custom dates change. */
export function activityFilterPatch(current: ActivityFilters, next: ActivityFilters): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (current.type !== next.type) patch['activityFilters.type'] = next.type;
  if (current.period !== next.period || JSON.stringify(current.range) !== JSON.stringify(next.range)) {
    patch['activityFilters.period'] = next.period;
    patch['activityFilters.range'] = next.range ?? null;
  }
  return patch;
}

export function normalizeActivityFilters(value: unknown): ActivityFilters {
  const data = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return {
    type: typeof data.type === 'string' && data.type.trim() ? sportId(data.type) : 'all',
    period: data.period === 'custom' && validActivityRange(data.range) ? 'custom' : [4, 12, 52, 'all'].includes(data.period as ChartPeriod) ? data.period as ChartPeriod : 12,
    ...(data.period === 'custom' && validActivityRange(data.range) ? { range: { start: data.range.start, end: data.range.end } } : {}),
  };
}
