import type { ActivityFilters } from '../activities/activity-filters';
import { filterActivitiesByPeriod } from '../activities/activity-charts';
import type { ActivityModel } from '#shared/types/domain';
import { ACTIVITY_COLUMNS, normalizeActivityColumns } from '../activities/activity-columns';

export const BLOCK_LABELS = {
  count: 'Activities', distance: 'Distance', time: 'Training time',
  distanceChart: 'Distance over time', timeChart: 'Training time chart', types: 'Activity types',
  table: 'Activity table', calendar: 'Activity calendar',
  runningComparison: 'Running period comparison', runningGoals: 'Running goals', runningTrends: 'Running pace and heart rate',
  comparison: 'Period comparison', goals: 'Training goals', trends: 'Sport trends', executionHistory: 'Training plan history',
} as const;
export type BlockKind = keyof typeof BLOCK_LABELS;
export const TRAINING_CHART_BLOCK_KINDS: readonly BlockKind[] = ['comparison', 'goals', 'trends', 'executionHistory'];
export const CHART_BLOCK_KINDS: readonly BlockKind[] = ['count', 'distance', 'time', 'distanceChart', 'timeChart', 'types', ...TRAINING_CHART_BLOCK_KINDS];
export type DashboardFilters = ActivityFilters;
export interface DashboardBlock {
  sport?: string;
  id: string; kind: BlockKind; title: string; width: 1 | 2;
  compact: boolean; columns: string[]; pageSize: string;
  columnsVersion?: 2;
  summaryWidth?: 1 | 2 | 3;
}
export interface CustomDashboard { blocks: DashboardBlock[] }
export const DASHBOARD_COLUMNS = ACTIVITY_COLUMNS;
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
export function normalizeCustomDashboard(value: unknown): CustomDashboard {
  const data = object(value), seen = new Set<string>();
  const blocks: DashboardBlock[] = [];
  for (const value of Array.isArray(data.blocks) ? data.blocks : []) {
    const block = object(value);
    if (typeof block.id !== 'string' || !/^[\w-]+$/.test(block.id) || seen.has(block.id) || typeof block.kind !== 'string' || !Object.hasOwn(BLOCK_LABELS, block.kind)) continue;
    seen.add(block.id);
    const legacy = ({ runningComparison: 'comparison', runningGoals: 'goals', runningTrends: 'trends' } as Record<string, BlockKind>)[block.kind];
    blocks.push({ ...(legacy ? { sport: 'Run' } : typeof block.sport === 'string' ? { sport: block.sport } : {}), id: block.id, kind: legacy ?? block.kind as BlockKind, title: typeof block.title === 'string' ? block.title.trim() : '', width: block.width === 2 ? 2 : 1,
      ...(isSummaryKind(block.kind as BlockKind) ? { summaryWidth: [1, 2, 3].includes(block.summaryWidth as number) ? block.summaryWidth as 1 | 2 | 3 : block.width === 2 ? 3 as const : 1 as const } : {}),
      compact: block.compact === true,
      ...normalizeActivityColumns(block),
      pageSize: ['20', '50', '75', '100'].includes(String(block.pageSize)) ? String(block.pageSize) : '20' });
  }
  return { blocks };
}
export function createDashboardBlock(kind: BlockKind): DashboardBlock {
  return { id: crypto.randomUUID(), kind, title: '', width: kind === 'calendar' || kind === 'table' || TRAINING_CHART_BLOCK_KINDS.includes(kind) ? 2 : 1, ...(isSummaryKind(kind) ? { summaryWidth: 1 as const } : {}), compact: false, ...normalizeActivityColumns({}), pageSize: '20' };
}
/** Same local Monday-to-today range used by chart aggregation. */
export function filterDashboardActivities(activities: ActivityModel[], filters: DashboardFilters, now = new Date()): ActivityModel[] {
  return filterActivitiesByPeriod(activities, filters.period, filters.type, now, false, filters.range);
}
