<script setup lang="ts">
import { computed, useId } from 'vue';
import { getLocalTimeZone, isSameDay, isSameMonth, type DateValue } from '@internationalized/date';
import type { ActivityModel } from '#shared/types/domain';
import type { PlannedWorkout } from '#shared/types/training';
import { activitySummary, activitiesInRange, workoutStatus } from '~/utils/training/metrics';
import { formatSportDistance, formatDuration } from '~/utils/formatting';
import { toLocalDate } from '~/utils/activities/activity-dates';

import { sportDefinition } from '#shared/utils/sports';
const props = defineProps<{
  weeks: DateValue[][]; month: DateValue; selectedDate: DateValue; today: DateValue;
  activities: ActivityModel[]; completedActivities: ActivityModel[]; workouts: PlannedWorkout[]; targetDay: string | null;
}>();
const emit = defineEmits<{ select: [date: DateValue, event: Event] }>();
const id = useId(), zone = getLocalTimeZone();
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: zone });
const fullDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: zone });
const occupiedDays = computed(() => new Set([...props.activities.map(row => toLocalDate(row.start_date)), ...props.workouts.map(row => row.date)]));
const weeksWithSummary = computed(() => props.weeks.map(days => {
  const start = days[0]!, end = days[days.length - 1]!;
  const range = { start: start.toString(), end: end.toString() };
  const workouts = props.workouts.filter(row => row.date >= range.start && row.date <= range.end);
  const rows = activitiesInRange(props.activities, range, 'all');
  const sports = [...new Set([...rows.map(row => sportDefinition(row).id), ...workouts.map(row => row.sport ?? 'Run')])].map(sport => {
    const targets = workouts.filter(row => (row.sport ?? 'Run') === sport && row.distance !== null);
    return { sport, actual: activitySummary(activitiesInRange(rows, range, sport)).distance, planned: targets.length ? targets.reduce((sum, row) => sum + row.distance!, 0) : null };
  });
  return {
    days, key: range.start,
    label: `${shortDate.format(start.toDate(zone))} – ${shortDate.format(end.toDate(zone))}`,
    sports, seconds: activitySummary(rows).seconds, sessions: rows.length,
    completed: workouts.filter(row => workoutStatus(row, props.completedActivities, props.today.toString()) === 'Completed').length,
    skipped: workouts.filter(row => workoutStatus(row, props.completedActivities, props.today.toString()) === 'Skipped').length,
    review: workouts.filter(row => workoutStatus(row, props.completedActivities, props.today.toString()) === 'Needs review').length,
    count: workouts.length,
  };
}));
</script>

<template>
  <div class="calendar-agenda space-y-4" aria-label="Training agenda">
    <section v-for="week in weeksWithSummary" :key="week.key" class="activity-card agenda-week overflow-hidden" :data-current-week="week.days.some(date => isSameDay(date, today)) || undefined" :aria-labelledby="`${id}-${week.key}`">
      <header class="space-y-2 border-b border-border bg-muted/30 p-4">
        <h2 :id="`${id}-${week.key}`" class="text-sm font-bold">{{ week.label }}</h2>
        <p class="text-xs text-muted-foreground">{{ week.sessions }} activities · {{ formatDuration(week.seconds) }}</p>
        <p v-for="sport in week.sports" :key="sport.sport" class="text-xs text-muted-foreground">{{ sportDefinition(sport.sport).label }}: <span class="font-semibold text-foreground">{{ formatSportDistance(sport.actual, sport.sport) }} actual<span v-if="sport.planned !== null"> / {{ formatSportDistance(sport.planned, sport.sport) }} planned</span></span></p>
        <p v-if="week.count" class="text-xs text-muted-foreground">{{ week.completed }}/{{ week.count }} planned workouts completed<span v-if="week.skipped"> · {{ week.skipped }} skipped</span><span v-if="week.review"> · {{ week.review }} need review</span></p>
      </header>
      <ol>
        <li v-for="date in week.days" :key="date.toString()" :data-workout-day="date.toString()" class="agenda-day" :class="{ 'is-empty': !occupiedDays.has(date.toString()), 'is-selected': isSameDay(date, selectedDate), 'is-today': isSameDay(date, today), 'is-drop-target': targetDay === date.toString(), 'outside-month': !isSameMonth(date, month) }">
          <button type="button" class="agenda-date" :aria-label="fullDate.format(date.toDate(zone))" :aria-current="isSameDay(date, today) ? 'date' : undefined" aria-haspopup="dialog" @click="emit('select', date, $event)">
            <span class="text-[11px] font-medium uppercase text-muted-foreground">{{ weekday.format(date.toDate(zone)) }}</span>
            <span class="agenda-day-number">{{ date.day }}</span>
          </button>
          <div class="min-w-0 flex-1" :class="occupiedDays.has(date.toString()) ? 'space-y-2' : 'flex min-h-11 items-center justify-between gap-2'"><slot name="day" :date="date" /></div>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.agenda-week { scroll-margin-top: 4.5rem; }
.agenda-day { display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.5rem 0.75rem; border-bottom: 1px solid hsl(var(--border)); }
.agenda-day.is-empty { align-items: center; padding-block: 0; }
.agenda-day:last-child { border-bottom: 0; }
.agenda-day.is-today { background: hsl(var(--primary) / 0.04); }
.agenda-day.is-selected { box-shadow: inset 3px 0 hsl(var(--primary)); }
.agenda-day.is-drop-target { background: hsl(var(--primary) / 0.16); box-shadow: inset 0 0 0 2px hsl(var(--primary)); }
.agenda-date { display: flex; width: 2.75rem; min-height: 2.75rem; flex-shrink: 0; flex-direction: column; align-items: center; justify-content: center; border-radius: 0.375rem; }
.agenda-day-number { display: flex; align-items: center; justify-content: center; width: 1.5rem; height: 1.5rem; font-size: 0.875rem; font-weight: 600; border-radius: 50%; }
.is-today .agenda-day-number { color: hsl(var(--primary-foreground)); background: hsl(var(--primary)); }
.outside-month .agenda-date { opacity: 0.6; }
.agenda-date:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
</style>
