<script setup lang="ts">
import type { SelectItemProps } from "reka-ui"
import { computed, onMounted, onUpdated, onUnmounted, ref, type HTMLAttributes, type ComponentPublicInstance } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { Check } from "lucide-vue-next"
import {
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  useForwardProps,
} from "reka-ui"
import { cn } from "@/lib/utils"
import { matchesSearch, useSelectSearch } from './search'

const props = defineProps<SelectItemProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = reactiveOmit(props, "class")

const forwardedProps = useForwardProps(delegatedProps)
const search = useSelectSearch()
const element = ref<ComponentPublicInstance>()
const text = ref('')
const id = Symbol('option')
const visible = computed(() => !search || matchesSearch(text.value, search.query.value))
function updateText() {
  const next = props.textValue ?? element.value?.$el?.textContent ?? String(props.value)
  if (text.value !== next) text.value = next
  if (search && search.items.get(id)?.text !== next) search.items.set(id, { text: next })
}
onMounted(updateText)
onUpdated(updateText)
onUnmounted(() => search?.items.delete(id))
</script>

<template>
  <SelectItem
    v-show="visible"
    ref="element"
    v-bind="forwardedProps"
    :data-search-hidden="!visible || undefined"
    :class="
      cn(
        'relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-hidden focus:bg-accent focus:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
        props.class,
      )
    "
  >
    <span class="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectItemIndicator>
        <Check class="h-4 w-4" />
      </SelectItemIndicator>
    </span>

    <SelectItemText>
      <slot />
    </SelectItemText>
  </SelectItem>
</template>
