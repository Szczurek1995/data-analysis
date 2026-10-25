<script setup lang="ts">
import type { SelectTriggerProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { ChevronDown } from "lucide-vue-next"
import { SelectIcon, SelectTrigger, useForwardProps, injectSelectRootContext } from "reka-ui"
import { cn } from "@/lib/utils"
import { formControlClasses } from '../form-control'
import { useSelectSearch } from './search'

const props = defineProps<SelectTriggerProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = reactiveOmit(props, "class")

const forwardedProps = useForwardProps(delegatedProps)
const search = useSelectSearch()
const root = injectSelectRootContext()
function startSearch(event: KeyboardEvent) {
  if (!search || root.disabled?.value || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || event.key === ' ') return
  event.preventDefault()
  event.stopPropagation()
  search.query.value = event.key
  root.onOpenChange(true)
}
</script>

<template>
  <SelectTrigger
    v-bind="forwardedProps"
    aria-haspopup="dialog"
    :class="cn(
      formControlClasses,
      'flex h-9 items-center justify-between whitespace-nowrap px-3 py-2 data-placeholder:text-muted-foreground [&>span]:truncate text-start',
      props.class,
    )"
    @keydown.capture="startSearch"
  >
    <slot />
    <SelectIcon as-child>
      <ChevronDown class="w-4 h-4 opacity-50 shrink-0" />
    </SelectIcon>
  </SelectTrigger>
</template>
