// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, type App } from 'vue';
import { renderToString } from '@vue/server-renderer';
import ResponsivePageActions from '../../../app/components/shared/ResponsivePageActions.vue';

let app: App | undefined;
afterEach(() => { app?.unmount(); app = undefined; document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }

describe('Responsive page action hydration', () => {
  it.each([485, 1000])('renders each action exactly once after server rendering and hydration at %spx', async width => {
    let viewport = 1000;
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width') && viewport < 640, media: query, addEventListener() {}, removeEventListener() {} }));
    const clicked = vi.fn();
    const Page = defineComponent({ setup: () => () => h('div', [
      h('header', [h('div', { id: 'mobile-page-actions' }), h('button', 'Open menu')]),
      h('main', { 'data-page-actions-source': '' }, [h(ResponsivePageActions, null, { default: () => [
        h('button', { 'data-sync': '', onClick: clicked }, 'Sync new activities'),
        h('button', { 'data-refresh': '' }, 'Refresh older activities'),
      ] })]),
    ]) });
    const html = await renderToString(createSSRApp(Page));
    const host = document.createElement('div'); host.innerHTML = html; document.body.append(host);
    viewport = width;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    app = createSSRApp(Page); app.mount(host); await settle();
    expect(document.querySelectorAll('[data-sync]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-refresh]')).toHaveLength(1);
    const target = width < 640 ? '#mobile-page-actions' : '[data-page-actions-source]';
    expect(document.querySelectorAll(`${target} button`)).toHaveLength(2);
    document.querySelector<HTMLButtonElement>('[data-sync]')!.click();
    expect(clicked).toHaveBeenCalledOnce();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
