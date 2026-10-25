<script setup lang="ts">
import type { SelectContentEmits, SelectContentProps } from "reka-ui"
import { computed, nextTick, ref, useId, watch, type HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import {
  SelectContent,
  SelectPortal,
  SelectViewport,
  useForwardPropsEmits,
  injectSelectRootContext,
} from "reka-ui"
import { cn } from "@/lib/utils"
import SelectScrollDownButton from './SelectScrollDownButton.vue'
import SelectScrollUpButton from './SelectScrollUpButton.vue'
import { Input } from '../input'
import { matchesSearch, useSelectSearch } from './search'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<SelectContentProps & { class?: HTMLAttributes["class"] }>(),
  {
    position: "popper",
    class: undefined
  },
)
const emits = defineEmits<SelectContentEmits>()

const delegatedProps = reactiveOmit(props, "class", "asChild")

const forwarded = useForwardPropsEmits(delegatedProps, emits)
const root = injectSelectRootContext()
const search = useSelectSearch()
const popup = ref<HTMLElement>()
const listId = useId()
const query = computed({ get: () => search?.query.value ?? '', set: value => { if (search) search.query.value = value } })
const empty = computed(() => !!search && ![...search.items.values()].some(item => matchesSearch(item.text, query.value)))
const input = () => popup.value?.querySelector<HTMLInputElement>('input')
async function focusSearch() {
  await nextTick()
  if (root.open.value) input()?.focus({ preventScroll: true })
}
watch(root.open, open => { if (!open && search) search.query.value = '' })
function options() {
  return [...(popup.value?.querySelectorAll<HTMLElement>('[role="option"]:not([data-disabled]):not([data-search-hidden])') ?? [])]
}
function handleKeydown(event: KeyboardEvent) {
  const field = input()
  const inInput = event.target === field
  if (event.key === 'Escape') return
  if (inInput) {
    event.stopPropagation()
    if (event.isComposing) return
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(event.key)) {
      event.preventDefault()
      const rows = options()
      const last = event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey)
      ;(last ? rows.at(-1) : rows[0])?.focus()
    }
    return
  }
  const rows = options()
  if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab'].includes(event.key)) {
    event.preventDefault()
    event.stopPropagation()
    const index = rows.indexOf(event.target as HTMLElement)
    const target = event.key === 'Home' ? rows[0] : event.key === 'End' ? rows.at(-1) : event.key === 'Tab' ? field : rows[index + (event.key === 'ArrowUp' ? -1 : 1)] ?? field
    target?.focus()
  } else if (search && !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 && event.key !== ' ') {
    event.preventDefault()
    event.stopPropagation()
    search.query.value += event.key
    field?.focus()
  }
}
</script>

<template>
  <SelectPortal>
    <SelectContent
      v-bind="{ ...forwarded, ...$attrs }" as-child :class="cn(
        'relative z-50 max-h-96 min-w-32 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
        position === 'popper'
          && 'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
        props.class,
      )
      "
      @placed="focusSearch"
    >
      <div ref="popup" role="dialog" aria-label="Choose an option" @keydown.capture="handleKeydown">
        <div class="shrink-0 border-b p-2">
          <Input v-model="query" type="search" autocomplete="off" aria-label="Search options" placeholder="Search options…" :aria-controls="listId" @contextmenu.stop />
        </div>
        <SelectScrollUpButton />
        <SelectViewport :id="listId" role="listbox" aria-label="Options" :aria-multiselectable="root.multiple.value || undefined" :class="cn('p-1', position === 'popper' && 'h-(--reka-select-trigger-height) w-full min-w-(--reka-select-trigger-width)')">
          <slot />
        </SelectViewport>
        <p v-if="empty" role="status" class="p-3 text-sm text-muted-foreground">No results found.</p>
        <SelectScrollDownButton />
      </div>
    </SelectContent>
  </SelectPortal>
</template>
