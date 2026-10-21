import type { ChartPeriod } from './activity-charts';
import { filterActivitiesByPeriod } from './activity-charts';
import type { ActivityModel } from './types/types';

export const BLOCK_LABELS = {
  count: 'Activities', distance: 'Distance', time: 'Training time',
  distanceChart: 'Distance over time', timeChart: 'Training time chart', types: 'Activity types',
  table: 'Activity table', calendar: 'Activity calendar',
} as const;
export type BlockKind = keyof typeof BLOCK_LABELS;
export const CHART_BLOCK_KINDS: readonly BlockKind[] = ['count', 'distance', 'time', 'distanceChart', 'timeChart', 'types'];
export interface DashboardFilters { type: string; period: ChartPeriod }
export interface DashboardBlock {
  id: string; kind: BlockKind; title: string; width: 1 | 2; inheritFilters: boolean;
  filters: DashboardFilters; compact: boolean; columns: string[]; pageSize: string;
  summaryWidth?: 1 | 2 | 3;
}
export interface CustomDashboard { filters: DashboardFilters; blocks: DashboardBlock[] }
export const DASHBOARD_COLUMNS = ['date', 'type', 'distance', 'time', 'pace', 'avg_max_hr', 'elev_gain'];
export const SUMMARY_WIDTH_LABELS = { 1: '1/3', 2: '1/2', 3: 'Full' } as const;
export function isSummaryKind(kind: BlockKind): boolean { return ['count', 'distance', 'time'].includes(kind); }
export function summaryBlockWidth(block: DashboardBlock): 1 | 2 | 3 { return block.summaryWidth ?? (block.width === 2 ? 3 : 1); }
export function dashboardBlockSpan(block: DashboardBlock): 2 | 3 | 6 {
  if (!isSummaryKind(block.kind)) return block.width === 2 ? 6 : 3;
  const width = summaryBlockWidth(block);
  return width === 1 ? 2 : width === 2 ? 3 : 6;
}
export function cycleDashboardBlockWidth(block: DashboardBlock): DashboardBlock {
  return isSummaryKind(block.kind) ? { ...block, summaryWidth: (summaryBlockWidth(block) % 3 + 1) as 1 | 2 | 3 } : { ...block, width: block.width === 2 ? 1 : 2 };
}
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
export function normalizeDashboardFilters(value: unknown): DashboardFilters {
  const data = object(value);
  return { type: typeof data.type === 'string' && data.type.trim() ? data.type : 'all', period: [4, 12, 52, 'all'].includes(data.period as ChartPeriod) ? data.period as ChartPeriod : 12 };
}
export function normalizeCustomDashboard(value: unknown): CustomDashboard {
  const data = object(value), seen = new Set<string>();
  const blocks: DashboardBlock[] = [];
  for (const value of Array.isArray(data.blocks) ? data.blocks : []) {
    const block = object(value);
    if (typeof block.id !== 'string' || !/^[\w-]+$/.test(block.id) || seen.has(block.id) || typeof block.kind !== 'string' || !Object.hasOwn(BLOCK_LABELS, block.kind)) continue;
    seen.add(block.id);
    blocks.push({ id: block.id, kind: block.kind as BlockKind, title: typeof block.title === 'string' ? block.title.trim() : '', width: block.width === 2 ? 2 : 1,
      ...(isSummaryKind(block.kind as BlockKind) ? { summaryWidth: [1, 2, 3].includes(block.summaryWidth as number) ? block.summaryWidth as 1 | 2 | 3 : block.width === 2 ? 3 as const : 1 as const } : {}),
      inheritFilters: block.inheritFilters !== false, filters: normalizeDashboardFilters(block.filters), compact: block.compact === true,
      columns: Array.isArray(block.columns) ? [...new Set(block.columns.filter((id): id is string => typeof id === 'string' && DASHBOARD_COLUMNS.includes(id)))] : [...DASHBOARD_COLUMNS],
      pageSize: ['20', '50', '75', '100'].includes(String(block.pageSize)) ? String(block.pageSize) : '20' });
  }
  return { filters: normalizeDashboardFilters(data.filters), blocks };
}
export function createDashboardBlock(kind: BlockKind, filters: DashboardFilters): DashboardBlock {
  return { id: crypto.randomUUID(), kind, title: '', width: kind === 'calendar' || kind === 'table' ? 2 : 1, ...(isSummaryKind(kind) ? { summaryWidth: 1 as const } : {}), inheritFilters: true, filters: { ...filters }, compact: false, columns: [...DASHBOARD_COLUMNS], pageSize: '20' };
}
export function effectiveBlockFilters(block: DashboardBlock, filters: DashboardFilters): DashboardFilters {
  return block.inheritFilters ? filters : block.filters;
}
/** Same local Monday-to-today range used by chart aggregation. */
export function filterDashboardActivities(activities: ActivityModel[], filters: DashboardFilters, now = new Date()): ActivityModel[] {
  return filterActivitiesByPeriod(activities, filters.period, filters.type, now);
}
