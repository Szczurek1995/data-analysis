import { describe, expect, it } from 'vitest';
import { applyPreferencePatch, hasCustomPreferences, normalizeInterfacePreferences, preferenceResetPatch } from '../../../app/utils/preferences/interface-preferences';

describe('shared activity filter migration', () => {
  it('takes sport from Table and period from Charts, preserving local display settings', () => {
    const result = normalizeInterfacePreferences({ table: { type: 'Run', pageSize: '75', columns: ['date'], columnsVersion: 2 }, charts: { type: 'Ride', period: 4 }, custom: { filters: { type: 'Swim', period: 52 }, blocks: [{ id: 'summary', kind: 'count', title: 'My sessions', width: 2, compact: true, inheritFilters: false, filters: { type: 'Ride', period: 'all' } }] } });
    expect(result.version).toBe(2);
    expect(result.activityFilters).toEqual({ type: 'Run', period: 4 });
    expect(result.table).toEqual({ pageSize: '75', columns: ['date'], columnsVersion: 2 });
    expect(result).not.toHaveProperty('charts');
    expect(result.custom).not.toHaveProperty('filters');
    expect(result.custom.blocks[0]).toMatchObject({ id: 'summary', title: 'My sessions', width: 2, compact: true });
    expect(result.custom.blocks[0]).not.toHaveProperty('filters');
    expect(result.custom.blocks[0]).not.toHaveProperty('inheritFilters');
    expect(normalizeInterfacePreferences(result)).toEqual(result);
  });
  it('uses defaults and never lets old tab fields restore filters after migration', () => {
    expect(normalizeInterfacePreferences(null).activityFilters).toEqual({ type: 'all', period: 12 });
    const prefs = normalizeInterfacePreferences({ activityFilters: { type: 'Swim', period: 'all' }, table: { type: 'Run' }, charts: { type: 'Ride', period: 4 } });
    expect(prefs.activityFilters).toEqual({ type: 'Swim', period: 'all' });
    expect(applyPreferencePatch(prefs, { 'table.type': 'Run', 'charts.type': 'Ride', 'charts.period': 52, 'custom.filters': { type: 'Run', period: 4 } })).toEqual(prefs);
  });
  it('upgrades saved table filters to all history and retains saved chart periods', () => {
    const prefs = normalizeInterfacePreferences({ presets: {
      table: { name: 'Runs', view: 'table', table: { type: 'Run', columns: ['distance'], pageSize: '50' } },
      charts: { name: 'Rides', view: 'charts', charts: { type: 'Ride', period: 52 }, includeLayout: true, layout: { charts: { fullWidth: ['time'] } } },
    } });
    expect(prefs.presets.table).toMatchObject({ activityFilters: { type: 'Run', period: 'all' }, table: { pageSize: '50' } });
    expect(prefs.presets.charts).toMatchObject({ activityFilters: { type: 'Ride', period: 52 }, layout: { charts: { fullWidth: ['time'] } } });
    expect(normalizeInterfacePreferences(prefs)).toEqual(prefs);
  });
  it('resets shared filters, columns and layout independently', () => {
    const original = applyPreferencePatch(null, { 'activityFilters.type': 'Run', 'activityFilters.period': 4, 'table.columns': ['date'], 'table.pageSize': '75', 'layout.blocks': [] });
    const resetColumns = applyPreferencePatch(original, preferenceResetPatch('table'));
    expect(resetColumns.activityFilters).toEqual(original.activityFilters);
    expect(resetColumns.table.pageSize).toBe('75');
    expect(resetColumns.layout).toEqual(original.layout);
    const resetLayout = applyPreferencePatch(original, preferenceResetPatch('layout'));
    expect(resetLayout.activityFilters).toEqual(original.activityFilters);
    expect(resetLayout.table).toEqual(original.table);
    const resetFilters = applyPreferencePatch(original, preferenceResetPatch('filters'));
    expect(resetFilters.activityFilters).toEqual({ type: 'all', period: 12 });
    expect(resetFilters.table).toEqual(original.table);
    expect(resetFilters.layout).toEqual(original.layout);
    expect(hasCustomPreferences(resetFilters, 'filters')).toBe(false);
  });
});
