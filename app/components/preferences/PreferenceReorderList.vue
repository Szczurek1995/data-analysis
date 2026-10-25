<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import CheckboxField from '../shared/CheckboxField.vue';
import { moveItem } from '~/utils/preferences/interface-preferences';

const props = defineProps<{ modelValue: string[]; labels: Record<string, string>; hidden?: string[]; label: string; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string[]]; toggle: [id: string] }>();
const list = ref<HTMLElement>();
const dragging = ref<string | null>(null);
const target = ref<string | null>(null);
const announcement = ref('');
function move(id: string, index: number) {
  const from = props.modelValue.indexOf(id);
  const focused = document.activeElement;
  emit('update:modelValue', moveItem(props.modelValue, from, index));
  announcement.value = `${props.labels[id]}: position ${index + 1} of ${props.modelValue.length}`;
  void nextTick(() => {
    if (focused instanceof HTMLButtonElement && focused.disabled) {
      const row = [...(list.value?.querySelectorAll<HTMLElement>('[data-reorder-id]') ?? [])].find(row => row.dataset.reorderId === id);
      row?.querySelector<HTMLButtonElement>('button[aria-label^="Move"]:not(:disabled)')?.focus();
    }
  });
}
function start(event: PointerEvent, id: string) {
  if (props.disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
  dragging.value = target.value = id;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function track(event: PointerEvent) {
  if (!dragging.value) return;
  const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-reorder-id]');
  if (row && list.value?.contains(row)) target.value = row.dataset.reorderId ?? null;
}
function finish() {
  if (dragging.value && target.value) move(dragging.value, props.modelValue.indexOf(target.value));
  dragging.value = target.value = null;
}
function cancel() { dragging.value = target.value = null; }
</script>

<template>
  <div ref="list" class="space-y-2" role="group" :aria-label="label">
    <div v-for="(id, index) in modelValue" :key="id" :data-reorder-id="id" class="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2" :class="{ 'ring-2 ring-primary': dragging && target === id }">
      <Button type="button" variant="ghost" size="icon" class="shrink-0 touch-none" :disabled="disabled" :aria-label="`Drag ${labels[id]} to reorder; or use the move buttons`" @pointerdown="start($event, id)" @pointermove="track" @pointerup="finish" @pointercancel="cancel" @lostpointercapture="cancel" @keydown.esc="cancel">
        <GripVertical class="size-4" aria-hidden="true" />
      </Button>
      <CheckboxField v-if="hidden" class="flex-1" :model-value="!hidden.includes(id)" :disabled="disabled" :label="labels[id]" @update:model-value="emit('toggle', id)" />
      <span v-else class="min-w-0 flex-1 text-sm">{{ labels[id] }}</span>
      <div class="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" :aria-label="`Move ${labels[id]} up`" :disabled="disabled || index === 0" @click="move(id, index - 1)"><ArrowUp class="size-4" aria-hidden="true" /></Button>
        <Button type="button" variant="outline" size="icon-sm" :aria-label="`Move ${labels[id]} down`" :disabled="disabled || index === modelValue.length - 1" @click="move(id, index + 1)"><ArrowDown class="size-4" aria-hidden="true" /></Button>
        <slot :id="id" name="actions" />
      </div>
      <div v-if="$slots.options" class="basis-full pl-11"><slot :id="id" name="options" /></div>
    </div>
    <p class="sr-only" aria-live="polite">{{ announcement }}</p>
  </div>
</template>
