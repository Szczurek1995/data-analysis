<script setup lang="ts">
import { computed, useId } from 'vue';
import { Label } from '@/components/ui/label';

const props = defineProps<{ id?: string; label: string; description?: string; error?: string; group?: boolean }>();
const fallbackId = useId();
const fieldId = computed(() => props.id ?? fallbackId);
const describedBy = computed(() => [props.description ? `${fieldId.value}-description` : '', props.error ? `${fieldId.value}-error` : ''].filter(Boolean).join(' ') || undefined);
const controlAttrs = computed(() => ({ id: fieldId.value, 'aria-describedby': describedBy.value, 'aria-invalid': props.error ? true as const : undefined }));
</script>
<template>
  <div class="grid min-w-0 gap-2" data-form-field :role="group ? 'group' : undefined" :aria-labelledby="group ? `${fieldId}-label` : undefined" :aria-describedby="group ? describedBy : undefined">
    <Label :id="`${fieldId}-label`" :as="group ? 'span' : 'label'" :for="group ? undefined : fieldId">{{ label }}</Label>
    <slot :id="fieldId" :control-attrs="controlAttrs" />
    <p v-if="description" :id="`${fieldId}-description`" class="text-sm text-muted-foreground">{{ description }}</p>
    <p v-if="error" :id="`${fieldId}-error`" role="alert" class="text-sm text-destructive">{{ error }}</p>
  </div>
</template>
