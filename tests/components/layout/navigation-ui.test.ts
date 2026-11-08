// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue';
import DefaultLayout from '../../../app/layouts/Default.vue';
import ResponsivePageActions from '../../../app/components/shared/ResponsivePageActions.vue';
import type { ActivityView } from '../../../shared/utils/activity-views';

vi.mock('../../../app/components/layout/ModeToggle.vue', () => ({ default: { render: () => h('button', { 'aria-label': 'Toggle theme' }, 'Theme') } }));
vi.mock('../../../app/components/layout/FirestoreStatus.vue', () => ({ default: { render: () => h('p', 'Connected') } }));
let app: App | undefined;
let host: HTMLDivElement;
let viewport = 1440;
const sidebarCollapsed = ref(false);
const preferences = ref({ tabs: { defaultView: 'table' as ActivityView, order: ['table', 'calendar', 'charts', 'custom'] as ActivityView[] } });
const canEdit = ref(true);
const saveError = ref('');
const retryPreferences = vi.fn();
const updatePreferences = vi.fn((patch: Record<string, ActivityView>) => {
  if (patch['tabs.defaultView']) preferences.value.tabs.defaultView = patch['tabs.defaultView'];
});
const route = reactive({ path: '/activities/charts', fullPath: '/activities/charts' });
const media = new Map<string, { matches: boolean; listeners: Set<(event: { matches: boolean }) => void> }>();
function resize(width: number) {
  viewport = width;
  for (const [query, item] of media) {
    item.matches = query.includes('max-width') ? viewport < 640 : viewport >= 1280;
    item.listeners.forEach(listener => listener({ matches: item.matches }));
  }
}
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
function button(label: string) {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].find(item => item.getAttribute('aria-label') === label || item.textContent?.trim() === label);
  if (!found) throw new Error(`Missing button ${label}`);
  return found;
}
async function chooseView(label: string) {
  const select = document.querySelector<HTMLElement>('[role="dialog"] [role="combobox"]')!;
  select.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await settle();
  const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const option = options.find(item => item.textContent?.trim() === label)!;
  option.focus();
  option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await settle();
}
beforeEach(() => {
  sidebarCollapsed.value = false;
  canEdit.value = true;
  saveError.value = '';
  updatePreferences.mockClear();
  retryPreferences.mockClear();
  preferences.value = { tabs: { defaultView: 'table', order: ['table', 'calendar', 'charts', 'custom'] } };
  viewport = 1440;
  route.path = route.fullPath = '/activities/charts';
  media.clear();
  vi.stubGlobal('useRoute', () => route);
  vi.stubGlobal('useInterfacePreferences', () => ({ state: preferences, canEdit, update: updatePreferences, error: saveError, loadError: ref(''), saving: ref(false), retry: retryPreferences }));
  vi.stubGlobal('useFirestoreData', () => ({ reloadInterfacePreferences: vi.fn() }));
  vi.stubGlobal('useState', (key: string) => {
    if (key !== 'sidebar-collapsed') throw new Error(`Unexpected state: ${key}`);
    return sidebarCollapsed;
  });
  vi.stubGlobal('useStrava', () => ({ logout: vi.fn().mockResolvedValue({ success: true }) }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (query: string) => {
    const item = { matches: query.includes('max-width') ? viewport < 640 : viewport >= 1280, listeners: new Set<(event: { matches: boolean }) => void>() };
    media.set(query, item);
    return { get matches() { return item.matches; }, media: query,
      addEventListener: (_name: string, callback: (event: { matches: boolean }) => void) => item.listeners.add(callback),
      removeEventListener: (_name: string, callback: (event: { matches: boolean }) => void) => item.listeners.delete(callback),
    };
  });
  host = document.createElement('div'); document.body.append(host);
});
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
function mount(content?: () => ReturnType<typeof h>[]) {
  app = createApp({ render: () => h(DefaultLayout, null, content ? { default: content } : undefined) });
  app.component('NuxtLink', defineComponent({ inheritAttrs: false, props: { to: String }, setup(props, { attrs, slots }) {
    return () => h('a', { ...attrs, href: props.to, onClick: (event: Event) => { event.preventDefault(); if (typeof attrs.onClick === 'function') attrs.onClick(event); } }, slots.default?.());
  } }));
  app.component('ClientOnly', defineComponent({ setup: (_props, { slots }) => () => slots.default?.() }));
  app.mount(host);
}
describe('Responsive navigation', () => {
  it('shows all settings subpages and highlights their parent in expanded and compact menus', async () => {
    route.path = route.fullPath = '/settings/ai'; mount(); await settle();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[aria-label="Main navigation"] [aria-label="Settings pages"] a')];
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/settings/personalization', '/settings/ai', '/settings/configuration']);
    expect(links.find(link => link.getAttribute('aria-current') === 'page')?.textContent?.trim()).toBe('AI');
    expect(document.querySelector('[aria-label="Main navigation"] a.settings-nav-active')?.getAttribute('href')).toBe('/settings');
    expect(document.querySelector('[aria-label="Compact navigation"] [aria-label="Settings pages"] a[aria-label="AI"]')?.getAttribute('aria-current')).toBe('page');
    route.path = route.fullPath = '/settings'; await settle();
    expect(links.find(link => link.getAttribute('aria-current') === 'page')?.textContent?.trim()).toBe('Personalization');
  });
  it('shows analysis subpages in both menus and highlights the logs route and parent section', async () => {
    route.path = route.fullPath = '/analysis/logs';
    mount(); await settle();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[aria-label="Main navigation"] [aria-label="Analysis pages"] a')];
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/analysis', '/analysis/logs']);
    expect(links.find(link => link.getAttribute('aria-current') === 'page')?.textContent?.trim()).toBe('Analysis logs');
    expect(document.querySelector('[aria-label="Main navigation"] a.analysis-nav-active')?.getAttribute('href')).toBe('/analysis');
    expect(document.querySelector('[aria-label="Compact navigation"] a[aria-label="Analysis logs"]')?.getAttribute('aria-current')).toBe('page');
    expect(document.querySelector('[aria-label="Compact navigation"] a[aria-label="Analysis"]')?.classList.contains('rail-active')).toBe(true);
    route.path = route.fullPath = '/analysis/logs/log-one'; await settle();
    expect(document.querySelector('[aria-label="Main navigation"] [aria-label="Analysis pages"] a[href="/analysis/logs"]')?.getAttribute('aria-current')).toBe('page');
    expect(document.querySelector('[aria-label="Compact navigation"] a[aria-label="Analysis logs"]')?.getAttribute('aria-current')).toBe('page');
  });
  it('opens analysis subpages from the phone menu and closes the overlay after selection', async () => {
    viewport = 390; mount(); await settle();
    button('Open menu').click(); await settle();
    const link = document.querySelector<HTMLAnchorElement>('[role="dialog"] [aria-label="Analysis pages"] a[href="/analysis/logs"]');
    expect(link?.textContent?.trim()).toBe('Analysis logs');
    link!.click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('keeps branding and copyright out of the mobile menu and places copyright in the page footer', async () => {
    viewport = 485; mount(); await settle();
    const footer = document.querySelector('footer')!;
    expect(footer.textContent).toContain(`${new Date().getFullYear()} Data Analysis Application`);
    expect(document.querySelector('[aria-label="Sidebar"] a[aria-label="Data Analysis Application"]')).not.toBeNull();
    button('Open menu').click(); await settle();
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.querySelector('a[aria-label="Data Analysis Application"]')).toBeNull();
    expect(dialog.querySelector('img')).toBeNull();
    expect(dialog.textContent).not.toContain('©');
    expect(dialog.querySelector('.app-dialog-footer')).toBeNull();
    expect(dialog.textContent).toContain('Disconnect Strava account');
    expect(footer.closest('[role="dialog"]')).toBeNull();
    button('Close').click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('places mobile page actions before the rightmost menu button and moves them back on desktop', async () => {
    viewport = 572;
    const sync = vi.fn(), refresh = vi.fn();
    const visible = ref(true);
    mount(() => [h('section', { 'data-page-toolbar': '' }, visible.value ? [h(ResponsivePageActions, null, { default: () => [
      h('button', { type: 'button', 'aria-label': 'Sync new activities', onClick: sync }, 'Sync'),
      h('button', { type: 'button', 'aria-label': 'Refresh older activities', onClick: refresh }, 'Refresh'),
    ] })] : [])]); await settle();
    const target = document.querySelector('#mobile-page-actions')!;
    const syncButton = button('Sync new activities'), refreshButton = button('Refresh older activities');
    expect([...target.querySelectorAll('button')]).toEqual([syncButton, refreshButton]);
    expect(target.parentElement?.lastElementChild).toBe(button('Open menu'));
    expect(document.querySelector('[data-page-toolbar]')?.querySelector('button')).toBeNull();
    syncButton.click(); refreshButton.click();
    expect(sync).toHaveBeenCalledOnce(); expect(refresh).toHaveBeenCalledOnce();
    resize(1000); await settle();
    expect(target.querySelector('button')).toBeNull();
    expect([...document.querySelectorAll('[data-page-toolbar] button')]).toEqual([syncButton, refreshButton]);
    resize(572); await settle();
    expect([...target.querySelectorAll('button')]).toEqual([syncButton, refreshButton]);
    visible.value = false; await settle();
    expect(target.querySelector('button')).toBeNull();
    button('Open menu').click(); await settle();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });
  it('retains ordered activity links after collapsing and on medium screens', async () => {
    mount(); await settle();
    button('Collapse menu').click(); await settle();
    const links = () => [...document.querySelectorAll<HTMLAnchorElement>('[aria-label="Compact navigation"] [aria-label="Activity views"] a')];
    expect(links().map(link => link.getAttribute('aria-label'))).toEqual(['Table', 'Calendar', 'Charts', 'Custom']);
    expect(links().map(link => link.getAttribute('href'))).toEqual(['/activities/table', '/activities/calendar', '/activities/charts', '/activities/custom']);
    expect(links().filter(link => link.getAttribute('aria-current') === 'page').map(link => link.title)).toEqual(['Charts']);
    preferences.value.tabs.order = ['charts', 'table', 'calendar', 'custom']; await settle();
    expect(links().map(link => link.title)).toEqual(['Charts', 'Table', 'Calendar', 'Custom']);
    route.path = route.fullPath = '/activities/calendar'; await settle();
    expect(links().filter(link => link.classList.contains('rail-active')).map(link => link.title)).toEqual(['Calendar']);
    resize(859); await settle();
    expect(links()).toHaveLength(4);
  });
  it('keeps the local default and exposes retry if saving fails after the editor closes', async () => {
    updatePreferences.mockImplementationOnce(patch => {
      preferences.value.tabs.defaultView = patch['tabs.defaultView']!;
      saveError.value = 'Not saved. Please retry.';
    });
    mount(); await settle();
    button('Change default activity view').click(); await settle();
    await chooseView('Calendar'); button('Save').click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(preferences.value.tabs.defaultView).toBe('calendar');
    expect(document.querySelector('[role="status"]')?.textContent).toContain('Not saved');
    button('Retry').click();
    expect(retryPreferences).toHaveBeenCalledOnce();
  });
  it('edits only the default view, updates navigation and restores focus', async () => {
    preferences.value.tabs.order = ['charts', 'table', 'calendar', 'custom'];
    mount(); await settle();
    const edit = button('Change default activity view');
    expect(edit.closest('a')).toBeNull();
    edit.focus(); edit.click(); await settle();
    expect(document.querySelector('[role="dialog"] [role="combobox"]')?.textContent).toContain('Table');
    expect(route.path).toBe('/activities/charts');
    await chooseView('Calendar');
    button('Save').click(); await settle();
    expect(updatePreferences).toHaveBeenCalledExactlyOnceWith({ 'tabs.defaultView': 'calendar' }, true);
    expect(preferences.value.tabs.order).toEqual(['charts', 'table', 'calendar', 'custom']);
    expect(document.querySelector('a.activity-nav-active')?.getAttribute('href')).toBe('/activities/calendar');
    expect(document.querySelector('a.activity-nav-active')?.textContent).toContain('(Calendar)');
    expect(route.path).toBe('/activities/charts');
    await vi.waitFor(() => expect(document.activeElement).toBe(edit));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('discards the draft on Cancel and Escape and starts each edit with the current default', async () => {
    mount(); await settle();
    button('Change default activity view').click(); await settle();
    await chooseView('Charts'); button('Cancel').click(); await settle();
    expect(updatePreferences).not.toHaveBeenCalled();
    button('Change default activity view').click(); await settle();
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain('Table');
    await chooseView('Calendar');
    document.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await settle();
    expect(updatePreferences).not.toHaveBeenCalled();
    expect(preferences.value.tabs.defaultView).toBe('table');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('keeps the mobile menu open after editing and restores focus to its pencil', async () => {
    viewport = 390; mount(); await settle();
    button('Open menu').click(); await settle();
    const edit = document.querySelector<HTMLButtonElement>('[role="dialog"] button[aria-label="Change default activity view"]')!;
    edit.focus(); edit.click(); await settle();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(2);
    await chooseView('Charts'); button('Save').click(); await settle();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Navigation menu');
    await vi.waitFor(() => expect(document.activeElement).toBe(edit));
    expect(route.path).toBe('/activities/charts');
  });
  it('disables editing until preferences are available and closes a draft when editing becomes unavailable', async () => {
    canEdit.value = false; mount(); await settle();
    expect(button('Change default activity view').disabled).toBe(true);
    canEdit.value = true; await settle();
    button('Change default activity view').click(); await settle();
    canEdit.value = false; await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(updatePreferences).not.toHaveBeenCalled();
  });
  it('shows the current default view below Activities and updates it when preferences change', async () => {
    mount(); await settle();
    const activityLink = () => document.querySelector('[aria-label="Main navigation"] a.activity-nav-active')!;
    expect(activityLink().textContent).toContain('(Table)');
    preferences.value.tabs.defaultView = 'charts'; await settle();
    expect(activityLink().textContent).toContain('(Charts)');
    expect(activityLink().getAttribute('href')).toBe('/activities/charts');
  });
  it('keeps the activity submenu in sync with the tab order and highlights only the current view', async () => {
    mount(); await settle();
    const submenu = () => document.querySelector('[aria-label="Main navigation"] [aria-label="Activity views"]')!;
    const links = () => [...submenu().querySelectorAll('a')];
    expect(links().map(link => link.textContent?.trim())).toEqual(['Table', 'Calendar', 'Charts', 'Custom']);
    preferences.value.tabs.order = ['charts', 'table', 'calendar', 'custom']; await settle();
    expect(links().map(link => link.getAttribute('href'))).toEqual(['/activities/charts', '/activities/table', '/activities/calendar', '/activities/custom']);
    expect(links().filter(link => link.getAttribute('aria-current') === 'page').map(link => link.textContent?.trim())).toEqual(['Charts']);
    route.path = route.fullPath = '/activities/calendar'; await settle();
    expect(links().filter(link => link.getAttribute('aria-current') === 'page').map(link => link.textContent?.trim())).toEqual(['Calendar']);
  });
  it('includes ordered submenu links in the mobile menu and closes it after selection', async () => {
    viewport = 390;
    preferences.value.tabs.order = ['charts', 'table', 'calendar', 'custom'];
    mount(); await settle();
    button('Open menu').click(); await settle();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[role="dialog"] [aria-label="Activity views"] a')];
    expect(links.map(link => link.textContent?.trim())).toEqual(['Charts', 'Table', 'Calendar', 'Custom']);
    links[1]!.click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('links Activities and logos directly to the default tab and reacts to preference changes', async () => {
    mount(); await settle();
    const activityLinks = () => [...document.querySelectorAll<HTMLAnchorElement>('a')].filter(link =>
      link.getAttribute('aria-label') === 'Data Analysis Application'
      || link.getAttribute('aria-label') === 'Activities'
      || link.classList.contains('activity-nav-active'));
    expect(activityLinks()).toHaveLength(5);
    expect(activityLinks().every(link => link.getAttribute('href') === '/activities/table')).toBe(true);
    for (const view of ['charts', 'calendar', 'custom'] as const) {
      preferences.value.tabs.defaultView = view; await settle();
      expect(activityLinks().every(link => link.getAttribute('href') === `/activities/${view}`)).toBe(true);
      expect(document.querySelector('a[aria-label="Activities"]')?.getAttribute('aria-current')).toBe('page');
      expect(route.path).toBe('/activities/charts');
    }
  });
  it('uses the configured default tab in the phone menu', async () => {
    viewport = 390;
    preferences.value.tabs.defaultView = 'charts';
    mount(); await settle();
    button('Open menu').click(); await settle();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[role="dialog"] a')]
      .filter(link => link.classList.contains('activity-nav-active') || link.getAttribute('aria-label') === 'Data Analysis Application');
    expect(links).toHaveLength(1);
    expect(links.every(link => link.getAttribute('href') === '/activities/charts')).toBe(true);
  });
  it('starts expanded on desktop and shares collapse state with the content area', async () => {
    mount(); await settle();
    expect(sidebarCollapsed.value).toBe(false);
    expect(document.querySelector('main')?.classList.contains('xl:ml-64')).toBe(true);
    button('Collapse menu').click(); await settle();
    expect(sidebarCollapsed.value).toBe(true);
    expect(document.querySelector('main')?.classList.contains('xl:ml-64')).toBe(false);
    expect(document.activeElement).toBe(button('Expand menu'));
    button('Expand menu').click(); await settle();
    expect(sidebarCollapsed.value).toBe(false);
    expect(document.activeElement).toBe(button('Collapse menu'));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it('opens the full menu from the compact rail on medium screens and closes it after navigation', async () => {
    viewport = 859; mount(); await settle();
    const activities = document.querySelector('[aria-label="Compact navigation"] a[aria-label="Activities"]');
    expect(activities?.getAttribute('aria-current')).toBe('page');
    expect(activities?.getAttribute('title')).toBe('Activities');
    button('Open full menu').click(); await settle();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Disconnect Strava account');
    (document.querySelector('[role="dialog"] a[href="/settings"]') as HTMLAnchorElement).click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(sidebarCollapsed.value).toBe(false);
  });
  it('keeps the phone menu available and closes an overlay when returning to desktop', async () => {
    viewport = 390; mount(); await settle();
    button('Open menu').click(); await settle();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    button('Close').click(); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    button('Open full menu').click(); await settle();
    resize(1440); await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(sidebarCollapsed.value).toBe(false);
  });
});
