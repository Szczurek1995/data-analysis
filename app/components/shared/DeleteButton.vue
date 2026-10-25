<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import { Button, type ButtonVariants } from '@/components/ui/button';

withDefaults(defineProps<{ variant?: 'destructive' | 'destructive-ghost' | 'destructive-outline'; size?: ButtonVariants['size']; iconOnly?: boolean }>(), { variant: 'destructive-ghost', size: 'sm', iconOnly: false });
</script>
<template>
  <Button type="button" :variant="variant" :size="size"><Trash2 aria-hidden="true" /><slot v-if="!iconOnly">Delete</slot></Button>
</template>
