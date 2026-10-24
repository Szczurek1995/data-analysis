// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { useDashboardMasonry } from '../../app/composables/useDashboardMasonry';

let app: App | undefined;
let wide = true, frameId = 0;
const frames = new Map<number, FrameRequestCallback>();
const listeners = new Set<(event: { matches: boolean }) => void>();
const observers: Observer[] = [];
class Observer {
  targets = new Set<Element>();
  constructor(public callback: ResizeObserverCallback) { observers.push(this); }
  observe(element: Element) { this.targets.add(element); }
  unobserve(element: Element) { this.targets.delete(element); }
  disconnect() { this.targets.clear(); }
  resize(element: Element, width = 900) {
    this.callback([{ target: element, contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}
beforeEach(() => {
  wide = true; frames.clear(); listeners.clear(); observers.length = 0;
  vi.stubGlobal('matchMedia', () => ({ get matches() { return wide; }, addEventListener: (_event: string, callback: (event: { matches: boolean }) => void) => listeners.add(callback), removeEventListener: (_event: string, callback: (event: { matches: boolean }) => void) => listeners.delete(callback) }));
  vi.stubGlobal('ResizeObserver', Observer);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: 900, height: 250 } as DOMRect));
});
afterEach(() => { app?.unmount(); app = undefined; document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 5; i++) await nextTick(); }
async function flushFrame() {
  const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(0)); await settle();
}
async function mount() {
  const active = ref(true), items = ref(['a', 'b']);
  const grid = ref<HTMLElement | null>(null);
  let masonry!: ReturnType<typeof useDashboardMasonry>;
  app = createApp(defineComponent({ setup() {
    masonry = useDashboardMasonry({ grid, active: () => active.value, items: () => items.value });
    return () => h('div', { ref: grid, style: { columnGap: '20px' } }, items.value.map(id => h('div', { key: id, 'data-dashboard-block': id }, id)));
  } }));
  const host = document.createElement('div'); document.body.append(host); app.mount(host);
  await settle(); await flushFrame();
  return { active, items, grid, masonry };
}

describe('Dashboard masonry lifecycle', () => {
  it('reconnects after hiding or switching to mobile without replacing the cards, and cancels late callbacks', async () => {
    const { active, grid, masonry } = await mount();
    const first = grid.value!.firstElementChild!;
    expect(masonry.ready.value).toBe(true);
    expect(observers[0]!.targets.size).toBe(3);
    observers[0]!.resize(first);
    expect(frames.size).toBe(1);
    active.value = false; await settle();
    expect(frames.size).toBe(0);
    expect(observers[0]!.targets.size).toBe(0);
    expect(masonry.ready.value).toBe(false);
    active.value = true; await settle(); await flushFrame();
    expect(masonry.ready.value).toBe(true);
    wide = false; listeners.forEach(callback => callback({ matches: wide })); await settle();
    expect(masonry.ready.value).toBe(false);
    expect(observers.at(-1)!.targets.size).toBe(0);
    wide = true; listeners.forEach(callback => callback({ matches: wide })); await settle(); await flushFrame();
    expect(masonry.ready.value).toBe(true);
    expect(grid.value!.firstElementChild).toBe(first);
    const last = observers.at(-1)!;
    app!.unmount(); app = undefined;
    last.resize(first);
    expect(last.targets.size).toBe(0);
    expect(frames.size).toBe(0);
  });
  it('updates observed cards and ignores container height changes to avoid resize feedback loops', async () => {
    const { items, grid } = await mount();
    const observer = observers[0]!, removed = grid.value!.firstElementChild!;
    observer.resize(grid.value!); await flushFrame();
    observer.resize(grid.value!);
    expect(frames.size).toBe(0);
    items.value = ['b', 'c']; await settle(); await flushFrame();
    expect(observer.targets.has(removed)).toBe(false);
    expect(observer.targets.size).toBe(3);
    const added = grid.value!.lastElementChild!;
    expect(observer.targets.has(added)).toBe(true);
    observer.resize(added);
    expect(frames.size).toBe(1);
  });
});
