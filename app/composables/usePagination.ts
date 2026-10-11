import { computed, ref, watch, type Ref } from "vue";

export const PAGE_SIZES = [20, 50, 75, 100] as const;

export function usePagination<T>(items: Ref<T[]>) {
  const pageSize = ref("20");
  const currentPage = ref(1);
  const perPage = computed(() => Number(pageSize.value));
  const totalPages = computed(() => Math.max(1, Math.ceil(items.value.length / perPage.value)));
  const startIndex = computed(() => (currentPage.value - 1) * perPage.value);
  const pageItems = computed(() => items.value.slice(startIndex.value, startIndex.value + perPage.value));
  const rangeStart = computed(() => items.value.length ? startIndex.value + 1 : 0);
  const rangeEnd = computed(() => Math.min(startIndex.value + perPage.value, items.value.length));

  watch(pageSize, () => { currentPage.value = 1; }, { flush: "sync" });
  watch(totalPages, (count) => { currentPage.value = Math.min(currentPage.value, count); }, { flush: "sync" });

  function goToPage(page: number) {
    currentPage.value = Math.max(1, Math.min(Math.trunc(page), totalPages.value));
  }

  return { pageSize, currentPage, totalPages, pageItems, rangeStart, rangeEnd, goToPage };
}
