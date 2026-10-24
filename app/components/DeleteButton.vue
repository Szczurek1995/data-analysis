<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import { Button, type ButtonVariants } from '@/components/ui/button';

withDefaults(defineProps<{ variant?: 'destructive' | 'destructive-ghost' | 'destructive-outline'; size?: ButtonVariants['size'] }>(), { variant: 'destructive-ghost', size: 'sm' });
</script>
<template>
  <Button type="button" :variant="variant" :size="size"><Trash2 aria-hidden="true" /><slot>Delete</slot></Button>
</template>
