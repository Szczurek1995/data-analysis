import type { ActivityView } from '../../shared/utils/activity-views';
import { normalizeActivityFilters, type ActivityFilters } from './activity-filters';
import { CHART_BLOCK_KINDS, RUNNING_CHART_BLOCK_KINDS, normalizeCustomDashboard, type CustomDashboard, type DashboardBlock } from './custom-dashboard';
import type { TableColumnsHr } from './types/types';
import { ACTIVITY_COLUMNS, normalizeActivityColumns } from './activity-columns';

export const TAB_IDS = ['table', 'calendar', 'charts', 'custom'] as const;
export const SUMMARY_IDS = ['activities', 'distance', 'time'] as const;
export const CHART_IDS = ['distance', 'time', 'types'] as const;
export const EDITABLE_COLUMNS = ACTIVITY_COLUMNS;
export interface TileGroup { order: string[]; hidden: string[] }
export interface ChartLayout { blocks?: DashboardBlock[]; blocksVersion?: 2; summaries: TileGroup & { compact: boolean }; charts: TileGroup & { fullWidth: string[] } }
export interface TablePreferences { columns: string[]; columnsVersion?: 2; pageSize: string }
export interface SavedActivityView { name: string; activityFilters: ActivityFilters; table?: TablePreferences; layout?: ChartLayout }
export interface InterfacePreferences {
  version: 2;
  activityFilters: ActivityFilters;
  tabs: { defaultView: ActivityView; order: ActivityView[] };
  table: TablePreferences;
  layout: ChartLayout;
  custom: CustomDashboard;
  presets: Record<string, SavedActivityView>;
  presetOrder: string[];
}
export type PreferencePatch = Record<string, unknown>;
export type PreferenceResetScope = 'filters' | 'table' | 'layout';
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const ids = (value: unknown, allowed: readonly string[]) => Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && allowed.includes(id)))] : [];
const order = (value: unknown, allowed: readonly string[]) => [...ids(value, allowed), ...allowed.filter(id => !ids(value, allowed).includes(id))];
export function defaultChartLayout(): ChartLayout {
  return { summaries: { order: [...SUMMARY_IDS], hidden: [], compact: false }, charts: { order: [...CHART_IDS], hidden: [], fullWidth: [] } };
}
function tablePreferences(value: unknown): TablePreferences {
  const data = record(value);
  return { ...normalizeActivityColumns(data), pageSize: ['20', '50', '75', '100'].includes(String(data.pageSize)) ? String(data.pageSize) : '20' };
}
function chartLayout(value: unknown): ChartLayout {
  const data = record(value);
  const group = (value: unknown, allowed: readonly string[]): TileGroup => ({ order: order(record(value).order, allowed), hidden: ids(record(value).hidden, allowed) });
  const blocks = Array.isArray(data.blocks) ? normalizeCustomDashboard({ blocks: data.blocks }).blocks.filter(block => CHART_BLOCK_KINDS.includes(block.kind)) : undefined;
  return { ...(blocks ? { blocks: data.blocksVersion === 2 ? blocks : includeRunningBlocks(blocks), blocksVersion: 2 as const } : {}), summaries: { ...group(data.summaries, SUMMARY_IDS), compact: record(data.summaries).compact === true }, charts: { ...group(data.charts, CHART_IDS), fullWidth: ids(record(data.charts).fullWidth, CHART_IDS) } };
}
export function normalizeInterfacePreferences(value: unknown): InterfacePreferences {
  const data = record(value), tabs = record(data.tabs);
  const presets: Record<string, SavedActivityView> = {};
  for (const [id, raw] of Object.entries(record(data.presets))) {
    if (!/^[\w-]+$/.test(id) || ['__proto__', 'prototype', 'constructor'].includes(id)) continue;
    const item = record(raw);
    if (typeof item.name !== 'string' || !item.name.trim()) continue;
    const legacyTable = item.view === 'table', legacyCharts = item.view === 'charts';
    if (!legacyTable && !legacyCharts && !Object.hasOwn(item, 'activityFilters')) continue;
    presets[id] = {
      name: item.name.trim(),
      activityFilters: normalizeActivityFilters(Object.hasOwn(item, 'activityFilters') ? item.activityFilters : legacyTable ? { type: record(item.table).type, period: 'all' } : item.charts),
      ...(legacyTable || (!legacyCharts && item.table) ? { table: tablePreferences(item.table) } : {}),
      ...(legacyCharts ? item.includeLayout === true ? { layout: chartLayout(item.layout) } : {} : item.layout ? { layout: chartLayout(item.layout) } : {}),
    };
  }
  return { version: 2, activityFilters: normalizeActivityFilters(Object.hasOwn(data, 'activityFilters') ? data.activityFilters : { type: record(data.table).type, period: record(data.charts).period }), tabs: { defaultView: TAB_IDS.includes(tabs.defaultView as ActivityView) ? tabs.defaultView as ActivityView : 'table', order: order(tabs.order, TAB_IDS) as ActivityView[] }, table: tablePreferences(data.table), layout: chartLayout(data.layout), custom: normalizeCustomDashboard(data.custom), presets, presetOrder: order(data.presetOrder, Object.keys(presets)) };
}
export function preferenceResetPatch(scope: PreferenceResetScope): PreferencePatch {
  const defaults = normalizeInterfacePreferences(null);
  if (scope === 'layout') return { 'layout.summaries': defaults.layout.summaries, 'layout.charts': defaults.layout.charts, 'layout.blocks': null };
  if (scope === 'table') return { 'table.columns': defaults.table.columns };
  return { 'activityFilters.type': defaults.activityFilters.type, 'activityFilters.period': defaults.activityFilters.period };
}
export function hasCustomPreferences(value: InterfacePreferences, scope: PreferenceResetScope): boolean {
  const defaults = normalizeInterfacePreferences(null);
  if (scope === 'layout') return JSON.stringify(chartDashboardBlocks(value.layout)) !== JSON.stringify(chartDashboardBlocks(defaults.layout));
  if (scope === 'table') return defaults.table.columns.some(id => !value.table.columns.includes(id));
  return JSON.stringify(value.activityFilters) !== JSON.stringify(defaults.activityFilters);
}
// Only these leaf settings can be updated; preset entries are atomic and nullable for deletion.
export function applyPreferencePatch(value: unknown, patch: PreferencePatch): InterfacePreferences {
  const next = normalizeInterfacePreferences(value);
  for (const [path, raw] of Object.entries(patch)) {
    const [section, key] = path.split('.');
    if (section === 'presets' && key && /^[\w-]+$/.test(key) && !['__proto__', 'prototype', 'constructor'].includes(key) && path === `presets.${key}`) {
      if (raw === null) next.presets = Object.fromEntries(Object.entries(next.presets).filter(([id]) => id !== key));
      else next.presets[key] = raw as SavedActivityView;
    } else if (['tabs.defaultView', 'tabs.order', 'table.columns', 'table.pageSize', 'activityFilters.type', 'activityFilters.period', 'layout.summaries', 'layout.charts', 'layout.blocks', 'custom.blocks'].includes(path)) {
      (next[section as 'tabs' | 'table' | 'activityFilters' | 'layout' | 'custom'] as unknown as Record<string, unknown>)[key!] = raw;
      if (path === 'layout.blocks') next.layout.blocksVersion = 2;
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
/** Add the previously fixed running sections once, preserving saved block settings and IDs. */
function includeRunningBlocks(blocks: DashboardBlock[]): DashboardBlock[] {
  const used = new Set(blocks.map(block => block.id));
  const added = RUNNING_CHART_BLOCK_KINDS.filter(kind => !blocks.some(block => block.kind === kind)).map(kind => {
    let id = 'chart-' + kind;
    while (used.has(id)) id += '-new';
    used.add(id);
    return { id, kind, width: 2 };
  });
  return normalizeCustomDashboard({ blocks: [...blocks, ...added] }).blocks;
}
/** Upgrade previous layouts without changing stored custom dashboards. */
export function chartDashboardBlocks(layout: ChartLayout): DashboardBlock[] {
  if (layout.blocks) {
    const blocks = layout.blocks.filter(block => CHART_BLOCK_KINDS.includes(block.kind));
    return layout.blocksVersion === 2 ? blocks : includeRunningBlocks(blocks);
  }
  return includeRunningBlocks(normalizeCustomDashboard({ blocks: [
    ...visibleTiles(layout.summaries).map(id => ({
      id: 'summary-' + id, kind: id === 'activities' ? 'count' : id,
      compact: layout.summaries.compact, summaryWidth: 1,
    })),
    ...visibleTiles(layout.charts).map(id => ({
      id: 'chart-' + id, kind: id === 'distance' ? 'distanceChart' : id === 'time' ? 'timeChart' : 'types',
      title: id === 'time' ? 'Training time' : '', width: layout.charts.fullWidth.includes(id) ? 2 : 1,
    })),
  ] }).blocks);
}
export function suggestSavedViewName(value: SavedActivityView): string {
  const type = value.activityFilters.type;
  const activity = type === 'all' ? 'All activities' : type;
  return `${activity} - ${value.activityFilters.period === 'all' ? 'All history' : `${value.activityFilters.period} weeks`}`;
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
