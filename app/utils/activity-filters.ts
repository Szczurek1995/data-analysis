import type { ChartPeriod } from './activity-charts';

export interface ActivityFilters { type: string; period: ChartPeriod }

export function normalizeActivityFilters(value: unknown): ActivityFilters {
  const data = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return {
    type: typeof data.type === 'string' && data.type.trim() ? data.type : 'all',
    period: [4, 12, 52, 'all'].includes(data.period as ChartPeriod) ? data.period as ChartPeriod : 12,
  };
}
