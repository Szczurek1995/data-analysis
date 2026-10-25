// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, type App } from 'vue';
import StickyTableScroll from '../../../app/components/shared/StickyTableScroll.vue';

let app: App | undefined;
let host: HTMLDivElement;
const resize = new Set<() => void>();
beforeEach(() => {
  resize.clear();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize.add(callback); }
    observe() {} unobserve() {} disconnect() {}
  });
  host = document.createElement('div'); document.body.append(host);
});
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 6; i++) await nextTick(); }
async function mount(overflow = true) {
  const clicked = vi.fn(), action = vi.fn();
  app = createApp({ render: () => h(StickyTableScroll, null, { default: () => h('table', [
    h('thead', h('tr', h('th', 'Date'))),
    h('tbody', h('tr', [h('td', { onClick: clicked }, '10/10/2026'), h('td', [h('button', { onClick: action }, 'Edit'), h('input'), h('a', { href: '#details' }, 'Details')])])),
  ]) }) });
  app.mount(host); await settle();
  const viewport = host.querySelector<HTMLElement>('.table-scroll-viewport')!;
  Object.defineProperties(viewport, { clientWidth: { value: 300 }, scrollWidth: { value: overflow ? 900 : 300 } });
  const captured = new Set<number>();
  viewport.setPointerCapture = vi.fn(id => { captured.add(id); });
  viewport.hasPointerCapture = vi.fn(id => captured.has(id));
  viewport.releasePointerCapture = vi.fn(id => { captured.delete(id); });
  resize.forEach(callback => callback()); await settle();
  const scrollbar = host.querySelector<HTMLElement>('[aria-label="Scroll table horizontally"]')!;
  const cell = viewport.querySelector<HTMLElement>('td')!;
  return { viewport, scrollbar, cell, clicked, action };
}
function pointer(target: Element, name: string, x: number, extra: Record<string, unknown> = {}) {
  const event = new Event(name, { bubbles: true, cancelable: true });
  Object.assign(event, { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: 10, ...extra });
  target.dispatchEvent(event);
  return event;
}

describe('Table drag scrolling', () => {
  it('drags horizontally, synchronizes the sticky scrollbar and header, and suppresses the resulting click', async () => {
    const { viewport, scrollbar, cell, clicked } = await mount();
    expect(viewport.classList.contains('cursor-grab')).toBe(true);
    pointer(cell, 'pointerdown', 200);
    pointer(cell, 'pointermove', 100); await settle();
    expect(viewport.scrollLeft).toBe(100);
    expect(scrollbar.scrollLeft).toBe(100);
    expect(host.querySelector('table[style]')?.getAttribute('style')).toContain('translateX(-100px)');
    expect(viewport.classList.contains('cursor-grabbing')).toBe(true);
    pointer(viewport, 'pointerup', 100); cell.click(); await settle();
    expect(clicked).not.toHaveBeenCalled();
    expect(viewport.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(viewport.classList.contains('cursor-grabbing')).toBe(false);
    cell.click(); expect(clicked).toHaveBeenCalledOnce();
  });
  it('keeps ordinary clicks and ignores tiny pointer movements', async () => {
    const { viewport, cell, clicked } = await mount();
    pointer(cell, 'pointerdown', 100); pointer(cell, 'pointermove', 103); pointer(cell, 'pointerup', 103); cell.click();
    expect(clicked).toHaveBeenCalledOnce();
    expect(viewport.scrollLeft).toBe(0);
    expect(viewport.setPointerCapture).not.toHaveBeenCalled();
  });
  it('leaves native touch scrolling and interactive controls untouched', async () => {
    const { viewport, cell, action } = await mount();
    pointer(cell, 'pointerdown', 200, { pointerType: 'touch' });
    pointer(cell, 'pointermove', 50, { pointerType: 'touch' });
    for (const element of viewport.querySelectorAll('button, input, a')) {
      pointer(element, 'pointerdown', 200); pointer(element, 'pointermove', 50); pointer(element, 'pointerup', 50);
    }
    viewport.querySelector<HTMLButtonElement>('button')!.click();
    expect(action).toHaveBeenCalledOnce();
    expect(viewport.scrollLeft).toBe(0);
    expect(viewport.setPointerCapture).not.toHaveBeenCalled();
  });
  it('retains scrollbar scrolling in both directions and clamps dragging to the table edges', async () => {
    const { viewport, scrollbar, cell } = await mount();
    scrollbar.scrollLeft = 150; scrollbar.dispatchEvent(new Event('scroll'));
    expect(viewport.scrollLeft).toBe(150);
    pointer(cell, 'pointerdown', 200); pointer(cell, 'pointermove', 400); pointer(viewport, 'pointerup', 400);
    expect(viewport.scrollLeft).toBe(0); expect(scrollbar.scrollLeft).toBe(0);
    pointer(cell, 'pointerdown', 1000); pointer(cell, 'pointermove', 0); pointer(viewport, 'pointerup', 0);
    expect(viewport.scrollLeft).toBe(600); expect(scrollbar.scrollLeft).toBe(600);
  });
  it.each(['pointercancel', 'lostpointercapture'])('stops dragging on %s', async name => {
    const { viewport, cell } = await mount();
    pointer(cell, 'pointerdown', 200); pointer(cell, 'pointermove', 100);
    pointer(viewport, name, 100); pointer(viewport, 'pointermove', 0); await settle();
    expect(viewport.scrollLeft).toBe(100);
    expect(viewport.classList.contains('cursor-grabbing')).toBe(false);
  });
  it('only intercepts unmodified left-button drags when the table overflows', async () => {
    const { viewport, cell } = await mount(false);
    pointer(cell, 'pointerdown', 200); pointer(cell, 'pointermove', 0);
    expect(viewport.classList.contains('cursor-grab')).toBe(false);
    expect(viewport.setPointerCapture).not.toHaveBeenCalled();
  });
  it('allows Shift-drag text selection and ignores secondary mouse buttons', async () => {
    const { viewport, cell } = await mount();
    for (const extra of [{ shiftKey: true }, { button: 2 }]) {
      pointer(cell, 'pointerdown', 200, extra); pointer(cell, 'pointermove', 0, extra);
    }
    expect(viewport.scrollLeft).toBe(0);
    expect(viewport.setPointerCapture).not.toHaveBeenCalled();
  });
});
