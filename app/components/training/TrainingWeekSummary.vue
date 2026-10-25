<script setup lang="ts">
import { computed } from 'vue';
import { useNow } from '@vueuse/core';
import type { ActivityModel } from '#shared/types/domain';
import { weeklyExecution } from '~/utils/training/metrics';
import { formatSportDistance, formatDuration } from '~/utils/formatting';
import { sportDefinition } from '#shared/utils/sports';
const props = defineProps<{ activities: ActivityModel[] }>();
const training = useFirestoreData().training;
const now = useNow({ interval: 60_000 });
const summary = computed(() => weeklyExecution(training.workouts.value, props.activities, now.value));
</script>
<template>
  <section v-if="training.loaded.value" class="activity-card space-y-2 p-4" aria-label="Weekly plan execution">
    <h3 class="font-bold">This week's training plan</h3>
    <p class="text-sm">{{ summary.range.start }} – {{ summary.range.end }} · {{ summary.completed }}/{{ summary.count }} completed · {{ summary.skipped }} skipped · {{ summary.review }} need review</p>
    <dl class="flex flex-wrap gap-x-6 gap-y-2 text-sm"><div v-for="sport in summary.sports.filter(row => row.count)" :key="sport.sport"><dt class="text-muted-foreground">{{ sportDefinition(sport.sport).label }} distance · matched targets</dt><dd>{{ formatSportDistance(sport.actual, sport.sport) }} actual / {{ formatSportDistance(sport.planned, sport.sport) }} planned</dd></div><div v-if="summary.seconds.count"><dt class="text-muted-foreground">Training time · matched workouts with targets</dt><dd>{{ formatDuration(summary.seconds.actual) }} actual / {{ formatDuration(summary.seconds.planned) }} planned</dd></div></dl>
    <p v-if="!summary.count" class="text-sm text-muted-foreground">Add workouts to the calendar or approve a generated plan in Analysis.</p>
  </section>
</template>
