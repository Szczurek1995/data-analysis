import { onScopeDispose, ref, watch, type Ref } from 'vue';
import { useMediaQuery } from '@vueuse/core';

/** Measure natural card heights; CSS Grid places the resulting spans into free space. */
export function useDashboardMasonry(options: {
  grid: Ref<HTMLElement | null>;
  active: () => boolean;
  items: () => string[];
}) {
  const desktop = useMediaQuery('(min-width: 80rem)');
  const ready = ref(false);
  let observer: ResizeObserver | undefined;
  let root: HTMLElement | null = null;
  const observed = new Set<HTMLElement>();
  let width = 0;
  let frame: number | undefined;
  let disposed = false;

  function cancelFrame() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  function disconnect() {
    cancelFrame();
    observer?.disconnect();
    observer = undefined;
    observed.clear();
    root = null;
    width = 0;
  }
  function measure() {
    if (!root || !options.active() || !desktop.value || !root.getBoundingClientRect().width || !observed.size) return;
    const sizes = [...observed].map(element => ({ element, height: element.getBoundingClientRect().height }));
    if (sizes.some(item => item.height <= 0)) return;
    const gap = Number.parseFloat(getComputedStyle(root).columnGap) || 0;
    // One-pixel tracks keep the actual gutter consistent even with mixed card heights.
    for (const { element, height } of sizes) element.style.setProperty('--dashboard-row-span', String(Math.ceil(height + gap)));
    ready.value = true;
  }
  function schedule() {
    if (disposed || !root || frame !== undefined) return;
    frame = requestAnimationFrame(() => { frame = undefined; measure(); });
  }
  function sync() {
    ready.value = false;
    const element = options.grid.value;
    if (!element || !options.active() || !desktop.value || typeof ResizeObserver === 'undefined') { disconnect(); return; }
    if (root !== element) {
      disconnect();
      root = element;
      observer = new ResizeObserver(entries => {
        const changed = entries.some(entry => {
          if (entry.target !== root) return true;
          if (entry.contentRect.width === width) return false;
          width = entry.contentRect.width;
          return true;
        });
        if (changed) schedule();
      });
      observer.observe(element);
    }
    const cards = new Set([...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.hasAttribute('data-dashboard-block')));
    for (const card of observed) {
      if (!cards.has(card)) { observer?.unobserve(card); observed.delete(card); }
    }
    for (const card of cards) {
      if (!observed.has(card)) { observed.add(card); observer?.observe(card); }
    }
    schedule();
  }
  watch([options.grid, options.active, options.items, desktop], sync, { flush: 'post' });
  onScopeDispose(() => { disposed = true; disconnect(); });
  return { ready };
}
