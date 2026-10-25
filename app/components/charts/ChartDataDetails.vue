<script setup lang="ts">
import { ref, watch } from 'vue';
import StickyTableScroll from '~/components/shared/StickyTableScroll.vue';
import { useMediaQuery } from '@vueuse/core';
import { ChevronRight } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';

const props = withDefaults(defineProps<{ title: string; description: string; active?: boolean }>(), { active: true });
const desktop = useMediaQuery('(min-width: 640px)');
const open = ref(false);
watch([desktop, () => props.active], ([isDesktop, isActive]) => {
  if (isDesktop || !isActive) open.value = false;
});
</script>

<template>
  <div class="mt-5 border-t border-border pt-4">
    <details v-if="desktop">
      <summary class="cursor-pointer text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4">View data</summary>
      <!-- Header (2.5rem + border) and six rows (2.75rem + border each). -->
      <div class="[scrollbar-gutter:stable] mt-3 min-w-0 max-h-[calc(19rem+7px)] max-w-full overflow-auto"><StickyTableScroll><slot /></StickyTableScroll></div>
    </details>
    <Dialog v-else v-model:open="open">
      <DialogTrigger as-child>
        <Button type="button" variant="ghost" class="w-full justify-start gap-1 px-0 text-sm font-semibold text-primary" :aria-label="`View data: ${title}`">
          <ChevronRight class="size-3" aria-hidden="true" />View data
        </Button>
      </DialogTrigger>
      <DialogContent>
        <template #header>
          <DialogHeader>
            <DialogTitle>{{ title }}</DialogTitle>
            <DialogDescription>{{ description }}</DialogDescription>
          </DialogHeader>
        </template>
        <div class="[scrollbar-gutter:stable] min-w-0 max-h-[calc(19rem+7px)] max-w-full overflow-auto"><StickyTableScroll><slot /></StickyTableScroll></div>
        <template #footer>
          <DialogClose as-child><Button type="button" variant="outline">Close</Button></DialogClose>
        </template>
      </DialogContent>
    </Dialog>
  </div>
</template>
