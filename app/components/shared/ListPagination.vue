<template>
  <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
    <p class="my-0 text-sm text-center sm:text-left" aria-live="polite">
      {{ rangeStart }}–{{ rangeEnd }} of {{ totalItems }} {{ itemsLabel }}
    </p>
    <div v-if="showPageSize || totalPages > 1" class="flex w-full min-w-0 flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
      <FormField v-if="showPageSize" :id="selectId" v-slot="{ controlAttrs }" :label="pageSizeLabel" class="justify-items-center sm:justify-items-start sm:mr-2">
        <Select v-model="selectedPageSize">
          <SelectTrigger v-bind="controlAttrs" class="w-20 sm:w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="size in pageSizes" :key="size" :value="String(size)">{{ size }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <nav v-if="totalPages > 1" :aria-label="ariaLabel" class="flex w-full flex-nowrap items-center justify-center gap-2 sm:w-auto sm:justify-start">
        <Button class="h-9 w-9 px-0 text-lg sm:h-8 sm:w-auto sm:px-3 sm:text-xs" variant="outline" size="sm" :disabled="currentPage <= 1" aria-label="First page" @click="changePage(1)">«</Button>
        <Button class="h-9 w-9 px-0 sm:h-8 sm:w-auto sm:px-3" variant="outline" size="sm" :disabled="currentPage <= 1" aria-label="Previous page" @click="changePage(currentPage - 1)">
          <span class="text-lg sm:hidden" aria-hidden="true">‹</span><span class="hidden sm:inline">Previous</span>
        </Button>
        <span class="text-sm whitespace-nowrap tabular-nums" aria-live="polite"><span class="sr-only sm:not-sr-only">Page </span>{{ currentPage }}<span class="sm:hidden" aria-hidden="true"> / </span><span class="sr-only sm:not-sr-only"> of </span>{{ totalPages }}</span>
        <Button class="h-9 w-9 px-0 sm:h-8 sm:w-auto sm:px-3" variant="outline" size="sm" :disabled="currentPage >= totalPages" aria-label="Next page" @click="changePage(currentPage + 1)">
          <span class="text-lg sm:hidden" aria-hidden="true">›</span><span class="hidden sm:inline">Next</span>
        </Button>
        <Button class="h-9 w-9 px-0 text-lg sm:h-8 sm:w-auto sm:px-3 sm:text-xs" variant="outline" size="sm" :disabled="currentPage >= totalPages" aria-label="Last page" @click="changePage(totalPages)">»</Button>
      </nav>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import { Button } from "@/components/ui/button";
import FormField from './FormField.vue';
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
const showPageSize = computed(() => props.totalItems >= Math.min(...props.pageSizes));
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
