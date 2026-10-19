// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue';
import DefaultLayout from '../../app/layouts/default.vue';

vi.mock('../../app/components/ModeToggle.vue', () => ({ default: { render: () => h('button', { 'aria-label': 'Toggle theme' }, 'Theme') } }));
vi.mock('../../app/components/FirestoreStatus.vue', () => ({ default: { render: () => h('p', 'Connected') } }));
let app: App | undefined;
let host: HTMLDivElement;
let viewport = 1440;
const sidebarCollapsed = ref(false);
const route = reactive({ path: '/activities/charts', fullPath: '/activities/charts' });
const media = new Map<string, { matches: boolean; listeners: Set<(event: { matches: boolean }) => void> }>();
function resize(width: number) {
  viewport = width;
  for (const item of media.values()) {
    item.matches = viewport >= 1280;
    item.listeners.forEach(listener => listener({ matches: item.matches }));
  }
}
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
function button(label: string) {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].find(item => item.getAttribute('aria-label') === label || item.textContent?.trim() === label);
  if (!found) throw new Error(`Missing button ${label}`);
  return found;
}
beforeEach(() => {
  sidebarCollapsed.value = false;
  viewport = 1440;
  route.path = route.fullPath = '/activities/charts';
  media.clear();
  vi.stubGlobal('useRoute', () => route);
  vi.stubGlobal('useState', (key: string) => {
    if (key !== 'sidebar-collapsed') throw new Error(`Unexpected state: ${key}`);
    return sidebarCollapsed;
  });
  vi.stubGlobal('useStrava', () => ({ logout: vi.fn().mockResolvedValue({ success: true }) }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (query: string) => {
    const item = { matches: viewport >= 1280, listeners: new Set<(event: { matches: boolean }) => void>() };
    media.set(query, item);
    return { get matches() { return item.matches; }, media: query,
      addEventListener: (_name: string, callback: (event: { matches: boolean }) => void) => item.listeners.add(callback),
      removeEventListener: (_name: string, callback: (event: { matches: boolean }) => void) => item.listeners.delete(callback),
    };
  });
  host = document.createElement('div'); document.body.append(host);
});
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
function mount() {
  app = createApp(DefaultLayout);
  app.component('NuxtLink', defineComponent({ inheritAttrs: false, props: { to: String }, setup(props, { attrs, slots }) {
    return () => h('a', { ...attrs, href: props.to, onClick: (event: Event) => { event.preventDefault(); if (typeof attrs.onClick === 'function') attrs.onClick(event); } }, slots.default?.());
  } }));
  app.component('ClientOnly', defineComponent({ setup: (_props, { slots }) => () => slots.default?.() }));
  app.mount(host);
}
describe('Responsive navigation', () => {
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
