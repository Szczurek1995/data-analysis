import { describe, expect, it } from 'vitest';
import { createDashboardBlock, cycleDashboardBlockWidth, dashboardBlockSpan, effectiveBlockFilters, filterDashboardActivities, normalizeCustomDashboard } from '../../app/utils/custom-dashboard';
import { activityEntryPath, applyPreferencePatch, normalizeInterfacePreferences } from '../../app/utils/interface-preferences';
import { buildActivityChartData } from '../../app/utils/activity-charts';
import type { ActivityModel } from '../../app/utils/types/types';

describe('Custom dashboard model', () => {
  it.each(['count', 'distance', 'time'] as const)('cycles %s through three widths and preserves all other block settings', kind => {
    const first = createDashboardBlock(kind, { type: 'Run', period: 4 });
    first.compact = true; first.inheritFilters = false;
    const second = cycleDashboardBlockWidth(first), third = cycleDashboardBlockWidth(second), wrapped = cycleDashboardBlockWidth(third);
    expect([first, second, third].map(dashboardBlockSpan)).toEqual([2, 3, 6]);
    expect([first.summaryWidth, second.summaryWidth, third.summaryWidth]).toEqual([1, 2, 3]);
    expect(wrapped).toEqual(first);
    expect(normalizeCustomDashboard({ blocks: [third] }).blocks).toEqual([third]);
  });
  it('preserves the full width of older summaries and ignores summary-only widths on charts', () => {
    const normalized = normalizeCustomDashboard({ blocks: [
      { id: 'summary', kind: 'count', width: 2 }, { id: 'chart', kind: 'distanceChart', width: 1, summaryWidth: 3 },
    ] });
    expect(normalized.blocks[0]!.summaryWidth).toBe(3);
    expect(dashboardBlockSpan(normalized.blocks[0]!)).toBe(6);
    expect(dashboardBlockSpan(normalized.blocks[1]!)).toBe(3);
    expect(dashboardBlockSpan(cycleDashboardBlockWidth(normalized.blocks[1]!))).toBe(6);
  });
  it('upgrades old accounts with an empty independent dashboard and appends Custom to tab order', () => {
    const prefs = normalizeInterfacePreferences({ tabs: { order: ['charts', 'table', 'calendar'] } });
    expect(prefs.tabs.order).toEqual(['charts', 'table', 'calendar', 'custom']);
    expect(prefs.custom).toEqual({ filters: { type: 'all', period: 12 }, blocks: [] });
    expect(activityEntryPath('/', applyPreferencePatch(prefs, { 'tabs.defaultView': 'custom' }))).toBe('/activities/custom');
  });
  it('normalizes unknown blocks, duplicate IDs, invalid options and unavailable columns', () => {
    const dashboard = normalizeCustomDashboard({ filters: { period: 'bad' }, blocks: [
      { id: 'a', kind: 'table', width: 3, columns: ['pace', 'pace', 'invalid'], pageSize: 50, title: '  Runs  ' },
      { id: 'a', kind: 'calendar' }, { id: 'unknown', kind: 'unknown' }, { kind: 'count' },
      { id: 'b', kind: 'table', columns: [], inheritFilters: false, filters: { type: 'Swim', period: 'all' } },
    ] });
    expect(dashboard.blocks).toHaveLength(2);
    expect(dashboard.blocks[0]).toMatchObject({ title: 'Runs', width: 1, columns: ['pace'], pageSize: '50', inheritFilters: true });
    expect(dashboard.blocks[1]).toMatchObject({ columns: [], filters: { type: 'Swim', period: 'all' } });
  });
  it('gives duplicate block kinds distinct identities and independent options', () => {
    const a = createDashboardBlock('table', { type: 'all', period: 12 });
    const b = createDashboardBlock('table', { type: 'all', period: 12 });
    a.columns.pop(); a.filters.type = 'Run';
    expect(a.id).not.toBe(b.id);
    expect(a.columns).not.toEqual(b.columns);
    expect(b.filters.type).toBe('all');
  });
  it('inherits global filters until the block explicitly selects its own', () => {
    const block = createDashboardBlock('distanceChart', { type: 'Ride', period: 52 });
    const filters = { type: 'Run', period: 4 as const };
    expect(effectiveBlockFilters(block, filters)).toEqual(filters);
    block.inheritFilters = false;
    expect(effectiveBlockFilters(block, filters)).toEqual({ type: 'Ride', period: 52 });
  });
  it.each([4, 12, 52, 'all'] as const)('keeps table/calendar rows and chart summaries in the same %s range', period => {
    const now = new Date('2026-10-20T12:00:00Z');
    const activities = [
      { id: 1, start_date: '2026-10-20T08:00:00Z', type: 'Run', distance: 4000, moving_time: 1200 },
      { id: 2, start_date: '2026-09-28T08:00:00Z', type: 'Run', distance: 6000, moving_time: 1500 },
      { id: 3, start_date: '2025-02-01T08:00:00Z', type: 'Run', distance: 5000, moving_time: 1800 },
      { id: 4, start_date: '2026-10-20T08:00:00Z', type: 'Ride' },
      { id: 5, start_date: '2027-10-20T08:00:00Z', type: 'Run' },
      { id: 6, start_date: 'invalid', type: 'Run' },
    ] as ActivityModel[];
    const rows = filterDashboardActivities(activities, { type: 'Run', period }, now);
    const chart = buildActivityChartData(activities, period, 'Run', now);
    expect(rows.length).toBe(chart.summary.count);
    expect(rows.reduce((sum, row) => sum + row.distance, 0)).toBe(chart.summary.distance);
    expect(rows.every(row => row.id <= 3)).toBe(true);
  });
  it('merges filter and layout writes separately and leaves original views untouched', () => {
    const original = normalizeInterfacePreferences(null);
    const block = createDashboardBlock('count', original.custom.filters);
    const withLayout = applyPreferencePatch(original, { 'custom.blocks': [block] });
    const withFilters = applyPreferencePatch(withLayout, { 'custom.filters': { type: 'Run', period: 4 } });
    expect(withFilters.custom.blocks).toEqual([block]);
    expect(withFilters.table).toEqual(original.table);
    expect(withFilters.charts).toEqual(original.charts);
    expect(withFilters.layout).toEqual(original.layout);
    expect(normalizeInterfacePreferences(JSON.parse(JSON.stringify(withFilters)))).toEqual(withFilters);
  });
});
