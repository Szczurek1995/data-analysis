<script setup lang="ts">
import { useToast } from "~/composables/useToast";
import { cn } from "@/lib/utils";
import { Icon } from "@iconify/vue";

const { toasts, dismiss } = useToast();

function variantClasses(variant?: string) {
  switch (variant) {
    case "error":
      return "border-red-500/50 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-100";
    case "success":
      return "border-green-500/50 bg-green-50 text-green-900 dark:border-green-500/30 dark:bg-green-950/50 dark:text-green-100";
    default:
      return "border-border bg-white text-foreground dark:bg-zinc-900 dark:text-white";
  }
}

function variantIcon(variant?: string) {
  switch (variant) {
    case "error":
      return "radix-icons:cross-circled";
    case "success":
      return "radix-icons:check-circled";
    default:
      return "radix-icons:info-circled";
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      <TransitionGroup
        enter-active-class="transition-all duration-300 ease-out"
        leave-active-class="transition-all duration-200 ease-in"
        enter-from-class="opacity-0 translate-y-2 scale-95"
        enter-to-class="opacity-100 translate-y-0 scale-100"
        leave-from-class="opacity-100 translate-y-0 scale-100"
        leave-to-class="opacity-0 translate-y-2 scale-95"
      >
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :class="cn(
            'pointer-events-auto rounded-lg border p-4 shadow-lg flex items-start gap-3',
            variantClasses(toast.variant)
          )"
          role="alert"
        >
          <Icon :icon="variantIcon(toast.variant)" class="size-5 mt-0.5 shrink-0" />
          <div class="flex-1 min-w-0">
            <p class="text-sm font-semibold">{{ toast.title }}</p>
            <p v-if="toast.description" class="text-sm mt-1 opacity-80">{{ toast.description }}</p>
          </div>
          <button
            @click="dismiss(toast.id)"
            class="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100 transition-opacity"
          >
            <Icon icon="radix-icons:cross-2" class="size-4" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
