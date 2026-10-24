<script setup lang="ts">
import { computed, useId } from 'vue';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const props = defineProps<{ id?: string; label?: string; description?: string; disabled?: boolean; value?: string }>();
const model = defineModel<boolean>({ default: false });
const values = defineModel<string[]>('values');
const fallbackId = useId();
const fieldId = computed(() => props.id ?? fallbackId);
const checked = computed<boolean | 'indeterminate'>({
  get: () => values.value && props.value !== undefined ? values.value.includes(props.value) : model.value,
  set: value => {
    if (props.disabled) return;
    if (values.value && props.value !== undefined) {
      values.value = value === true ? [...new Set([...values.value, props.value])] : values.value.filter(item => item !== props.value);
    } else model.value = value === true;
  },
});
</script>
<template>
  <div class="flex min-w-0 items-start gap-2" data-checkbox-field>
    <Checkbox :id="fieldId" v-model="checked" :disabled="disabled" :aria-labelledby="`${fieldId}-label`" :aria-describedby="description ? `${fieldId}-description` : undefined" class="mt-0.5" />
    <div class="grid min-w-0 gap-2">
      <Label :id="`${fieldId}-label`" :for="fieldId" class="block leading-5" :class="disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'"><slot>{{ label }}</slot></Label>
      <p v-if="description" :id="`${fieldId}-description`" class="text-sm text-muted-foreground">{{ description }}</p>
    </div>
  </div>
</template>
