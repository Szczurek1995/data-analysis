import { describe, expect, it } from 'vitest';
import { normalizeActivityColumns } from '../../../app/utils/activities/activity-columns';
import { applyPreferencePatch, normalizeInterfacePreferences } from '../../../app/utils/preferences/interface-preferences';
import { normalizeCustomDashboard } from '../../../app/utils/dashboard/custom-dashboard';

describe('optional progress column', () => {
  it('keeps the formerly mandatory column enabled for existing preferences and presets', () => {
    const prefs = normalizeInterfacePreferences({ table: { type: 'Ride', columns: ['date'] }, presets: {
      old: { name: 'Old rides', view: 'table', table: { type: 'Ride', columns: ['distance'] } },
    } });
    expect(prefs.table.columns).toEqual(['progress', 'date']);
    expect(prefs.presets.old).toMatchObject({ table: { columns: ['progress', 'distance'], columnsVersion: 2 } });
    expect(normalizeInterfacePreferences(prefs)).toEqual(prefs);
  });
  it('persists an intentional opt-out across normalization and unrelated filter changes', () => {
    const prefs = applyPreferencePatch(null, { 'activityFilters.type': 'Ride', 'table.columns': ['date', 'distance'] });
    expect(normalizeInterfacePreferences(prefs).table.columns).toEqual(['date', 'distance']);
    expect(applyPreferencePatch(prefs, { 'activityFilters.type': 'all' }).table.columns).toEqual(['date', 'distance']);
    expect(normalizeActivityColumns({ columns: [], columnsVersion: 2 }).columns).toEqual([]);
  });
  it('uses the same migration and opt-out for dashboard table blocks', () => {
    const legacy = normalizeCustomDashboard({ blocks: [{ id: 'rides', kind: 'table', columns: ['distance'] }] });
    expect(legacy.blocks[0]!.columns).toEqual(['progress', 'distance']);
    legacy.blocks[0]!.columns = ['distance'];
    expect(normalizeCustomDashboard(legacy).blocks[0]!.columns).toEqual(['distance']);
  });
});
