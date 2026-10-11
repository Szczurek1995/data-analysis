import { describe, expect, it } from "vitest";
import { ref } from "vue";
import { PAGE_SIZES, usePagination } from "../../app/composables/usePagination";

describe("Activity pagination", () => {
  it("preserves the current default of 20 activities per page", () => {
    const pagination = usePagination(ref(Array.from({ length: 400 }, (_, index) => index + 1)));
    expect(pagination.pageSize.value).toBe("20");
    expect(pagination.totalPages.value).toBe(20);
    expect(pagination.pageItems.value).toHaveLength(20);
  });
  it("splits 400 activities into four pages when selecting 100", () => {
    const items = ref(Array.from({ length: 400 }, (_, index) => index + 1));
    const pagination = usePagination(items);
    pagination.pageSize.value = "100";
    expect(pagination.pageSize.value).toBe("100");
    expect(pagination.totalPages.value).toBe(4);
    expect(pagination.pageItems.value).toEqual(items.value.slice(0, 100));
    pagination.goToPage(4);
    expect(pagination.pageItems.value).toEqual(items.value.slice(300, 400));
    expect(pagination.rangeStart.value).toBe(301);
    expect(pagination.rangeEnd.value).toBe(400);
  });
  it.each(PAGE_SIZES)("supports %i activities per page and resets the page on size change", (size) => {
    const pagination = usePagination(ref(Array.from({ length: 400 }, (_, index) => index)));
    pagination.goToPage(3);
    pagination.pageSize.value = String(size);
    if (size !== 20) expect(pagination.currentPage.value).toBe(1);
    expect(pagination.pageItems.value).toHaveLength(size);
    expect(pagination.totalPages.value).toBe(Math.ceil(400 / size));
  });
  it("clamps the current page when filtering or data updates reduce the result", () => {
    const items = ref(Array.from({ length: 400 }, (_, index) => index));
    const pagination = usePagination(items);
    pagination.goToPage(4);
    items.value = [1, 2, 3];
    expect(pagination.currentPage.value).toBe(1);
    expect(pagination.pageItems.value).toEqual([1, 2, 3]);
  });
  it("handles empty data and prevents navigation past the first or last page", () => {
    const pagination = usePagination(ref<number[]>([]));
    pagination.goToPage(99);
    expect(pagination.currentPage.value).toBe(1);
    expect(pagination.rangeStart.value).toBe(0);
    expect(pagination.rangeEnd.value).toBe(0);
    pagination.goToPage(-1);
    expect(pagination.currentPage.value).toBe(1);
  });
  it("shows the remaining records on the last 75-item page without changing the source", () => {
    const items = ref(Array.from({ length: 400 }, (_, index) => index));
    const pagination = usePagination(items);
    pagination.pageSize.value = "75";
    pagination.goToPage(6);
    expect(pagination.pageItems.value).toHaveLength(25);
    expect(pagination.rangeStart.value).toBe(376);
    expect(pagination.rangeEnd.value).toBe(400);
    expect(items.value).toHaveLength(400);
  });
});
