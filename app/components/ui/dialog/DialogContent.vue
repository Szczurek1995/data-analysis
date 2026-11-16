<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { X } from 'lucide-vue-next';
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, useForwardPropsEmits } from 'reka-ui';
import { cn } from '@/lib/utils';
import DialogFooter from './DialogFooter.vue';

defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<DialogContentProps & {
  class?: HTMLAttributes['class'];
  size?: 'sm' | 'md' | 'lg' | 'xl';
  dismissible?: boolean;
}>(), { size: 'md', class: undefined, dismissible: true });
const emits = defineEmits<DialogContentEmits>();
const forwarded = useForwardPropsEmits(reactiveOmit(props, 'class', 'size', 'dismissible'), emits);
function preventDismiss(event: Event) {
  if (!props.dismissible) event.preventDefault();
}
const widths = { sm: 'max-w-[425px]', md: 'max-w-lg', lg: 'max-w-[760px]', xl: 'max-w-5xl' };
</script>

<template>
  <DialogPortal>
    <DialogOverlay class="fixed inset-0 z-50 bg-black/80 duration-150 motion-reduce:animate-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
    <DialogContent
      v-bind="{ ...forwarded, ...$attrs }"
      :class="cn('app-dialog fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-lg duration-150 motion-reduce:animate-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0', widths[props.size], props.class)"
      @escape-key-down="preventDismiss"
      @interact-outside="preventDismiss">
      <div v-if="$slots.header" class="app-dialog-header shrink-0 border-b border-border p-4 pr-12 sm:p-6 sm:pr-14">
        <slot name="header" />
      </div>
      <div class="app-dialog-body min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <slot />
      </div>
      <div v-if="$slots['footer-top']" class="app-dialog-footer-top shrink-0 border-t border-border bg-background p-4 sm:px-6">
        <slot name="footer-top" />
      </div>
      <DialogFooter v-if="$slots.footer" class="app-dialog-footer shrink-0 border-t border-border bg-background p-4 sm:px-6">
        <slot name="footer" />
      </DialogFooter>
      <DialogClose :disabled="!props.dismissible" class="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 sm:right-5 sm:top-5">
        <X class="size-4" aria-hidden="true" />
        <span class="sr-only">Close</span>
      </DialogClose>
    </DialogContent>
  </DialogPortal>
</template>

<style scoped>
.app-dialog-body :deep(p) { margin-block: 0; }
</style>
