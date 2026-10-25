<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '~/stores/app';
import type { PlannedWorkout } from '#shared/types/training';
import { localDay, matchingActivities } from '~/utils/training/metrics';
import { Button } from '@/components/ui/button/index';
const training = useFirestoreData().training, store = useAppStore();
const open = ref(false), selected = ref<PlannedWorkout | null>(null);
const suggestions = computed(() => training.workouts.value.filter(row => row.activityId === null && !row.skipped && matchingActivities(row, training.workouts.value, store.activities).length));
</script>
<template>
  <section v-if="suggestions.length" class="activity-card mb-5 space-y-3 p-4" aria-label="Suggested plan matches">
    <h3 class="font-semibold">Strava activities may match your plan</h3>
    <p class="text-sm text-muted-foreground">Review a workout to confirm its completed activity. Activities are never linked automatically.</p>
    <div class="flex flex-wrap gap-2"><Button v-for="row in suggestions" :key="row.id" size="sm" variant="outline" @click="selected = row; open = true">Review {{ row.date }} · {{ row.kind }}</Button></div>
    <WorkoutEditor v-model:open="open" :workout="selected" :date="selected?.date ?? localDay(new Date())" />
  </section>
</template>
