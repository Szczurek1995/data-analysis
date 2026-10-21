import type { ActivityView } from '../../shared/utils/activity-views';
import type { ChartPeriod } from './activity-charts';
import { CHART_BLOCK_KINDS, normalizeCustomDashboard, type CustomDashboard, type DashboardBlock } from './custom-dashboard';
import { ColumnsHrLabels, type ColumnsHr, type TableColumnsHr } from './types/types';

export const TAB_IDS = ['table', 'calendar', 'charts', 'custom'] as const;
export const SUMMARY_IDS = ['activities', 'distance', 'time'] as const;
export const CHART_IDS = ['distance', 'time', 'types'] as const;
export const EDITABLE_COLUMNS = ['date', 'type', 'distance', 'time', 'pace', 'avg_max_hr', 'elev_gain'] as const;
export interface TileGroup { order: string[]; hidden: string[] }
export interface ChartLayout { blocks?: DashboardBlock[]; summaries: TileGroup & { compact: boolean }; charts: TileGroup & { fullWidth: string[] } }
export interface TablePreferences { type: string; columns: string[]; pageSize: string }
export interface ChartPreferences { type: string; period: ChartPeriod }
export type SavedActivityView = { name: string } & (
  { view: 'table'; table: TablePreferences } |
  { view: 'charts'; charts: ChartPreferences; layout: ChartLayout; includeLayout?: boolean }
);
export interface InterfacePreferences {
  version: 1;
  tabs: { defaultView: ActivityView; order: ActivityView[] };
  table: TablePreferences;
  charts: ChartPreferences;
  layout: ChartLayout;
  custom: CustomDashboard;
  presets: Record<string, SavedActivityView>;
  presetOrder: string[];
}
export type PreferencePatch = Record<string, unknown>;
export type PreferenceResetScope = 'table' | 'charts' | 'layout';
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const ids = (value: unknown, allowed: readonly string[]) => Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && allowed.includes(id)))] : [];
const order = (value: unknown, allowed: readonly string[]) => [...ids(value, allowed), ...allowed.filter(id => !ids(value, allowed).includes(id))];
const activityType = (value: unknown) => typeof value === 'string' && value.trim() ? value : 'all';
export function defaultChartLayout(): ChartLayout {
  return { summaries: { order: [...SUMMARY_IDS], hidden: [], compact: false }, charts: { order: [...CHART_IDS], hidden: [], fullWidth: [] } };
}
function tablePreferences(value: unknown): TablePreferences {
  const data = record(value);
  return { type: activityType(data.type), columns: Array.isArray(data.columns) ? ids(data.columns, EDITABLE_COLUMNS) : [...EDITABLE_COLUMNS], pageSize: ['20', '50', '75', '100'].includes(String(data.pageSize)) ? String(data.pageSize) : '20' };
}
function chartPreferences(value: unknown): ChartPreferences {
  const data = record(value);
  return { type: activityType(data.type), period: [4, 12, 52, 'all'].includes(data.period as ChartPeriod) ? data.period as ChartPeriod : 12 };
}
function chartLayout(value: unknown): ChartLayout {
  const data = record(value);
  const group = (value: unknown, allowed: readonly string[]): TileGroup => ({ order: order(record(value).order, allowed), hidden: ids(record(value).hidden, allowed) });
  return { ...(Array.isArray(data.blocks) ? { blocks: normalizeCustomDashboard({ blocks: data.blocks }).blocks.filter(block => CHART_BLOCK_KINDS.includes(block.kind)) } : {}), summaries: { ...group(data.summaries, SUMMARY_IDS), compact: record(data.summaries).compact === true }, charts: { ...group(data.charts, CHART_IDS), fullWidth: ids(record(data.charts).fullWidth, CHART_IDS) } };
}
export function normalizeInterfacePreferences(value: unknown): InterfacePreferences {
  const data = record(value), tabs = record(data.tabs);
  const presets: Record<string, SavedActivityView> = {};
  for (const [id, raw] of Object.entries(record(data.presets))) {
    if (!/^[\w-]+$/.test(id) || ['__proto__', 'prototype', 'constructor'].includes(id)) continue;
    const item = record(raw);
    if (typeof item.name !== 'string' || !item.name.trim()) continue;
    if (item.view === 'table') presets[id] = { name: item.name.trim(), view: 'table', table: tablePreferences(item.table) };
    if (item.view === 'charts') presets[id] = { name: item.name.trim(), view: 'charts', charts: chartPreferences(item.charts), layout: chartLayout(item.layout), includeLayout: item.includeLayout === true };
  }
  return { version: 1, tabs: { defaultView: TAB_IDS.includes(tabs.defaultView as ActivityView) ? tabs.defaultView as ActivityView : 'table', order: order(tabs.order, TAB_IDS) as ActivityView[] }, table: tablePreferences(data.table), charts: chartPreferences(data.charts), layout: chartLayout(data.layout), custom: normalizeCustomDashboard(data.custom), presets, presetOrder: order(data.presetOrder, Object.keys(presets)) };
}
export function preferenceResetPatch(scope: PreferenceResetScope): PreferencePatch {
  const defaults = normalizeInterfacePreferences(null);
  if (scope === 'layout') return { 'layout.summaries': defaults.layout.summaries, 'layout.charts': defaults.layout.charts, 'layout.blocks': null };
  if (scope === 'table') return { 'table.type': defaults.table.type, 'table.columns': defaults.table.columns };
  return { 'charts.type': defaults.charts.type, 'charts.period': defaults.charts.period };
}
export function hasCustomPreferences(value: InterfacePreferences, scope: PreferenceResetScope): boolean {
  const defaults = normalizeInterfacePreferences(null);
  if (scope === 'layout') return JSON.stringify(chartDashboardBlocks(value.layout)) !== JSON.stringify(chartDashboardBlocks(defaults.layout));
  if (scope === 'table') return value.table.type !== defaults.table.type || defaults.table.columns.some(id => !value.table.columns.includes(id));
  return JSON.stringify(value.charts) !== JSON.stringify(defaults.charts);
}
// Only these leaf settings can be updated; preset entries are atomic and nullable for deletion.
export function applyPreferencePatch(value: unknown, patch: PreferencePatch): InterfacePreferences {
  const next = normalizeInterfacePreferences(value);
  for (const [path, raw] of Object.entries(patch)) {
    const [section, key] = path.split('.');
    if (section === 'presets' && key && /^[\w-]+$/.test(key) && !['__proto__', 'prototype', 'constructor'].includes(key) && path === `presets.${key}`) {
      if (raw === null) next.presets = Object.fromEntries(Object.entries(next.presets).filter(([id]) => id !== key));
      else next.presets[key] = raw as SavedActivityView;
    } else if (['tabs.defaultView', 'tabs.order', 'table.type', 'table.columns', 'table.pageSize', 'charts.type', 'charts.period', 'layout.summaries', 'layout.charts', 'layout.blocks', 'custom.filters', 'custom.blocks'].includes(path)) {
      (next[section as 'tabs' | 'table' | 'charts' | 'layout' | 'custom'] as unknown as Record<string, unknown>)[key!] = raw;
    }
  }
  return normalizeInterfacePreferences(next);
}
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}
export function visibleTiles(group: TileGroup): string[] { return group.order.filter(id => !group.hidden.includes(id)); }
/** Upgrade the previous separate summary/chart layout without changing stored custom dashboards. */
export function chartDashboardBlocks(layout: ChartLayout): DashboardBlock[] {
  if (layout.blocks) return layout.blocks.filter(block => CHART_BLOCK_KINDS.includes(block.kind));
  return normalizeCustomDashboard({ blocks: [
    ...visibleTiles(layout.summaries).map(id => ({
      id: 'summary-' + id, kind: id === 'activities' ? 'count' : id,
      compact: layout.summaries.compact, summaryWidth: 1,
    })),
    ...visibleTiles(layout.charts).map(id => ({
      id: 'chart-' + id, kind: id === 'distance' ? 'distanceChart' : id === 'time' ? 'timeChart' : 'types',
      title: id === 'time' ? 'Training time' : '', width: layout.charts.fullWidth.includes(id) ? 2 : 1,
    })),
  ] }).blocks;
}
export function suggestSavedViewName(value: SavedActivityView): string {
  const type = value.view === 'table' ? value.table.type : value.charts.type;
  const activity = type === 'all' ? 'All activities' : type;
  if (value.view === 'charts') return `${activity} - ${value.charts.period === 'all' ? 'All history' : `${value.charts.period} weeks`}`;
  const columns = EDITABLE_COLUMNS.filter(id => value.table.columns.includes(id)
    && (id !== 'type' || type === 'all') && (id !== 'pace' || type === 'Run'));
  return `${activity} - ${columns.length ? columns.map(id => ColumnsHrLabels[id as ColumnsHr]).join(', ') : 'Basic columns'}`;
}
export function preferredTableColumns(columns: TableColumnsHr[], type: string, selected: string[]): TableColumnsHr[] {
  return columns.map(column => {
    const allowed = (!column.showOnlyForActivities?.length || column.showOnlyForActivities.includes(type)) && !column.hideOnlyForActivities?.includes(type);
    return { ...column, edit: column.edit && allowed, show: allowed && (column.edit ? selected.includes(column.name) : (column.showOnlyForActivities?.length ? true : column.show)) };
  });
}
export function activityEntryPath(path: string, preferences: InterfacePreferences): string {
  return path === '/' ? `/activities/${preferences.tabs.defaultView}` : path;
}
