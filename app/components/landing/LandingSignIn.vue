<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
withDefaults(defineProps<{ href: string; compact?: boolean }>(), { compact: false });
</script>

<template>
  <Button as="a" :href="href" :size="compact ? 'default' : 'lg'" class="landing-sign-in">
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="size-5"><path d="m9 1 7 12H2L9 1Zm7 12 4-7 4 7h-8Zm0 10-6-10h12l-6 10Z" /></svg>
    <span>{{ compact ? 'Log in' : 'Log in with Strava' }}</span>
    <ArrowUpRight aria-hidden="true" />
  </Button>
</template>
