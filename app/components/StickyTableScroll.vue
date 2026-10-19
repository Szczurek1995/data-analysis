<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useMutationObserver, useResizeObserver } from '@vueuse/core';

const viewport = ref<HTMLElement | null>(null);
const scrollbar = ref<HTMLElement | null>(null);
const stickyHeaderTable = ref<HTMLTableElement | null>(null);
const contentWidth = ref(0);
const viewportWidth = ref(0);
const headerHeight = ref(0);
const scrollLeft = ref(0);
const overflowing = computed(() => contentWidth.value > viewportWidth.value);

function syncScroll(source: HTMLElement | null, target: HTMLElement | null) {
  if (!source) return;
  scrollLeft.value = source.scrollLeft;
  if (target && Math.abs(source.scrollLeft - target.scrollLeft) > 0.5) {
    target.scrollLeft = source.scrollLeft;
  }
}

function updateHeader() {
  const table = viewport.value?.querySelector('table');
  const header = table?.tHead;
  const target = stickyHeaderTable.value;
  if (!table || !header || !target) {
    headerHeight.value = 0;
    target?.replaceChildren();
    return;
  }

  // Keep the original semantic header in its table. This inert visual copy
  // sits outside horizontal overflow so vertical sticking is handled by CSS.
  const copy = header.cloneNode(true) as HTMLTableSectionElement;
  const cells = header.querySelectorAll('th, td');
  copy.querySelectorAll<HTMLElement>('th, td').forEach((cell, index) => {
    const width = cells[index]!.getBoundingClientRect().width;
    cell.style.width = `${width}px`;
    cell.style.minWidth = `${width}px`;
    cell.style.maxWidth = `${width}px`;
  });
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
  target.className = table.className;
  target.style.width = `${table.getBoundingClientRect().width}px`;
  target.style.tableLayout = 'fixed';
  target.replaceChildren(copy);
  headerHeight.value = header.getBoundingClientRect().height;
}

async function measure() {
  contentWidth.value = viewport.value?.scrollWidth ?? 0;
  viewportWidth.value = viewport.value?.clientWidth ?? 0;
  updateHeader();
  await nextTick();
  syncScroll(viewport.value, scrollbar.value);
}

useResizeObserver(viewport, measure);
useResizeObserver(() => viewport.value?.firstElementChild as HTMLElement | undefined, measure);
useMutationObserver(() => viewport.value?.querySelector('thead'), updateHeader, {
  childList: true, subtree: true, characterData: true, attributes: true,
});
</script>

<template>
  <div class="relative min-w-0">
    <div
      aria-hidden="true" inert class="sticky top-0 z-20 pointer-events-none"
      :style="{ height: `${headerHeight}px`, marginBottom: `-${headerHeight}px` }">
      <div class="overflow-hidden">
        <table ref="stickyHeaderTable" :style="{ transform: `translateX(-${scrollLeft}px)` }" />
      </div>
    </div>
    <div ref="viewport" class="table-scroll-viewport min-w-full overflow-x-auto" @scroll="syncScroll(viewport, scrollbar)">
      <slot />
    </div>
    <div
      v-show="overflowing" ref="scrollbar" tabindex="0" role="region" aria-label="Scroll table horizontally"
      class="sticky bottom-0 z-10 h-3 overflow-x-auto overflow-y-hidden bg-card focus-visible:outline-2 focus-visible:outline-primary"
      @scroll="syncScroll(scrollbar, viewport)">
      <div class="h-px" :style="{ width: `${contentWidth}px` }" />
    </div>
  </div>
</template>

<style scoped>
/* The synchronized sticky scrollbar is the table's visible scroll control. */
.table-scroll-viewport {
  scrollbar-width: none;
}

.table-scroll-viewport::-webkit-scrollbar {
  display: none;
}

:deep(thead) {
  background: hsl(var(--card));
  box-shadow: 0 1px 0 hsl(var(--border));
}
</style>
