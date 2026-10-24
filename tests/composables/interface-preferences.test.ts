import { describe, expect, it } from 'vitest';
import { createDashboardBlock, RUNNING_CHART_BLOCK_KINDS } from '../../app/utils/custom-dashboard';
import { activityEntryPath, applyPreferencePatch, chartDashboardBlocks, defaultChartLayout, hasCustomPreferences, moveItem, normalizeInterfacePreferences, preferenceResetPatch, preferredTableColumns, suggestSavedViewName, visibleTiles } from '../../app/utils/interface-preferences';
import { ColumnsHr, type TableColumnsHr } from '../../app/utils/types/types';

describe('Interface preferences', () => {
  it('stores global presets with optional view settings and preserves their order across normalization', () => {
    const filters = { type: 'Run', period: 4 };
    const prefs = normalizeInterfacePreferences({ presetOrder: ['linked', 'plain'], presets: {
      plain: { name: 'Recent runs', activityFilters: filters },
      linked: { name: 'My views', activityFilters: filters, table: { columns: ['date'], columnsVersion: 2, pageSize: '50' }, layout: { blocks: [], blocksVersion: 2 } },
      invalid: { name: 'No filters' },
    } });
    expect(prefs.presets.plain).toEqual({ name: 'Recent runs', activityFilters: filters });
    expect(prefs.presets.linked).toMatchObject({ table: { columns: ['date'], pageSize: '50' }, layout: { blocks: [] } });
    expect(prefs.presetOrder).toEqual(['linked', 'plain']);
    expect(normalizeInterfacePreferences(prefs)).toEqual(prefs);
    const changed = applyPreferencePatch(prefs, { 'presets.plain': { name: 'Renamed', activityFilters: filters } });
    expect(changed.presets.plain).toEqual({ name: 'Renamed', activityFilters: filters });
    expect(changed.presetOrder).toEqual(prefs.presetOrder);
  });
  it('excludes tables and calendars from Charts and saved chart layouts while preserving Custom', () => {
    const filters = { type: 'all', period: 12 as const };
    const blocks = [createDashboardBlock('distance'), createDashboardBlock('table'), createDashboardBlock('calendar'), createDashboardBlock('types')];
    const prefs = normalizeInterfacePreferences({ layout: { blocks, blocksVersion: 2 }, custom: { blocks }, presets: {
      saved: { name: 'Old chart dashboard', view: 'charts', charts: filters, includeLayout: true, layout: { blocks, blocksVersion: 2 } },
    } });
    expect(chartDashboardBlocks(prefs.layout).map(block => block.kind)).toEqual(['distance', 'types']);
    expect(prefs.custom.blocks).toEqual(blocks);
    expect(prefs.presets.saved).toMatchObject({ layout: { blocks: [blocks[0], blocks[3]] } });
    expect(chartDashboardBlocks({ ...defaultChartLayout(), blocks, blocksVersion: 2 }).map(block => block.kind)).toEqual(['distance', 'types']);
    expect(applyPreferencePatch(prefs, { 'layout.blocks': blocks }).layout.blocks).toEqual([blocks[0], blocks[3]]);
  });

  it('detects each reset scope independently and ignores column selection order or pagination size', () => {
    const defaults = normalizeInterfacePreferences(null);
    const unchanged = applyPreferencePatch(defaults, { 'table.columns': [...defaults.table.columns].reverse(), 'table.pageSize': '75' });
    expect(hasCustomPreferences(unchanged, 'table')).toBe(false);
    expect(hasCustomPreferences(unchanged, 'filters')).toBe(false);
    expect(hasCustomPreferences(unchanged, 'layout')).toBe(false);
    const customized = applyPreferencePatch(unchanged, { 'activityFilters.period': 'all' });
    expect(hasCustomPreferences(customized, 'filters')).toBe(true);
    expect(hasCustomPreferences(customized, 'layout')).toBe(false);
    expect(hasCustomPreferences(applyPreferencePatch(customized, preferenceResetPatch('filters')), 'filters')).toBe(false);
  });
  it('defaults existing summaries to cards and preserves the compact preference', () => {
    expect(normalizeInterfacePreferences(null).layout.summaries.compact).toBe(false);
    expect(applyPreferencePatch(null, { 'layout.summaries': { order: ['time', 'distance', 'activities'], hidden: ['activities'], compact: true } }).layout.summaries).toEqual({ order: ['time', 'distance', 'activities'], hidden: ['activities'], compact: true });
  });
  it('only links chart presets to a layout after an explicit opt-in', () => {
    const preset = { name: 'Runs', view: 'charts', charts: { type: 'Run', period: 12 }, layout: defaultChartLayout() };
    const prefs = normalizeInterfacePreferences({ presets: { legacy: preset, linked: { ...preset, includeLayout: true } } });
    expect(prefs.presets.legacy).not.toHaveProperty('layout');
    expect(prefs.presets.legacy).not.toHaveProperty('view');
    expect(prefs.presets.linked?.layout).toEqual(defaultChartLayout());
  });
  it('migrates legacy charts and summaries into shared blocks with stable IDs and retained settings', () => {
    const prefs = normalizeInterfacePreferences({ layout: {
      summaries: { order: ['time', 'activities', 'distance'], hidden: ['activities'], compact: true },
      charts: { order: ['types', 'distance', 'time'], hidden: ['time'], fullWidth: ['distance'] },
    } });
    const blocks = chartDashboardBlocks(prefs.layout);
    expect(blocks.slice(0, 4).map(block => block.id)).toEqual(['summary-time', 'summary-distance', 'chart-types', 'chart-distance']);
    expect(blocks.map(block => block.kind)).toEqual(['time', 'distance', 'types', 'distanceChart', ...RUNNING_CHART_BLOCK_KINDS]);
    expect(blocks.slice(0, 2).every(block => block.compact && block.summaryWidth === 1)).toBe(true);
    expect(blocks[3]!.width).toBe(2);
    expect(blocks.every(block => !('filters' in block) && !('inheritFilters' in block))).toBe(true);
    expect(chartDashboardBlocks(prefs.layout)).toEqual(blocks);
  });
  it('moves fixed running sections into existing saved layouts once and respects subsequent removal', () => {
    const original = createDashboardBlock('distanceChart');
    original.id = 'chart-runningGoals'; // A legacy user block may already occupy a new stable ID.
    original.title = 'My distance';
    const prefs = normalizeInterfacePreferences({ layout: { blocks: [original] } });
    const blocks = chartDashboardBlocks(prefs.layout);
    expect(blocks[0]).toEqual(original);
    expect(blocks.slice(1).map(block => block.kind)).toEqual(RUNNING_CHART_BLOCK_KINDS);
    expect(blocks.slice(1).every(block => block.width === 2)).toBe(true);
    expect(new Set(blocks.map(block => block.id)).size).toBe(4);
    expect(normalizeInterfacePreferences(prefs)).toEqual(prefs);
    expect(chartDashboardBlocks({ ...defaultChartLayout(), blocks: [] }).map(block => block.kind)).toEqual(RUNNING_CHART_BLOCK_KINDS);
    const saved = applyPreferencePatch(prefs, { 'layout.blocks': blocks.filter(block => block.kind !== 'runningGoals') });
    expect(saved.layout.blocksVersion).toBe(2);
    expect(chartDashboardBlocks(normalizeInterfacePreferences(saved).layout).some(block => block.kind === 'runningGoals')).toBe(false);
    expect(chartDashboardBlocks(applyPreferencePatch(saved, { 'layout.blocks': [] }).layout)).toEqual([]);
  });
  it('persists mixed block order and per-block sizes without changing Custom, and resets the full chart layout', () => {
    const prefs = normalizeInterfacePreferences(null);
    const blocks = chartDashboardBlocks(prefs.layout);
    const mixed = [blocks[3]!, { ...blocks[1]!, compact: true, summaryWidth: 2 as const }, blocks[0]!];
    const saved = applyPreferencePatch(prefs, { 'layout.blocks': mixed });
    expect(chartDashboardBlocks(normalizeInterfacePreferences(saved).layout)).toEqual(mixed);
    expect(saved.custom).toEqual(prefs.custom);
    expect(hasCustomPreferences(saved, 'layout')).toBe(true);
    expect(applyPreferencePatch(saved, preferenceResetPatch('layout')).layout).toEqual(defaultChartLayout());
    expect(chartDashboardBlocks(applyPreferencePatch(saved, { 'layout.blocks': [] }).layout)).toEqual([]);
  });
  it('normalizes full-width choices and upgrades older layouts without migration', () => {
    expect(normalizeInterfacePreferences({ layout: { charts: { fullWidth: ['time', 'time', 'unknown'] } } }).layout.charts.fullWidth).toEqual(['time']);
    expect(normalizeInterfacePreferences({ layout: { charts: { order: ['time', 'distance', 'types'] } } }).layout.charts.fullWidth).toEqual([]);
  });
  it('suggests names for chart periods and the columns available for the selected activity', () => {
    expect(suggestSavedViewName({ name: '', activityFilters: { type: 'Run', period: 12 }, layout: defaultChartLayout() })).toBe('Run - 12 weeks');
    expect(suggestSavedViewName({ name: '', activityFilters: { type: 'all', period: 'all' }, layout: defaultChartLayout() })).toBe('All activities - All history');
    expect(suggestSavedViewName({ name: '', activityFilters: { type: 'Swim', period: 'all' }, table: { columns: ['type', 'pace', 'distance', 'time'], pageSize: '20' } })).toBe('Swim - All history');
    expect(suggestSavedViewName({ name: '', activityFilters: { type: 'Run', period: 'all' }, table: { columns: [], pageSize: '20' } })).toBe('Run - All history');
  });
  it('retains the original preset order when storage returns map keys in a different order', () => {
    const preset = { name: 'View', view: 'table', table: { type: 'all' } };
    const original = normalizeInterfacePreferences({ presets: { second: preset, first: preset } });
    expect(original.presetOrder).toEqual(['second', 'first']);
    const snapshot = normalizeInterfacePreferences({ ...original, presets: { first: original.presets.first, second: original.presets.second } });
    expect(snapshot.presetOrder).toEqual(['second', 'first']);
    const added = applyPreferencePatch(snapshot, { 'presets.third': preset });
    expect(added.presetOrder).toEqual(['second', 'first', 'third']);
    expect(applyPreferencePatch(added, { 'presets.second': null }).presetOrder).toEqual(['first', 'third']);
  });
  it('provides complete defaults for existing accounts without a document', () => {
    const value = normalizeInterfacePreferences(null);
    expect(value.tabs).toEqual({ defaultView: 'table', order: ['table', 'calendar', 'charts', 'custom'] });
    expect(value.table).toMatchObject({ pageSize: '20' });
    expect(value.activityFilters).toEqual({ type: 'all', period: 12 });
    expect(value.layout).toEqual(defaultChartLayout());
    expect(value.presets).toEqual({});
  });
  it('repairs duplicate and obsolete IDs without dropping newly introduced tiles', () => {
    const value = normalizeInterfacePreferences({ tabs: { order: ['charts', 'charts', 'unknown'], defaultView: 'bad' }, layout: { summaries: { order: ['time', 'unknown', 'time'], hidden: ['activities', 'unknown'] } }, table: { columns: ['pace', 'obsolete'], pageSize: 'invalid' }, charts: { period: 9 } });
    expect(value.tabs).toEqual({ defaultView: 'table', order: ['charts', 'table', 'calendar', 'custom'] });
    expect(value.layout.summaries).toEqual({ order: ['time', 'activities', 'distance'], hidden: ['activities'], compact: false });
    expect(value.table.columns).toEqual(['progress', 'pace']);
    expect(value.table.pageSize).toBe('20');
    expect(value.activityFilters.period).toBe(12);
  });
  it('preserves an intentional empty selection and can hide every tile', () => {
    const value = normalizeInterfacePreferences({ table: { columns: [], columnsVersion: 2 }, layout: { charts: { hidden: ['distance', 'time', 'types'] } } });
    expect(value.table.columns).toEqual([]);
    expect(visibleTiles(value.layout.charts)).toEqual([]);
    expect(visibleTiles({ order: ['time', 'distance', 'types'], hidden: ['distance'] })).toEqual(['time', 'types']);
  });
  it('updates leaves and individual presets while retaining unrelated and remote changes', () => {
    const initial = applyPreferencePatch(null, { 'tabs.defaultView': 'charts', 'presets.first': { name: ' Runs ', view: 'table', table: { type: 'Run', columns: ['pace'], pageSize: '50' } } });
    const second = applyPreferencePatch(initial, { 'activityFilters.period': 52, 'presets.second': { name: 'All history', view: 'charts', charts: { type: 'all', period: 'all' }, layout: defaultChartLayout() } });
    expect(second.tabs.defaultView).toBe('charts');
    expect(Object.keys(second.presets)).toEqual(['first', 'second']);
    expect(second.presets.first?.name).toBe('Runs');
    const renamed = applyPreferencePatch(second, { 'presets.first': { ...second.presets.first, name: 'My runs' } });
    const removed = applyPreferencePatch(renamed, { 'presets.first': null });
    expect(removed.presets.first).toBeUndefined();
    expect(removed.presets.second).toEqual(second.presets.second);
    expect(second.presets.first?.name).toBe('Runs');
  });
  it('rejects blank presets and ignores unrecognized patch paths', () => {
    expect(applyPreferencePatch(null, { 'presets.empty': { view: 'table', name: '  ' }, 'table.bad': true, 'tabs.defaultView.extra': 'charts' })).toEqual(normalizeInterfacePreferences(null));
  });
  it('keeps column restrictions above user preferences without mutating the selection', () => {
    const columns: TableColumnsHr[] = [
      { name: ColumnsHr.PACE, label: 'Pace', show: true, edit: true, showOnlyForActivities: ['Run'] },
      { name: ColumnsHr.TYPE, label: 'Type', show: true, edit: true, showOnlyForActivities: ['all'] },
      { name: ColumnsHr.WEEK_DISTANCE, label: 'Week distance', show: true, edit: false, hideOnlyForActivities: ['WeightTraining'] },
    ];
    const selected = ['pace', 'type'];
    expect(preferredTableColumns(columns, 'Ride', selected)[0]).toMatchObject({ show: false, edit: false });
    expect(preferredTableColumns(columns, 'Run', selected)[0]).toMatchObject({ show: true, edit: true });
    expect(preferredTableColumns(columns, 'WeightTraining', selected)[2]?.show).toBe(false);
    expect(preferredTableColumns(columns, 'all', selected)[1]?.show).toBe(true);
    expect(selected).toEqual(['pace', 'type']);
  });
  it('reorders stably, ignores boundary moves and restores the default layout', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    const edited = applyPreferencePatch(null, { 'layout.charts': { order: ['types', 'time', 'distance'], hidden: ['time'] } });
    const restored = applyPreferencePatch(edited, { 'layout.charts': defaultChartLayout().charts });
    expect(restored.layout).toEqual(defaultChartLayout());
  });
  it('uses the default only for generic entry and preserves explicit routes', () => {
    const prefs = applyPreferencePatch(null, { 'tabs.defaultView': 'calendar', 'tabs.order': ['charts', 'table', 'calendar'] });
    expect(activityEntryPath('/', prefs)).toBe('/activities/calendar');
    for (const path of ['/activities/table', '/activities/calendar', '/activities/charts']) expect(activityEntryPath(path, prefs)).toBe(path);
  });
});
