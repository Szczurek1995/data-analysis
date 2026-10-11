<template>
  <nav :aria-label="ariaLabel" class="flex flex-wrap items-center justify-between gap-3">
    <p class="text-sm" aria-live="polite">
      {{ rangeStart }}–{{ rangeEnd }} of {{ totalItems }} {{ itemsLabel }}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-2 mr-2">
        <label :for="selectId" class="text-sm whitespace-nowrap">{{ pageSizeLabel }}</label>
        <Select v-model="selectedPageSize">
          <SelectTrigger :id="selectId" class="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="size in pageSizes" :key="size" :value="String(size)">
              {{ size }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button variant="outline" size="sm" :disabled="currentPage <= 1" aria-label="First page" @click="changePage(1)">
        «
      </Button>
      <Button variant="outline" size="sm" :disabled="currentPage <= 1" @click="changePage(currentPage - 1)">
        Previous
      </Button>
      <span class="text-sm">Page {{ currentPage }} of {{ totalPages }}</span>
      <Button variant="outline" size="sm" :disabled="currentPage >= totalPages" @click="changePage(currentPage + 1)">
        Next
      </Button>
      <Button variant="outline" size="sm" :disabled="currentPage >= totalPages" aria-label="Last page" @click="changePage(totalPages)">
        »
      </Button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAGE_SIZES } from "~/composables/usePagination";

const props = withDefaults(defineProps<{
  currentPage: number;
  pageSize: string;
  totalItems: number;
  pageSizes?: readonly number[];
  ariaLabel?: string;
  itemsLabel?: string;
  pageSizeLabel?: string;
}>(), {
  pageSizes: () => [...PAGE_SIZES],
  ariaLabel: "Pagination",
  itemsLabel: "records",
  pageSizeLabel: "Per page:",
});

const emit = defineEmits<{
  "update:currentPage": [page: number];
  "update:pageSize": [size: string];
}>();

// Unique per instance, including when multiple pagination bars share a view.
const selectId = useId();
const perPage = computed(() => Math.max(1, Number(props.pageSize) || 1));
const totalPages = computed(() => Math.max(1, Math.ceil(props.totalItems / perPage.value)));
const rangeStart = computed(() => props.totalItems ? (props.currentPage - 1) * perPage.value + 1 : 0);
const rangeEnd = computed(() => Math.min(props.currentPage * perPage.value, props.totalItems));
const selectedPageSize = computed({
  get: () => props.pageSize,
  set: (size: string) => emit("update:pageSize", size),
});

function changePage(page: number) {
  emit("update:currentPage", Math.max(1, Math.min(page, totalPages.value)));
}
</script>
