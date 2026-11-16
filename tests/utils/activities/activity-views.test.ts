import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router';
import { activityReturnTo, activityViewFromPath, activityViewPaths, isActivityPath } from '../../../shared/utils/activity-views';

vi.mock('@tailwindcss/vite', () => ({ default: () => [] }));
let pages: Array<{ name?: string; path: string; file?: string }>;
beforeAll(async () => {
  vi.stubGlobal('defineNuxtConfig', (config: unknown) => config);
  const config = (await import('../../../nuxt.config')).default;
  pages = [
    { name: 'index', path: '/', file: '/app/pages/index.vue' },
    { name: 'analysis', path: '/analysis', file: '/app/pages/analysis.vue' },
    { name: 'settings', path: '/settings', file: '/app/pages/settings.vue' },
  ];
  const extend = config.hooks?.['pages:extend'];
  if (typeof extend !== 'function') throw new Error('Missing page registration hook');
  await extend(pages);
});
afterAll(() => vi.unstubAllGlobals());

describe('Activity view routes', () => {
  it('registers independent routes reusing the activity page source', () => {
    for (const path of Object.values(activityViewPaths)) {
      expect(pages.find(page => page.path === path)).toMatchObject({ file: '/app/pages/index.vue' });
    }
    expect(new Set(pages.map(page => page.name)).size).toBe(pages.length);
  });
  it.each(Object.entries(activityViewPaths))('opens and refreshes %s directly', async (view, path) => {
    const component = {};
    const router = createRouter({ history: createMemoryHistory(), routes: pages.map(page => ({ path: page.path, name: page.name, component })) });
    await router.push(path);
    expect(activityViewFromPath(router.currentRoute.value.path)).toBe(view);
    expect(router.currentRoute.value.matched).toHaveLength(1);
    expect(isActivityPath(path)).toBe(true);
  });
  it('switches views with browser history instead of treating them as duplicate alias navigation', async () => {
    const component = {};
    const routes: RouteRecordRaw[] = pages.map(page => ({ path: page.path, name: page.name, component }));
    const router = createRouter({ history: createMemoryHistory(), routes });
    for (const path of Object.values(activityViewPaths)) {
      expect(await router.push(path)).toBeUndefined();
      expect(router.currentRoute.value.path).toBe(path);
    }
    const navigate = (back: boolean) => new Promise<void>(resolve => {
      const stop = router.afterEach(() => { stop(); resolve(); });
      if (back) router.back(); else router.forward();
    });
    await navigate(true);
    expect(router.currentRoute.value.path).toBe('/activities/charts');
    await navigate(true);
    expect(router.currentRoute.value.path).toBe('/activities/calendar');
    await navigate(true);
    expect(router.currentRoute.value.path).toBe('/activities/table');
    await navigate(false);
    expect(router.currentRoute.value.path).toBe('/activities/calendar');
  });
  it('keeps home as the table and leaves unknown paths unmatched', () => {
    expect(activityViewFromPath('/')).toBe('table');
    expect(isActivityPath('/')).toBe(true);
    expect(pages.some(page => page.path === '/activities/unknown')).toBe(false);
  });
  it.each([undefined, ['/activities/charts', '/activities/calendar'], '//evil.example', 'https://evil.example', '/login', '/activities/calendar?month=10'])('rejects an invalid login return destination %j', value => {
    expect(activityReturnTo(value)).toBe('/');
  });
});
