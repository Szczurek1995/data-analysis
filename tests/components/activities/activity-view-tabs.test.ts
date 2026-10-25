// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { createMemoryHistory, createRouter, RouterLink } from 'vue-router';
import ActivityViewTabs from '../../../app/components/activities/ActivityViewTabs.vue';
import { activityViewFromPath, activityViewPaths } from '../../../shared/utils/activity-views';
import { applyPreferencePatch, normalizeInterfacePreferences, type PreferencePatch } from '../../../app/utils/preferences/interface-preferences';
import { createInterfacePreferencesController } from '../../../app/utils/preferences/interface-preferences-controller';

let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
async function mountTabs() {
  let server = normalizeInterfacePreferences(null);
  const remote = ref(server);
  const loaded = ref(true);
  const save = vi.fn(async (patch: PreferencePatch) => { server = applyPreferencePatch(server, patch); return server; });
  const prefs = createInterfacePreferencesController({ uid: ref('account'), remote, loaded, loadError: ref(''), save });
  vi.stubGlobal('useInterfacePreferences', () => prefs);
  const router = createRouter({ history: createMemoryHistory(), routes: Object.values(activityViewPaths).map(path => ({ path, component: { render: () => null } })) });
  await router.push(activityViewPaths.table);
  const host = document.createElement('div'); document.body.append(host);
  app = createApp(defineComponent({ setup: () => () => h(ActivityViewTabs, { activeView: activityViewFromPath(router.currentRoute.value.path) }) }));
  app.component('NuxtLink', RouterLink); app.use(router); app.mount(host); await settle();
  return { prefs, remote, loaded, save, router };
}
function tab(id: string) { return document.querySelector<HTMLAnchorElement>(`[data-activity-tab="${id}"]`)!; }
function order() { return [...document.querySelectorAll('[data-activity-tab]')].map(element => element.getAttribute('data-activity-tab')); }
function pointer(element: HTMLElement, name: string, x = 100) {
  const event = new Event(name, { bubbles: true });
  Object.assign(event, { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: 30 });
  element.dispatchEvent(event);
}
function pointAt(element: Element) { Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => element }); }

describe('Activity tab reordering', () => {
  it('saves dragging without navigating or changing the default view or other preferences', async () => {
    const { prefs, save, router } = await mountTabs();
    prefs.update({ 'tabs.defaultView': 'charts' }, true); await settle(); save.mockClear();
    const layout = prefs.state.value.layout;
    const source = tab('calendar'); source.focus(); source.setPointerCapture = vi.fn(); pointAt(tab('table'));
    pointer(source, 'pointerdown'); pointer(source, 'pointermove', 160); pointer(source, 'pointerup', 160); source.click(); await settle();
    expect(order()).toEqual(['calendar', 'table', 'charts', 'custom']);
    expect(prefs.state.value.tabs.defaultView).toBe('charts');
    expect(prefs.state.value.layout).toEqual(layout);
    expect(save).toHaveBeenCalledWith({ 'tabs.order': ['calendar', 'table', 'charts', 'custom'] });
    expect(router.currentRoute.value.path).toBe(activityViewPaths.table);
    expect(document.activeElement).toBe(source);
    expect(tab('table').getAttribute('aria-current')).toBe('page');
  });
  it('keeps ordinary clicks and small pointer movements as navigation', async () => {
    const { save, router } = await mountTabs();
    const source = tab('calendar'); source.setPointerCapture = vi.fn();
    pointer(source, 'pointerdown'); pointer(source, 'pointermove', 103); pointer(source, 'pointerup', 103); source.click(); await settle();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(activityViewPaths.calendar));
    expect(save).not.toHaveBeenCalled();
    expect(source.setPointerCapture).not.toHaveBeenCalled();
    expect(order()).toEqual(['table', 'calendar', 'charts', 'custom']);
  });
  it.each(['pointercancel', 'escape', 'outside'])('does not save or navigate after cancelling by %s', async reason => {
    const { save, router } = await mountTabs();
    const source = tab('calendar'); source.setPointerCapture = vi.fn(); pointAt(tab('table'));
    pointer(source, 'pointerdown'); pointer(source, 'pointermove', 160);
    if (reason === 'pointercancel') pointer(source, 'pointercancel', 160);
    else if (reason === 'escape') source.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    else { pointAt(document.body); pointer(source, 'pointermove', 180); }
    pointer(source, 'pointerup', 180); source.click(); await settle();
    expect(order()).toEqual(['table', 'calendar', 'charts', 'custom']);
    expect(save).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe(activityViewPaths.table);
  });
  it('supports keyboard reordering while preserving focus and the current route', async () => {
    const { prefs, router } = await mountTabs();
    const source = tab('charts'); source.focus();
    source.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, shiftKey: true, bubbles: true })); await settle();
    expect(prefs.state.value.tabs.order).toEqual(['table', 'charts', 'calendar', 'custom']);
    expect(document.activeElement).toBe(source);
    expect(router.currentRoute.value.path).toBe(activityViewPaths.table);
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('position 2 of 4');
  });
  it('restores remote order without saving it again', async () => {
    const { remote, save } = await mountTabs();
    remote.value = applyPreferencePatch(remote.value, { 'tabs.order': ['charts', 'calendar', 'table'] }); await settle();
    expect(order()).toEqual(['charts', 'calendar', 'table', 'custom']);
    expect(save).not.toHaveBeenCalled();
  });
});
