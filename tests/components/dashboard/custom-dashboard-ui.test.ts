// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, computed, defineComponent, h, nextTick, ref, watch, type App } from 'vue';
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia';
import DashboardEditor from '../../../app/components/dashboard/DashboardEditor.vue';
import DashboardBlock from '../../../app/components/dashboard/DashboardBlock.vue';
import ActivitiesCustom from '../../../app/components/activities/ActivitiesCustom.vue';
import ActivitiesChart from '../../../app/components/activities/ActivitiesChart.vue';
import ActivityCalendarPanel from '../../../app/components/activities/calendar/ActivityCalendarPanel.vue';
import { createInterfacePreferencesController } from '../../../app/utils/preferences/interface-preferences-controller';
import { applyPreferencePatch, chartDashboardBlocks, normalizeInterfacePreferences, type PreferencePatch } from '../../../app/utils/preferences/interface-preferences';
import { BLOCK_LABELS, createDashboardBlock, cycleDashboardBlockWidth, dashboardBlockSpan, isSummaryKind, type BlockKind } from '../../../app/utils/dashboard/custom-dashboard';
import type { ActivityModel } from '#shared/types/domain';

let app: App | undefined;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host);
  setActivePinia(createPinia());
  vi.stubGlobal('defineStore', defineStore);
  vi.stubGlobal('ref', ref); vi.stubGlobal('computed', computed); vi.stubGlobal('watch', watch); vi.stubGlobal('storeToRefs', storeToRefs);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('useColorMode', () => ({ value: 'dark' }));
  vi.stubGlobal('useFirestoreData', () => ({ uid: ref('a'), ready: ref(true), training: { workouts: ref([]), goals: ref([]), plans: ref([]), loaded: ref(true), error: ref(''), busy: ref(false), start: vi.fn() } }));
});
afterEach(() => { app?.unmount(); app = undefined; document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
async function selectOption(trigger: HTMLElement, label: string) {
  trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await settle();
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(item => item.textContent?.trim() === label)!;
  expect(option).toBeDefined();
  option.focus(); option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await settle();
}
function preferences() {
  let server = normalizeInterfacePreferences(null);
  const remote = ref(server), uid = ref<string | null>('a');
  const save = vi.fn(async (patch: PreferencePatch) => { server = applyPreferencePatch(server, patch); return server; });
  const prefs = createInterfacePreferencesController({ uid, remote, loaded: ref(true), loadError: ref(''), save });
  vi.stubGlobal('useInterfacePreferences', () => prefs);
  return { prefs, save, remote, uid };
}
function button(label: string) {
  const result = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === label || button.getAttribute('aria-label') === label);
  if (!result) throw new Error('Missing button: ' + label);
  return result;
}
function mountEditor(scope: 'custom' | 'charts' = 'custom') {
  const open = ref(false);
  app = createApp(defineComponent({ setup: () => () => h(DashboardEditor, { scope, open: open.value, types: ['Run', 'Ride'], 'onUpdate:open': value => { open.value = value; } }) }));
  app.mount(host);
  open.value = true;
  return open;
}
async function mountDashboard() {
  const controls = document.createElement('div'); controls.id = 'customFilters'; document.body.append(controls);
  const active = ref(false);
  app = createApp(defineComponent({ setup: () => () => h(ActivitiesCustom, { active: active.value }) }));
  app.mount(host); await settle();
  return active;
}
function blockElement(id: string) { return host.querySelector<HTMLElement>(`[data-dashboard-block="${id}"]`)!; }
function drag(handle: HTMLElement, name: string) {
  const event = new Event(name, { bubbles: true });
  Object.assign(event, { pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: 20, clientY: 50 });
  handle.dispatchEvent(event);
}
function input(element: HTMLInputElement, value: string) { element.value = value; element.dispatchEvent(new Event('input', { bubbles: true })); }
const filters = { type: 'all', period: 12 as const };

describe('Direct dashboard layout controls', () => {
  it.each(['count', 'distance', 'time'] as const)('toggles compact mode for %s from the block and preserves focus, widths and filters', async kind => {
    const { prefs, save } = preferences();
    const block = createDashboardBlock(kind);
    block.summaryWidth = 2;
    const other = createDashboardBlock(kind); other.compact = true;
    prefs.update({ 'custom.blocks': [block, other] }, true); await settle(); save.mockClear();
    await mountDashboard();
    const toggle = () => blockElement(block.id).querySelector<HTMLButtonElement>('[data-compact-control]')!;
    expect(blockElement(block.id).textContent).toContain('Selected period');
    toggle().focus(); toggle().click(); await settle();
    expect(prefs.state.value.custom.blocks).toEqual([{ ...block, compact: true }, other]);
    expect(blockElement(block.id).textContent).not.toContain('Selected period');
    expect(toggle().getAttribute('aria-pressed')).toBe('true');
    expect(toggle().getAttribute('title')).toContain('standard mode');
    expect(document.activeElement).toBe(toggle());
    toggle().click(); await settle();
    expect(prefs.state.value.custom.blocks).toEqual([block, other]);
    expect(toggle().getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(toggle());
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls.every(([patch]) => Object.keys(patch).join() === 'custom.blocks')).toBe(true);
    expect(prefs.state.value.layout.summaries.compact).toBe(false);
  });
  it.each(['count', 'distance', 'time'] as const)('uses the same button to cycle %s through 1/3, 1/2 and full width', async kind => {
    const { prefs, save } = preferences();
    const block = createDashboardBlock(kind);
    block.compact = true;
    prefs.update({ 'custom.blocks': [block] }, true); await settle(); save.mockClear();
    await mountDashboard();
    const toggle = blockElement(block.id).querySelector<HTMLButtonElement>('[data-width-control]')!;
    expect(toggle.getAttribute('title')).toContain('Width: 1/3');
    for (const [width, span] of [[2, 3], [3, 6], [1, 2]]) {
      toggle.click(); await settle();
      expect(prefs.state.value.custom.blocks[0]!.summaryWidth).toBe(width);
      expect(blockElement(block.id).classList.contains(`xl:col-span-${span}`)).toBe(true);
      expect(toggle.getAttribute('title')).toContain(`Width: ${{ 1: '1/3', 2: '1/2', 3: 'Full' }[width as 1 | 2 | 3]}`);
    }
    expect(save).toHaveBeenCalledTimes(3);
    expect(prefs.state.value.custom.blocks[0]!.compact).toBe(true);
  });
  it('toggles every block width from its header while preserving filters, compact mode and other block settings', async () => {
    const { prefs, save } = preferences();
    const blocks = (Object.keys(BLOCK_LABELS).filter(kind => !kind.startsWith('running')) as BlockKind[]).map(kind => createDashboardBlock(kind));
    blocks[0]!.compact = true;

    prefs.update({ 'custom.blocks': blocks }, true); await settle(); save.mockClear();
    await mountDashboard();
    for (const original of blocks) {
      const initial = JSON.parse(JSON.stringify(prefs.state.value.custom.blocks));
      const element = blockElement(original.id);
      const toggle = element.querySelector<HTMLButtonElement>('[data-width-control]')!;
      expect(toggle).not.toBeNull();
      expect(element.querySelector('[aria-label^="Reorder"]')).not.toBeNull();
      expect(!!element.querySelector('[data-compact-control]')).toBe(isSummaryKind(original.kind));
      toggle.click(); await settle();
      const next = cycleDashboardBlockWidth(original);
      expect(blockElement(original.id).classList.contains(`xl:col-span-${dashboardBlockSpan(next)}`)).toBe(true);
      expect(prefs.state.value.custom.blocks).toEqual(initial.map((block: typeof original) => block.id === original.id ? next : block));
      if (!isSummaryKind(original.kind)) expect(toggle.getAttribute('aria-pressed')).toBe(String(original.width !== 2));
    }
    expect(save.mock.calls.every(([patch]) => Object.keys(patch).join() === 'custom.blocks')).toBe(true);
    expect(prefs.state.value.activityFilters).toEqual(filters);
    expect(prefs.state.value.activityFilters).toEqual({ type: 'all', period: 12 });
  });
  it('moves duplicate block kinds with the pointer, preserves their settings and restores focus', async () => {
    const { prefs, save } = preferences();
    const a = createDashboardBlock('count'), b = createDashboardBlock('count');
    a.title = 'First'; a.width = 2; b.compact = true;
    prefs.update({ 'custom.blocks': [a, b] }, true); await settle(); save.mockClear();
    await mountDashboard();
    const handle = blockElement(a.id).querySelector<HTMLButtonElement>('[aria-label="Reorder First"]')!;
    handle.focus(); handle.setPointerCapture = vi.fn();
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => blockElement(b.id).querySelector('span') });
    drag(handle, 'pointerdown'); drag(handle, 'pointermove'); await settle();
    expect(blockElement(b.id).classList.contains('ring-2')).toBe(true);
    drag(handle, 'pointerup'); await settle();
    expect(prefs.state.value.custom.blocks).toEqual([b, a]);
    expect(save).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(handle);
    expect(host.textContent).toContain('Block moved to position 2 of 2');
  });
  it.each(['escape', 'pointercancel', 'outside'])('cancels direct dragging by %s without saving', async reason => {
    const { prefs, save } = preferences();
    const a = createDashboardBlock('count'), b = createDashboardBlock('count');
    prefs.update({ 'custom.blocks': [a, b] }, true); await settle(); save.mockClear();
    await mountDashboard();
    const handle = blockElement(a.id).querySelector<HTMLButtonElement>('[aria-label^="Reorder"]')!;
    handle.setPointerCapture = vi.fn();
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => blockElement(b.id) });
    drag(handle, 'pointerdown'); drag(handle, 'pointermove');
    if (reason === 'escape') handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    else if (reason === 'pointercancel') drag(handle, 'pointercancel');
    else { Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => document.body }); drag(handle, 'pointermove'); }
    drag(handle, 'pointerup'); await settle();
    expect(prefs.state.value.custom.blocks).toEqual([a, b]);
    expect(save).not.toHaveBeenCalled();
  });
  it('supports keyboard moves and receives changes from another session without saving again', async () => {
    const { prefs, remote, save } = preferences();
    const a = createDashboardBlock('count'), b = createDashboardBlock('count');
    prefs.update({ 'custom.blocks': [a, b] }, true); await settle(); save.mockClear();
    await mountDashboard();
    const handle = blockElement(a.id).querySelector<HTMLButtonElement>('[aria-label^="Reorder"]')!;
    handle.focus(); handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await settle();
    expect(prefs.state.value.custom.blocks).toEqual([b, a]);
    expect(document.activeElement).toBe(handle);
    save.mockClear();
    remote.value = applyPreferencePatch(null, { 'custom.blocks': [{ ...a, summaryWidth: 3 }, b] }); await settle();
    expect([...host.querySelectorAll('[data-dashboard-block]')].map(element => element.getAttribute('data-dashboard-block'))).toEqual([a.id, b.id]);
    expect(blockElement(a.id).classList.contains('xl:col-span-6')).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
});

describe('Charts uses the Custom dashboard components', () => {
  it('offers summaries, charts and running blocks in Block type, while Custom also retains tables and calendars', async () => {
    const { prefs } = preferences();
    prefs.update({ 'custom.blocks': [createDashboardBlock('count')] }, true); await settle();
    mountEditor('charts'); await settle();
    const openOptions = async () => {
      document.querySelector<HTMLElement>('[aria-label="Block type"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await settle();
      return [...document.querySelectorAll('[role="option"]')].map(option => option.textContent?.trim());
    };
    const chartOptions = await openOptions();
    expect(chartOptions).toEqual(['Activities', 'Distance', 'Training time', 'Distance over time', 'Training time chart', 'Activity types', 'Period comparison', 'Training goals', 'Sport trends', 'Training plan history']);
    app!.unmount(); app = undefined;
    mountEditor('custom'); await settle();
    const customOptions = await openOptions();
    expect(customOptions).toContain('Activity table');
    expect(customOptions).toContain('Activity calendar');
    expect(customOptions).toContain('Training plan history');
  });

  async function mountCharts() {
    for (const id of ['chartFilters', 'chartSavedViews']) {
      const target = document.createElement('div'); target.id = id; document.body.append(target);
    }
    app = createApp(ActivitiesChart, { active: false });
    app.component('SavedActivityViews', { render: () => null });
    app.mount(host); await settle();
  }
  it.each(['pointer', 'keyboard'])('moves a summary past chart blocks using %s, saves and restores the mixed order', async method => {
    const { prefs, save, remote } = preferences();
    await mountCharts();
    const before = chartDashboardBlocks(prefs.state.value.layout);
    const handle = blockElement('summary-time').querySelector<HTMLButtonElement>('[aria-label="Reorder Training time"]')!;
    handle.focus();
    if (method === 'pointer') {
      handle.setPointerCapture = vi.fn();
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => blockElement('chart-distance') });
      drag(handle, 'pointerdown'); drag(handle, 'pointermove'); drag(handle, 'pointerup');
    } else {
      for (let i = 0; i < 5; i++) { handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await settle(); }
    }
    await settle();
    const expected = [...before.slice(1, 6), before[0]!, ...before.slice(6)];
    expect(prefs.state.value.layout.blocks).toEqual(expected);
    expect([...host.querySelectorAll('[data-dashboard-block]')].map(el => el.getAttribute('data-dashboard-block'))).toEqual(expected.map(block => block.id));
    expect(document.activeElement).toBe(handle);
    expect(save.mock.calls.every(([patch]) => Object.keys(patch).join() === 'layout.blocks')).toBe(true);
    expect(prefs.state.value.custom.blocks).toEqual([]);
    save.mockClear();
    remote.value = normalizeInterfacePreferences(JSON.parse(JSON.stringify(prefs.state.value))); await settle();
    expect(prefs.state.value.layout.blocks).toEqual(expected);
    expect(save).not.toHaveBeenCalled();
  });
  it('changes one summary height and width independently and keeps Custom settings untouched', async () => {
    const { prefs, save } = preferences();
    const custom = createDashboardBlock('count');
    prefs.update({ 'custom.blocks': [custom], 'layout.summaries': { ...prefs.state.value.layout.summaries, compact: true } }, true); await settle();
    save.mockClear(); await mountCharts();
    const compact = blockElement('summary-distance').querySelector<HTMLButtonElement>('[data-compact-control]')!;
    compact.focus(); compact.click(); await settle();
    expect(chartDashboardBlocks(prefs.state.value.layout).find(block => block.id === 'summary-distance')!.compact).toBe(false);
    expect(chartDashboardBlocks(prefs.state.value.layout).find(block => block.id === 'summary-time')!.compact).toBe(true);
    expect(document.activeElement).toBe(blockElement('summary-distance').querySelector('[data-compact-control]'));
    blockElement('summary-distance').querySelector<HTMLButtonElement>('[data-width-control]')!.click(); await settle();
    expect(blockElement('summary-distance').classList.contains('xl:col-span-3')).toBe(true);
    expect(prefs.state.value.custom.blocks).toEqual([custom]);
    expect(save).toHaveBeenCalledTimes(2);
  });
  it.each(['pointer', 'keyboard'])('uses the shared header to move running goals with %s and resize all running blocks', async method => {
    const { prefs, save, remote } = preferences();
    await mountCharts();
    const before = chartDashboardBlocks(prefs.state.value.layout);
    const goal = before.find(block => block.kind === 'goals')!;
    const handle = blockElement(goal.id).querySelector<HTMLButtonElement>('[aria-label="Reorder Training goals"]')!;
    expect(host.querySelectorAll('[aria-label="Reorder Training goals"]')).toHaveLength(1);
    handle.focus();
    if (method === 'pointer') {
      handle.setPointerCapture = vi.fn();
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => blockElement(before[0]!.id) });
      drag(handle, 'pointerdown'); drag(handle, 'pointermove'); drag(handle, 'pointerup');
    } else {
      for (let i = 0; i < before.indexOf(goal); i++) {
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); await settle();
      }
    }
    await settle();
    expect(prefs.state.value.layout.blocks!.map(block => block.id)).toEqual([goal.id, ...before.filter(block => block !== goal).map(block => block.id)]);
    expect(document.activeElement).toBe(handle);
    for (const original of before.filter(block => ['comparison', 'goals', 'trends'].includes(block.kind))) {
      const card = blockElement(original.id);
      expect(card.querySelectorAll('[data-width-control]')).toHaveLength(1);
      card.querySelector<HTMLButtonElement>('[data-width-control]')!.click(); await settle();
      expect(blockElement(original.id).classList.contains('xl:col-span-3')).toBe(true);
      expect(prefs.state.value.layout.blocks!.find(block => block.id === original.id)!.width).toBe(1);
    }
    expect(prefs.state.value.custom.blocks).toEqual([]);
    expect(prefs.state.value.activityFilters).toEqual(filters);
    expect(save.mock.calls.every(([patch]) => Object.keys(patch).join() === 'layout.blocks')).toBe(true);
    const saved = JSON.parse(JSON.stringify(prefs.state.value));
    remote.value = normalizeInterfacePreferences(saved); await settle();
    expect(prefs.state.value.layout).toEqual(saved.layout);
  });
  it('uses the shared editor with a draft, saves mixed order and restores the default layout', async () => {
    const { prefs, save } = preferences();
    const open = mountEditor('charts'); await settle();
    button('Move 1. Training time down').click(); await settle();
    expect(prefs.state.value.layout.blocks).toBeUndefined();
    button('Cancel').click(); await settle();
    expect(save).not.toHaveBeenCalled();
    open.value = true; await settle();
    button('Move 1. Training time down').click(); await settle();
    button('Save').click(); await settle();
    expect(prefs.state.value.layout.blocks!.slice(0, 2).map(block => block.kind)).toEqual(['count', 'time']);
    expect(prefs.state.value.custom.blocks).toEqual([]);
    open.value = true; await settle();
    button('Restore default layout').click(); await settle();
    expect(prefs.state.value.layout.blocks![0]!.kind).toBe('count');
    button('Save').click(); await settle();
    expect(chartDashboardBlocks(prefs.state.value.layout).map(block => block.kind)).toEqual(['time', 'count', 'distance', 'timeChart', 'types', 'distanceChart', 'comparison', 'goals', 'trends']);
  }, 15000);
});

describe('Custom dashboard editing', () => {
  it('adds a selected block from the single persistent toolbar above the dialog actions', async () => {
    const { prefs } = preferences();
    const existing = createDashboardBlock('count');
    prefs.update({ 'custom.blocks': [existing] }, true); await settle();
    mountEditor(); await settle();
    expect(document.querySelectorAll('[data-add-block]')).toHaveLength(1);
    expect(document.querySelectorAll('[aria-label="Block type"]')).toHaveLength(1);
    expect(document.querySelector('.app-dialog-body [data-add-block]')).toBeNull();
    const select = document.querySelector<HTMLElement>('.app-dialog-footer-top [aria-label="Block type"]')!;
    select.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await settle();
    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(item => item.textContent?.trim() === 'Activity table')!;
    option.focus(); option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await settle();
    expect(document.querySelector('[aria-label="Block type"]')?.textContent).toContain('Activity table');
    document.querySelector<HTMLButtonElement>('.app-dialog-footer-top [data-add-block]')!.click(); await settle();
    const rows = [...document.querySelectorAll('[data-reorder-id]')];
    expect(rows).toHaveLength(2);
    expect(document.activeElement).toBe(rows[1]!.querySelector('input[type="text"]'));
    expect(prefs.state.value.custom.blocks).toEqual([existing]);
    button('Save').click(); await settle();
    expect(prefs.state.value.custom.blocks.map(block => block.kind)).toEqual(['count', 'table']);
  });
  it('restores focus to the persistent Add block button after removing the last draft block', async () => {
    const { prefs, save } = preferences();
    const original = createDashboardBlock('count');
    prefs.update({ 'custom.blocks': [original] }, true); await settle(); save.mockClear();
    mountEditor(); await settle();
    button('Remove 1. Activities').click(); await settle();
    expect(document.querySelectorAll('[data-reorder-id]')).toHaveLength(0);
    expect(document.activeElement).toBe(button('Add block'));
    expect(document.querySelectorAll('[data-add-block]')).toHaveLength(1);
    expect(prefs.state.value.custom.blocks).toEqual([original]);
    expect(save).not.toHaveBeenCalled();
    button('Add block').click(); await settle();
    expect(document.activeElement).toBe(document.querySelector('[data-reorder-id] input[type="text"]'));
  });
  it('starts empty, opens from Add block and restores focus after saving without touching global filters', async () => {
    const { prefs } = preferences();
    const controls = document.createElement('div'); controls.id = 'customFilters'; document.body.append(controls);
    app = createApp(ActivitiesCustom, { active: true }); app.mount(host); await settle();
    expect(host.textContent).toContain('Build your own dashboard');
    expect(controls.querySelectorAll('[role="combobox"]')).toHaveLength(0);
    const add = button('Add block'); add.focus(); add.click(); await settle();
    document.querySelector<HTMLButtonElement>('[role="dialog"] [data-add-block]')!.click(); await settle();
    button('Save').click(); await settle();
    expect(host.querySelectorAll('[data-dashboard-block]')).toHaveLength(1);
    expect(host.textContent).not.toContain('Build your own dashboard');
    await vi.waitFor(() => expect(document.activeElement).toBe(button('Edit dashboard')));
    expect(prefs.state.value.activityFilters).toEqual({ type: 'all', period: 12 });
    const edit = button('Edit dashboard'); edit.focus(); edit.click(); await settle();
    button('Cancel').click(); await settle();
    await vi.waitFor(() => expect(document.activeElement).toBe(edit));
  });
  it('adds duplicate blocks into a draft, configures them, and only saves blocks on confirmation', async () => {
    const { prefs, save } = preferences();
    const open = mountEditor(); await settle();
    button('Add block').click(); await settle();
    button('Add block').click(); await settle();
    expect(document.querySelectorAll('[data-reorder-id]')).toHaveLength(2);
    expect(prefs.state.value.custom.blocks).toEqual([]);
    expect(save).not.toHaveBeenCalled();
    const rows = [...document.querySelectorAll<HTMLElement>('[data-reorder-id]')];
    const title = rows[0]!.querySelector<HTMLInputElement>('input[type="text"]')!;
    input(title, 'Runs');
    const checkbox = (label: string) => {
      const element = [...rows[0]!.querySelectorAll<HTMLLabelElement>('label')].find(item => item.textContent?.trim() === label)!;
      return document.getElementById(element.htmlFor) as HTMLButtonElement;
    };
    const width = rows[0]!.querySelector<HTMLElement>('[aria-label="Summary width"]')!;
    await selectOption(width, '1/2');
    checkbox('Compact summary').click(); await settle();
    expect(rows[0]!.querySelectorAll('[role="combobox"]')).toHaveLength(1);
    button('Save').click(); await settle();
    expect(open.value).toBe(false);
    expect(Object.keys(save.mock.calls[0]![0])).toEqual(['custom.blocks']);
    expect(prefs.state.value.custom.blocks[0]).toMatchObject({ title: 'Runs', summaryWidth: 2, compact: true });
    expect(new Set(prefs.state.value.custom.blocks.map(block => block.id)).size).toBe(2);
    expect(prefs.state.value.activityFilters).toEqual({ type: 'all', period: 12 });
  });
  it('discards removal on Cancel and reorders with accessible move buttons', async () => {
    const { prefs } = preferences();
    const a = createDashboardBlock('count'), b = createDashboardBlock('count');
    prefs.update({ 'custom.blocks': [a, b] }, true); await settle();
    const open = mountEditor(); await settle();
    button('Remove 1. Activities').click(); await settle();
    button('Cancel').click(); await settle();
    expect(prefs.state.value.custom.blocks).toHaveLength(2);
    open.value = true; await settle();
    button('Move 1. Activities down').click(); await settle();
    button('Save').click(); await settle();
    expect(prefs.state.value.custom.blocks.map(block => block.id)).toEqual([b.id, a.id]);
  });
  it('supports pointer reordering and drops the entire sketch on account changes', async () => {
    const { prefs, uid } = preferences();
    const a = createDashboardBlock('count'), b = createDashboardBlock('table');
    prefs.update({ 'custom.blocks': [a, b] }, true); await settle();
    const open = mountEditor(); await settle();
    const handle = button('Drag 1. Activities to reorder; or use the move buttons');
    handle.setPointerCapture = vi.fn();
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => document.querySelector(`[data-reorder-id="${b.id}"]`) });
    for (const name of ['pointerdown', 'pointermove', 'pointerup']) {
      const event = new Event(name, { bubbles: true });
      Object.assign(event, { pointerId: 1, pointerType: 'touch', clientX: 5, clientY: 10 });
      handle.dispatchEvent(event);
    }
    await settle();
    expect([...document.querySelectorAll('[data-reorder-id]')].map(row => row.getAttribute('data-reorder-id'))).toEqual([b.id, a.id]);
    uid.value = 'other'; await settle();
    expect(open.value).toBe(false);
    expect(prefs.state.value.custom.blocks).toEqual([]);
  });
  it('edits columns and row count on a table without changing original table preferences', async () => {
    const { prefs } = preferences();
    prefs.update({ 'custom.blocks': [createDashboardBlock('table')] }, true); await settle();
    mountEditor(); await settle();
    const columnLabel = [...document.querySelectorAll<HTMLLabelElement>('fieldset label')].find(label => label.textContent?.trim() === 'Pace')!;
    const column = document.getElementById(columnLabel.htmlFor)!;
    column.click();
    const width = document.querySelector<HTMLElement>('[aria-label="Block width"]')!;
    expect(width.textContent).toContain('Full');
    await selectOption(width, '1/2');
    const sizeLabel = [...document.querySelectorAll<HTMLLabelElement>('label')].find(label => label.textContent?.trim() === 'Rows per page')!;
    const size = document.getElementById(sizeLabel.htmlFor)!;
    await selectOption(size, '50');
    button('Save').click(); await settle();
    expect(prefs.state.value.custom.blocks[0]!.columns).not.toContain('pace');
    expect(prefs.state.value.custom.blocks[0]!.pageSize).toBe('50');
    expect(prefs.state.value.custom.blocks[0]!.width).toBe(1);
    expect(prefs.state.value.table.pageSize).toBe('20');
    expect(prefs.state.value.table.columns).toContain('pace');
  });
});

describe('Independent dashboard instances', () => {
  it('tabs only sports in the selected period, keeps a single chart and isolates each block selection', async () => {
    preferences();
    const period = ref<4 | 'all'>(4);
    const activities = ref([
      { id: 1, type: 'Run', sport_type: 'Run', start_date: new Date().toISOString(), distance: 5000, moving_time: 1500 },
      { id: 2, type: 'Ride', sport_type: 'Ride', start_date: new Date().toISOString(), distance: 20000, moving_time: 3600 },
      { id: 3, type: 'Run', sport_type: 'TrailRun', start_date: new Date().toISOString(), distance: 1000, moving_time: 300 },
      { id: 4, type: 'Swim', sport_type: 'Swim', start_date: '2020-01-01T12:00:00Z', distance: 1500, moving_time: 1800 },
      { id: 5, type: 'Hike', sport_type: 'Hike', start_date: '2099-01-01T12:00:00Z', distance: 1000, moving_time: 300 },
      { id: 6, type: 'WeightTraining', start_date: new Date().toISOString(), distance: 0, moving_time: 1800 },
      { id: 7, type: 'Yoga', start_date: new Date().toISOString(), moving_time: 1800 },
    ] as ActivityModel[]);
    const blocks = [createDashboardBlock('distanceChart'), createDashboardBlock('distanceChart'), createDashboardBlock('distance')];
    app = createApp(defineComponent({ setup: () => () => h('div', blocks.map(block => h(DashboardBlock, { block, filters: { type: 'all', period: period.value }, activities: activities.value, active: false, dark: false }))) }));
    app.mount(host); await settle();
    const first = () => blockElement(blocks[0]!.id);
    const second = () => blockElement(blocks[1]!.id);
    const tabs = () => [...first().querySelectorAll<HTMLElement>('[role="tab"]')];
    const panel = () => first().querySelector<HTMLElement>('[role="tabpanel"]')!;
    expect(tabs().map(tab => tab.textContent)).toEqual(['Running', 'Cycling']);
    expect(blockElement(blocks[2]!.id).textContent).not.toMatch(/WeightTraining|Yoga/);
    expect(first().querySelectorAll('[role="tabpanel"]')).toHaveLength(1);
    expect(panel().textContent).toContain('Running');
    tabs()[1]!.focus(); await settle();
    expect(panel().textContent).toContain('Cycling');
    expect(second().querySelector('[role="tabpanel"]')?.textContent).toContain('Running');
    period.value = 'all'; await settle();
    expect(tabs().map(tab => tab.textContent)).toEqual(['Running', 'Cycling', 'Swimming']);
    expect(panel().textContent).toContain('Cycling');
    tabs()[2]!.focus(); await settle();
    panel().querySelector<HTMLButtonElement>('button[aria-label="View data: Swimming"]')!.click(); await settle();
    expect(document.body.textContent).toContain('1500 m');
    activities.value = activities.value.filter(row => row.type !== 'Swim'); await settle();
    expect(panel().textContent).toContain('Running');
    const ids = [...host.querySelectorAll('[id]')].map(node => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    activities.value = activities.value.filter(row => ['WeightTraining', 'Yoga'].includes(row.type)); await settle();
    expect(first().querySelectorAll('[role="tab"]')).toHaveLength(0);
    expect(first().textContent).toContain('No distance data in this period.');
    expect(blockElement(blocks[2]!.id).textContent).toContain('2 sports');
  });
  it('updates all summaries and ignores a legacy per-block override', async () => {
    preferences();
    const a = createDashboardBlock('count'), b = createDashboardBlock('count');
    Object.assign(b, { inheritFilters: false, filters: { type: 'Ride', period: 'all' } });
    const global = ref({ type: 'Run', period: 'all' as const });
    const activities = ['Run', 'Ride', 'Ride'].map((type, id) => ({ id, type, start_date: new Date().toISOString() })) as ActivityModel[];
    app = createApp(defineComponent({ setup: () => () => h('div', [a, b].map(block => h(DashboardBlock, { block, filters: global.value, activities, active: false, dark: false }))) }));
    app.mount(host); await settle();
    const count = (id: string) => host.querySelector(`[data-dashboard-block="${id}"] dd span`)?.textContent;
    expect(count(a.id)).toBe('1'); expect(count(b.id)).toBe('1');
    global.value = { type: 'all', period: 'all' }; await settle();
    expect(count(a.id)).toBe('3'); expect(count(b.id)).toBe('3');
    expect(host.querySelector(`[data-dashboard-block="${b.id}"]`)?.textContent).not.toContain('Custom filters: Ride');
  });
  it.each([false, true])('renders duplicate charts with unique headings and empty states (dark: %s)', async dark => {
    preferences();
    const blocks = [createDashboardBlock('distanceChart'), createDashboardBlock('distanceChart'), createDashboardBlock('types'), createDashboardBlock('types')];
    blocks[1]!.title = 'Running distance';
    app = createApp(defineComponent({ setup: () => () => h('div', blocks.map(block => h(DashboardBlock, { block, filters, activities: [], active: false, dark }))) }));
    app.mount(host); await settle();
    const ids = [...host.querySelectorAll('[id]')].map(node => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(host.textContent).toContain('Running distance');
    expect(host.textContent).toContain('No distance data in this period.');
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(2);
  });
  it('isolates table pagination and resets only the table whose filters changed', async () => {
    const { save } = preferences();
    const a = createDashboardBlock('table'), b = createDashboardBlock('table');
    const ownFilters = ref({ type: 'Run', period: 'all' as const });
    const activities = Array.from({ length: 25 }, (_, i) => ({ id: i, name: `Run ${i}`, type: 'Run', start_date: '2026-10-19T10:00:00Z', distance: 1000, moving_time: 300 })) as ActivityModel[];
    app = createApp(defineComponent({ setup: () => () => h('div', [h(DashboardBlock, { block: a, filters: ownFilters.value, activities, active: false, dark: false }), h(DashboardBlock, { block: b, filters: { type: 'Run', period: 'all' }, activities, active: false, dark: false })]) }));
    app.mount(host); await settle();
    const first = () => host.querySelector(`[data-dashboard-block="${a.id}"]`)!;
    const second = () => host.querySelector(`[data-dashboard-block="${b.id}"]`)!;
    first().querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click(); await settle();
    expect(first().textContent).toContain('21–25 of 25');
    expect(second().textContent).toContain('1–20 of 25');
    ownFilters.value = { type: 'all', period: 'all' }; await settle();
    expect(first().textContent).toContain('1–20 of 25');
    expect(save).not.toHaveBeenCalled();
    const ids = [...host.querySelectorAll('[id]')].map(node => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('renders two calendars without duplicate IDs or selection coupling', async () => {
    const activities = [{ id: 1, name: 'Run', type: 'Run', start_date: new Date().toISOString(), distance: 1000 }] as ActivityModel[];
    app = createApp(defineComponent({ setup: () => () => h('div', [h(ActivityCalendarPanel, { activities, embedded: true }), h(ActivityCalendarPanel, { activities: [], embedded: true })]) }));
    app.mount(host); await settle();
    const ids = [...host.querySelectorAll('[id]')].map(node => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    const calendars = [...host.querySelectorAll('.training-calendar-layout')];
    expect(calendars[0]!.querySelector('.day-details')?.textContent).toContain('1 activity');
    expect(calendars[1]!.querySelector('.day-details')?.textContent).toContain('0 activities');
    const heading = (index: number) => calendars[index]!.querySelector('.training-calendar .tracking-tight')?.textContent;
    const month = heading(1);
    expect(month).toBeTruthy();
    calendars[0]!.querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!.click(); await settle();
    expect(heading(1)).toBe(month);
    expect(heading(0)).not.toBe(month);
  });
});
