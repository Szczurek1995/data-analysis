<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '~/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover';
import { formatSportDistance } from '~/utils/formatting';
import { sportDefinition } from '#shared/utils/sports';

const props = defineProps<{ distances: { sport: string; value: number | null }[]; sport: string; value: string }>();
const open = ref(false);
const multiple = computed(() => props.sport === 'all' && props.distances.length > 1);
const single = computed(() => props.sport === 'all' ? props.distances[0] : { sport: props.sport, value: null });
const sortableDistance = (value: number | null) => value !== null && Number.isFinite(value) && value > 0 ? value : 0;
const sorted = computed(() => [...props.distances].sort((a, b) => sortableDistance(b.value) - sortableDistance(a.value) || sportDefinition(a.sport).label.localeCompare(sportDefinition(b.sport).label)));
watch(multiple, value => { if (!value) open.value = false; });
</script>

<template>
  <span class="block min-w-0">
    <template v-if="multiple">
      <span class="block">{{ distances.length }} sports</span>
      <Popover v-model:open="open">
        <PopoverTrigger as-child><Button type="button" variant="link" size="sm" class="h-auto p-0 text-xs font-medium tracking-normal">View distances</Button></PopoverTrigger>
        <PopoverContent align="start" class="w-80 max-w-[calc(100vw-2rem)] max-h-[var(--reka-popover-content-available-height)] overflow-y-auto">
          <h3 class="font-semibold">Distance by sport</h3>
          <p class="mt-1 text-xs text-muted-foreground">Distances recorded in the selected period.</p>
          <div role="region" aria-label="Sport distances" tabindex="0" class="mt-3 max-h-64 overflow-y-auto overscroll-contain rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
            <dl class="divide-y divide-border text-sm">
              <div v-for="distance in sorted" :key="distance.sport" class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 py-2 first:pt-0 last:pb-0">
                <dt class="min-w-0 break-words text-muted-foreground">{{ sportDefinition(distance.sport).label }}</dt>
                <dd class="m-0 whitespace-nowrap text-right font-semibold tabular-nums">{{ formatSportDistance(distance.value, distance.sport) }}</dd>
              </div>
            </dl>
          </div>
        </PopoverContent>
      </Popover>
    </template>
    <template v-else>
      <span class="block">{{ sport === 'all' ? (single ? formatSportDistance(single.value, single.sport) : '—') : value }}</span>
      <span v-if="sport === 'all' && single" class="mt-1 block text-xs font-normal tracking-normal text-muted-foreground">{{ sportDefinition(single.sport).label }}</span>
    </template>
  </span>
</template>
