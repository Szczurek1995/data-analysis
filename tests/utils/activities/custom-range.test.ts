import { describe, expect, it } from 'vitest';
import { buildActivityChartData, filterActivitiesByPeriod } from '../../../app/utils/activities/activity-charts';
import { activityFilterPatch, normalizeActivityFilters } from '../../../app/utils/activities/activity-filters';
import { applyPreferencePatch, normalizeInterfacePreferences, preferenceResetPatch, suggestSavedViewName } from '../../../app/utils/preferences/interface-preferences';
import { dashboardFilterKey } from '../../../app/utils/dashboard/dashboard-data';
import type { ActivityModel } from '#shared/types/domain';

const now = new Date(2026, 9, 25, 12);
const row = (id: number, day: string, sport = 'Run') => ({ id, name: 'Workout', type: sport, sport_type: sport, start_date: day, distance: 1000, moving_time: 600 } as ActivityModel);
describe('Custom activity periods', () => {
  it('includes both local boundary days, excludes other days and applies sport filtering', () => {
    const range = { start: '2025-03-29', end: '2025-03-31' };
    const rows = [row(1, new Date(2025, 2, 29, 0, 0).toISOString()), row(2, new Date(2025, 2, 31, 23, 59).toISOString()), row(3, new Date(2025, 3, 1).toISOString()), row(4, new Date(2025, 2, 30).toISOString(), 'Ride')];
    expect(filterActivitiesByPeriod(rows, 'custom', 'Run', now, false, range).map(item => item.id)).toEqual([1, 2]);
    const data = buildActivityChartData(rows, 'custom', 'Run', now, range);
    expect(data.summary).toMatchObject({ count: 2, distance: 2000 });
    expect(data.buckets[0]).toMatchObject({ start: range.start, end: '2025-03-30', partial: true });
    expect(data.buckets.at(-1)).toMatchObject({ start: '2025-03-31', end: range.end, partial: true });
  });
  it('keeps empty weeks, handles ISO year boundaries, and groups ranges over 366 days monthly', () => {
    const data = buildActivityChartData([], 'custom', 'all', now, { start: '2024-12-30', end: '2025-01-19' });
    expect(data.buckets).toHaveLength(3);
    expect(data.buckets[0]).toMatchObject({ key: '2024-12-30', partial: false, count: 0 });
    expect(data.summary).toMatchObject({ count: 0, distance: null });
    expect(buildActivityChartData([], 'custom', 'all', now, { start: '2024-01-01', end: '2024-12-31' }).monthly).toBe(false);
    const long = buildActivityChartData([], 'custom', 'all', now, { start: '2024-01-02', end: '2025-01-02' });
    expect(long.monthly).toBe(true);
    expect(long.buckets[0]).toMatchObject({ start: '2024-01-02', partial: true });
    expect(long.buckets.at(-1)).toMatchObject({ end: '2025-01-02', partial: true });
  });
  it('normalizes old and invalid preferences and round-trips range presets and resets', () => {
    expect(normalizeActivityFilters({ type: 'Run', period: 4 })).toEqual({ type: 'Run', period: 4 });
    for (const range of [null, { start: '2025-02-30', end: '2025-03-01' }, { start: '2025-03-02', end: '2025-03-01' }, { start: '2999-01-01', end: '2999-01-02' }]) expect(normalizeActivityFilters({ type: 'Run', period: 'custom', range })).toEqual({ type: 'Run', period: 12 });
    const range = { start: '2025-01-03', end: '2025-01-20' };
    const state = applyPreferencePatch(null, { 'activityFilters.type': 'Run', 'activityFilters.period': 'custom', 'activityFilters.range': range });
    expect(state.activityFilters).toEqual({ type: 'Run', period: 'custom', range });
    const editedRange = { ...range, start: '2025-01-04' };
    const patch = activityFilterPatch(state.activityFilters, { ...state.activityFilters, range: editedRange });
    expect(patch).toEqual({ 'activityFilters.period': 'custom', 'activityFilters.range': editedRange });
    // Another window may have changed the period while this range was being edited.
    expect(applyPreferencePatch(null, patch).activityFilters).toMatchObject({ period: 'custom', range: editedRange });
    const preset = { name: 'Season', activityFilters: state.activityFilters };
    expect(normalizeInterfacePreferences({ presets: { season: preset } }).presets.season).toEqual(preset);
    expect(suggestSavedViewName(preset)).toContain('2025-01-03 – 2025-01-20');
    expect(applyPreferencePatch(state, preferenceResetPatch('filters')).activityFilters).toEqual({ type: 'all', period: 12 });
    expect(dashboardFilterKey(state.activityFilters)).not.toBe(dashboardFilterKey({ ...state.activityFilters, range: { ...range, end: '2025-01-21' } }));
  });
});
