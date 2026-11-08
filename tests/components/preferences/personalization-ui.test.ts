// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue';
import PreferenceReorderList from '../../../app/components/preferences/PreferenceReorderList.vue';

import SavedActivityViews from '../../../app/components/preferences/SavedActivityViews.vue';
import PersonalizationSettings from '../../../app/components/preferences/PersonalizationSettings.vue';
import ChartSummaries from '../../../app/components/charts/ChartSummaries.vue';



import PreferenceResetButton from '../../../app/components/preferences/PreferenceResetButton.vue';
import SettingsPage from '../../../app/pages/settings.vue';

import { applyPreferencePatch, chartDashboardBlocks, defaultChartLayout, normalizeInterfacePreferences } from '../../../app/utils/preferences/interface-preferences';
import { createInterfacePreferencesController } from '../../../app/utils/preferences/interface-preferences-controller';

let app: App | undefined;
let container: HTMLDivElement;
const route = reactive({ path: '/settings/personalization', query: {} });
beforeEach(() => {
  container = document.createElement('div'); document.body.append(container);
  route.path = '/settings/personalization';
  vi.stubGlobal('useRoute', () => route);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { app?.unmount(); app = undefined; document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let index = 0; index < 5; index++) await nextTick(); }
function button(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find(button => button.textContent?.trim() === label || button.getAttribute('aria-label') === label);
  if (!found) throw new Error(`Missing button: ${label}`);
  return found;
}
function preferences() {
  const remote = ref(normalizeInterfacePreferences(null));
  let server = remote.value;
  const save = vi.fn(async patch => { server = applyPreferencePatch(server, patch); return server; });
  const prefs = createInterfacePreferencesController({ uid: ref('a'), remote, loaded: ref(true), loadError: ref(''), save });
  vi.stubGlobal('useInterfacePreferences', () => prefs);
  vi.stubGlobal('useFirestoreData', () => ({ reloadInterfacePreferences: vi.fn() }));
  return { prefs, save };
}
function mount(component: Parameters<typeof h>[0], props: Record<string, unknown> = {}) {
  app = createApp(defineComponent({ setup: () => () => h(component, props) }));
  app.component('PreferenceReorderList', PreferenceReorderList);
  app.component('InterfacePreferencesStatus', defineComponent({ setup: () => () => h('div') }));
  app.mount(container);
}
describe('Personalization interactions', () => {
  it('separates configuration from personalization without discarding a personalization draft', async () => {
    preferences();
    vi.stubGlobal('definePageMeta', vi.fn());
    vi.stubGlobal('useSeoMeta', vi.fn());
    mount(SettingsPage); await settle();
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(0);
    expect(document.body.textContent).not.toContain('This app runs locally');
    button('Move Table down').click(); await settle();
    route.path = '/settings/configuration'; await settle();
    expect((document.querySelector('[aria-labelledby="personalization-heading"]') as HTMLElement).style.display).toBe('none');
    expect(document.body.textContent).toContain('This app runs locally');
    route.path = '/settings/personalization'; await settle();
    expect((document.querySelector('[aria-labelledby="personalization-heading"]') as HTMLElement).style.display).not.toBe('none');
    expect(button('Save').disabled).toBe(false);
    expect([...document.querySelectorAll('[data-reorder-id]')].map(row => row.getAttribute('data-reorder-id'))).toEqual(['calendar', 'table', 'charts', 'custom']);
  });
  it.each(['table', 'filters', 'layout'] as const)('only shows the %s reset for changed settings and resets that scope alone', async scope => {
    const { prefs } = preferences();
    const onReset = vi.fn();
    mount(PreferenceResetButton, { scope, onReset }); await settle();
    expect(container.querySelector('button')).toBeNull();
    prefs.update({
      'table.columns': ['distance'], 'table.pageSize': '75',
      'activityFilters.type': 'IceSkate', 'activityFilters.period': 'all',
      'layout.summaries': { ...defaultChartLayout().summaries, compact: true },
      'layout.charts': { order: ['types', 'time', 'distance'], hidden: ['time'], fullWidth: ['types'] },
      'presets.keep': { name: 'Keep me', view: 'table', table: { type: 'Run' } },
    }, true); await settle();
    const before = JSON.parse(JSON.stringify(prefs.state.value));
    button(scope === 'layout' ? 'Reset view to defaults' : scope === 'table' ? 'Reset columns' : 'Reset filters').click(); await settle();
    expect(onReset).toHaveBeenCalledOnce();
    expect(container.querySelector('button')).toBeNull();
    expect(prefs.state.value.presets).toEqual(before.presets);
    expect(prefs.state.value.tabs).toEqual(before.tabs);
    if (scope === 'layout') {
      expect(prefs.state.value.layout).toEqual(defaultChartLayout());
      expect(prefs.state.value.table).toEqual(before.table);
      expect(prefs.state.value.activityFilters).toEqual(before.activityFilters);
    } else {
      expect(prefs.state.value.layout).toEqual(before.layout);
      if (scope === 'filters') {
        expect(prefs.state.value.activityFilters).toEqual({ type: 'all', period: 12 });
        expect(prefs.state.value.table).toEqual(before.table);
      } else {
        expect(prefs.state.value.table).toEqual({ ...normalizeInterfacePreferences(null).table, pageSize: '75' });
        expect(prefs.state.value.activityFilters).toEqual(before.activityFilters);
      }
    }
  });
  it.each([false, true])('keeps the main metrics and their order in summaries (compact: %s)', async compact => {
    mount(ChartSummaries, { compact, items: [
      { label: 'Training time', value: '02:16:07', icon: 'radix-icons:clock' },
      { label: 'Distance', value: '15.14 km', icon: 'radix-icons:arrow-top-right' },
    ] }); await settle();
    const summary = document.querySelector('[aria-label="Training summary"]')!;
    expect([...summary.querySelectorAll('dt')].map(item => item.textContent?.trim())).toEqual(['Training time', 'Distance']);
    expect(summary.textContent).toContain('02:16:07');
    expect(summary.textContent).toContain('15.14 km');
    expect(summary.textContent?.includes('Selected period')).toBe(!compact);
    expect(summary.textContent).not.toContain('Activities');
  });
  it('preserves appearance when applying a global filter without attached settings', async () => {
    const { prefs } = preferences();
    prefs.update({
      'layout.blocks': chartDashboardBlocks(defaultChartLayout()).slice(0, 1),
      'presets.legacy': { name: 'IceSkate - All history', view: 'charts', charts: { type: 'IceSkate', period: 'all' }, layout: defaultChartLayout() },
      'layout.summaries': { order: ['time', 'distance', 'activities'], hidden: ['activities'] },
      'layout.charts': { order: ['time', 'types', 'distance'], hidden: ['types'], fullWidth: ['time'] },
    }, true); await settle();
    const originalLayout = structuredClone(prefs.state.value.layout);
    mount(SavedActivityViews, {}); await settle();
    button('Apply saved filter: IceSkate - All history').click(); await settle();
    expect(prefs.state.value.activityFilters).toEqual({ type: 'IceSkate', period: 'all' });
    expect(prefs.state.value.layout).toEqual(originalLayout);
    expect(button('Apply saved filter: IceSkate - All history').getAttribute('aria-pressed')).toBe('true');
    prefs.update({ 'layout.charts': { ...defaultChartLayout().charts, fullWidth: ['time'] } }, true); await settle();
    expect(button('Apply saved filter: IceSkate - All history').getAttribute('aria-pressed')).toBe('true');
    prefs.update({ 'activityFilters.period': 4 }, true); await settle();
    expect(button('Apply saved filter: IceSkate - All history').getAttribute('aria-pressed')).toBe('false');
    button('Modified filters').click(); await settle();
    const layoutLabel = [...document.querySelectorAll<HTMLLabelElement>('label')].find(label => label.textContent?.trim() === 'Include chart layout')!;
    expect(document.getElementById(layoutLabel.htmlFor)?.getAttribute('aria-checked')).toBe('false');
  });
  it('suggests a name from sport and period without replacing a custom name', async () => {
    const { prefs } = preferences();
    prefs.update({ 'activityFilters.type': 'Run', 'table.columns': ['distance', 'time', 'pace'] }, true); await settle();
    mount(SavedActivityViews, {}); await settle();
    button('Saved filters').click(); await settle();
    const input = document.querySelector('input')!;
    expect(input.value).toBe('');
    expect(input.placeholder).toBe('Enter a name or use the suggestion below');
    expect(button('Save as new').disabled).toBe(true);
    input.value = 'My custom name'; input.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    button('Close').click(); await settle();
    button('Saved filters').click(); await settle();
    expect((document.querySelector('input') as HTMLInputElement).value).toBe('My custom name');
    button('Use suggested name').click(); await settle();
    expect((document.querySelector('input') as HTMLInputElement).value).toBe('Run - 12 weeks');
    button('Save as new').click(); await settle();
    expect(Object.values(prefs.state.value.presets)[0]?.name).toBe('Run - 12 weeks');
    expect(Object.values(prefs.state.value.presets)[0]).toEqual({ name: 'Run - 12 weeks', activityFilters: { type: 'Run', period: 12 } });
  });
  it('shows saving and retry states in the Saved filters button', async () => {
    const { prefs, save } = preferences();
    mount(SavedActivityViews, {}); await settle();
    expect(button('Saved filters').getAttribute('aria-busy')).toBe('false');
    save.mockRejectedValueOnce(new Error('offline'));
    prefs.update({ 'activityFilters.type': 'Run' }, true); await settle();
    expect(button('Retry save').disabled).toBe(false);
    const held = Promise.withResolvers<undefined>();
    save.mockImplementationOnce(async patch => { await held.promise; return applyPreferencePatch(null, patch); });
    button('Retry save').click(); await settle();
    const saving = button('Saving…');
    expect(saving.getAttribute('aria-busy')).toBe('true');
    expect(saving.disabled).toBe(true);
    expect(saving.querySelector('svg')).not.toBeNull();
    held.resolve(undefined); await settle();
    expect(button('Saved filters').disabled).toBe(false);
    expect(button('Saved filters').getAttribute('aria-busy')).toBe('false');
  });
  it('keeps shortcut order after applying the last view and receiving reordered storage keys', async () => {
    const { prefs } = preferences();
    prefs.update({
      'presets.second': { name: 'Original first', view: 'table', table: { type: 'Run' } },
      'presets.first': { name: 'Original second', view: 'table', table: { type: 'Swim' } },
    }, true); await settle();
    mount(SavedActivityViews, {}); await settle();
    const names = () => [...document.querySelectorAll('[aria-label="Quick saved filters"] button')].map(item => item.textContent?.trim());
    expect(names()).toEqual(['Original first', 'Original second']);
    button('Apply saved filter: Original second').click(); await settle();
    expect(names()).toEqual(['Original first', 'Original second']);
    expect(button('Apply saved filter: Original second').getAttribute('aria-pressed')).toBe('true');
    const current = prefs.state.value;
    prefs.state.value = normalizeInterfacePreferences({ ...current, presets: { first: current.presets.first, second: current.presets.second } });
    await settle();
    expect(names()).toEqual(['Original first', 'Original second']);
  });
  it.each(['table', 'charts'] as const)('applies a quick %s view without opening the modal and updates its active state', async view => {
    const { prefs } = preferences();
    const preset = view === 'table'
      ? { name: 'My shortcut', view, table: { type: 'Run', columns: ['distance'], pageSize: '50' } }
      : { name: 'My shortcut', view, charts: { type: 'Run', period: 4 }, layout: defaultChartLayout() };
    prefs.update({ 'presets.quick': preset }, true); await settle();
    const target = document.createElement('div'); target.id = 'quick-views'; document.body.append(target);
    const applied = vi.fn();
    mount(SavedActivityViews, { quickTarget: '#quick-views', onApplied: applied }); await settle();
    const shortcut = button('Apply saved filter: My shortcut');
    expect(target.contains(shortcut)).toBe(true);
    expect(shortcut.getAttribute('aria-pressed')).toBe('false');
    shortcut.click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(prefs.state.value.activityFilters.type).toBe('Run');
    expect(applied).toHaveBeenCalledOnce();
    expect(shortcut.getAttribute('aria-pressed')).toBe('true');
    prefs.update({ ['activityFilters.type']: 'Swim' }, true); await settle();
    expect(shortcut.getAttribute('aria-pressed')).toBe('false');
    prefs.update({ 'presets.quick': null }, true); await settle();
    expect(target.querySelector('button')).toBeNull();
    expect(target.querySelector('[role="group"]')).toBeNull();
  });
  it('moves rows with accessible buttons and keeps keyboard focus on the moved row', async () => {
    const order = ref(['table', 'calendar', 'charts']);
    app = createApp(defineComponent({ setup: () => () => h(PreferenceReorderList, { modelValue: order.value, labels: { table: 'Table', calendar: 'Calendar', charts: 'Charts' }, label: 'Tabs', 'onUpdate:modelValue': value => { order.value = value; } }) }));
    app.mount(container);
    const down = button('Move Table down'); down.focus(); down.click(); await settle();
    expect(order.value).toEqual(['calendar', 'table', 'charts']);
    expect(document.activeElement).toBe(down);
    expect(button('Move Calendar up').disabled).toBe(true);
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('position 2 of 3');
    down.click(); await settle();
    expect(document.activeElement).toBe(button('Move Table up'));
  });
  it('reorders by pointer handle and cancels a drag without changing the order', async () => {
    const order = ref(['table', 'calendar', 'charts']);
    app = createApp(defineComponent({ setup: () => () => h(PreferenceReorderList, { modelValue: order.value, labels: { table: 'Table', calendar: 'Calendar', charts: 'Charts' }, label: 'Tabs', 'onUpdate:modelValue': value => { order.value = value; } }) }));
    app.mount(container);
    const handle = button('Drag Table to reorder; or use the move buttons');
    handle.setPointerCapture = vi.fn();
    const point = (name: string) => {
      const event = new Event(name, { bubbles: true });
      Object.assign(event, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 20, clientY: 80 });
      handle.dispatchEvent(event);
    };
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => document.querySelector('[data-reorder-id="charts"]') });
    point('pointerdown'); point('pointermove'); point('pointercancel'); await settle();
    expect(order.value[0]).toBe('table');
    point('pointerdown'); point('pointermove'); point('pointerup'); await settle();
    expect(order.value).toEqual(['calendar', 'charts', 'table']);
  });
  it('creates, applies, marks modified, renames, overwrites and deletes a saved table view', async () => {
    const { prefs } = preferences();
    const applied = vi.fn();
    mount(SavedActivityViews, { onApplied: applied });
    button('Saved filters').click(); await settle();
    const input = document.querySelector('input')!;
    const tableLabel = [...document.querySelectorAll<HTMLLabelElement>('label')].find(label => label.textContent?.trim() === 'Include table settings')!;
    document.getElementById(tableLabel.htmlFor)!.click(); await settle();
    input.value = 'My runs'; input.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    button('Save as new').click(); await settle();
    const id = Object.keys(prefs.state.value.presets)[0]!;
    expect(prefs.state.value.presets[id]?.name).toBe('My runs');
    prefs.update({ 'activityFilters.type': 'Run' }, true); await settle();
    expect(document.body.textContent).toContain('Modified');
    button('Apply').click(); await settle();
    expect(prefs.state.value.activityFilters.type).toBe('all');
    expect(applied).toHaveBeenCalledOnce();
    button('Saved filters').click(); await settle();
    const renameInput = document.querySelector('input')!;
    renameInput.value = 'Renamed'; renameInput.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    button('Rename selected').click(); await settle();
    expect(prefs.state.value.presets[id]?.name).toBe('Renamed');
    prefs.update({ 'table.pageSize': '50' }, true); await settle();
    renameInput.value = '  Updated name  '; renameInput.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    button('Overwrite with current filters').click(); await settle();
    expect(prefs.state.value.presets[id]).toMatchObject({ name: 'Updated name', table: { pageSize: '50' } });
    renameInput.value = '   '; renameInput.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(button('Overwrite with current filters').disabled).toBe(true);
    button('Delete selected').click(); await settle();
    expect(prefs.state.value.presets).toEqual({});
  });
  it('saves tab order only on confirmation and Cancel restores the previous order', async () => {
    const { prefs, save } = preferences();
    mount(PersonalizationSettings); await settle();
    button('Move Table down').click(); await settle();
    expect(prefs.state.value.tabs.order[0]).toBe('table');
    button('Cancel').click(); await settle();
    expect(save).not.toHaveBeenCalled();
    button('Move Table down').click(); await settle();
    button('Save').click(); await settle();
    expect(prefs.state.value.tabs.order).toEqual(['calendar', 'table', 'charts', 'custom']);
  });
  it('captures chart filters and layout together without modifying a saved preset on later edits', async () => {
    const { prefs } = preferences();
    prefs.update({ 'activityFilters.type': 'Run', 'activityFilters.period': 4, 'layout.summaries': { ...defaultChartLayout().summaries, compact: true }, 'layout.charts': { order: ['types', 'distance', 'time'], hidden: ['time'], fullWidth: ['distance'] } }, true);
    await settle();
    const original = chartDashboardBlocks(prefs.state.value.layout);
    const mixed = [original.at(-1)!, ...original.slice(0, -1)];
    prefs.update({ 'layout.blocks': mixed }, true); await settle();
    mount(SavedActivityViews, {});
    button('Saved filters').click(); await settle();
    const layoutLabel = [...document.querySelectorAll<HTMLLabelElement>('label')].find(label => label.textContent?.trim() === 'Include chart layout')!;
    document.getElementById(layoutLabel.htmlFor)!.click(); await settle();
    const input = document.querySelector('input')!;
    input.value = 'Running dashboard'; input.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    button('Save as new').click(); await settle();
    const id = Object.keys(prefs.state.value.presets)[0]!;
    expect(prefs.state.value.presets[id]).toMatchObject({ activityFilters: { type: 'Run', period: 4 }, layout: { charts: { order: ['types', 'distance', 'time'], hidden: ['time'] } } });
    prefs.update({ 'activityFilters.period': 52, 'layout.summaries': defaultChartLayout().summaries, 'layout.charts': defaultChartLayout().charts }, true); await settle();
    expect(prefs.state.value.presets[id]).toMatchObject({ activityFilters: { period: 4 }, layout: { blocks: mixed } });
    prefs.update({ 'layout.blocks': [] }, true); await settle();
    button('Apply').click(); await settle();
    expect(prefs.state.value.activityFilters.period).toBe(4);
    expect(prefs.state.value.layout.blocks).toEqual(mixed);
    expect(prefs.state.value.layout.charts.hidden).toEqual(['time']);
    expect(prefs.state.value.layout.charts.fullWidth).toEqual(['distance']);
    expect(prefs.state.value.layout.summaries.compact).toBe(true);
  });
});
