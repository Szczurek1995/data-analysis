<script setup lang="ts">
import type { ExecutionSummary } from '~/utils/training/execution-history';
import { formatDuration, formatSportDistance } from '~/utils/formatting';
import { sportDefinition } from '#shared/utils/sports';
defineProps<{ summary: ExecutionSummary }>();
</script>

<template>
  <div class="space-y-3 text-sm">
    <p>{{ summary.statuses.Completed }}/{{ summary.count }} completed · {{ summary.percent === null ? 'Completion unavailable' : `${summary.percent.toFixed(1)}% completed` }}</p>
    <p class="text-muted-foreground">{{ summary.statuses.Skipped }} skipped · {{ summary.statuses['Needs review'] }} need review · {{ summary.statuses.Planned }} planned</p>
    <dl class="grid gap-3 sm:grid-cols-2">
      <div v-for="metric in [{ label: 'Training time', ...summary.seconds, sport: null }, ...summary.sports.map(row => ({ label: `${sportDefinition(row.sport).label} distance`, ...row }))]" :key="metric.label" class="min-w-0">
        <dt class="font-medium">{{ metric.label }}</dt>
        <dd>{{ metric.planned === null ? '—' : metric.sport ? formatSportDistance(metric.planned, metric.sport) : formatDuration(metric.planned) }} planned / {{ metric.actual === null ? '—' : metric.sport ? formatSportDistance(metric.actual, metric.sport) : formatDuration(metric.actual) }} actual</dd>
        <dd class="text-xs text-muted-foreground">{{ metric.targets }} with targets · {{ metric.missingTarget }} without target · {{ metric.missingActual }} missing actual · {{ metric.notCompleted }} not completed</dd>
      </div>
    </dl>
  </div>
</template>
