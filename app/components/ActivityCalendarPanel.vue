<script setup lang="ts">
import { computed, ref, shallowRef, watch, useId } from 'vue';
import { createReusableTemplate, useMediaQuery, useNow } from '@vueuse/core';
import { getLocalTimeZone, isSameDay, isSameMonth, parseDate, today, type DateValue } from '@internationalized/date';
import {
  CalendarRoot, CalendarHeader, CalendarHeading, CalendarPrev, CalendarNext,
  CalendarGrid, CalendarGridHead, CalendarGridBody, CalendarGridRow,
  CalendarHeadCell, CalendarCell, CalendarCellTrigger,
} from 'reka-ui';
import { Activity, Bike, Check, ChevronLeft, ChevronRight, Dumbbell, Footprints, GripVertical, Waves } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { ActivityModel } from '~/utils/types/types';
import { groupActivitiesByLocalDay } from '~/utils/activity-dates';
import { calculatePace, formatActivityTime, formatDistance, formatHeartrate, formatMetric, formatDuration, formatPlannedDifference } from '~/utils/ui';
import type { PlannedWorkout } from '#shared/types/training';
import { localDay, matchingRuns, workoutStatus } from '~/utils/running';
import { useAppStore } from '~/utils/stores/app';
import TrainingStatus from './TrainingStatus.vue';
import TrainingWeekSummary from './TrainingWeekSummary.vue';
import WorkoutEditor from './WorkoutEditor.vue';
import { useWorkoutMoving } from '~/composables/useWorkoutMoving';
import { activityType, activityTypeColor } from '~/utils/activity-charts';

const props = defineProps<{ activities: ActivityModel[]; controlsTarget?: string; embedded?: boolean; sideDetails?: boolean }>();
const data = useFirestoreData(), training = data.training, appStore = useAppStore();
const now = useNow({ interval: 60_000 });
const showPlanned = ref(true), showActual = ref(true), workoutOpen = ref(false), editingWorkout = ref<PlannedWorkout | null>(null);
const selectedWorkouts = computed(() => dayWorkouts(selectedDate.value));
function dayWorkouts(date: DateValue) { return showPlanned.value ? training.workouts.value.filter(row => row.date === date.toString()).sort((a, b) => a.kind.localeCompare(b.kind)) : []; }
function editWorkout(workout: PlannedWorkout | null) { editingWorkout.value = workout; workoutOpen.value = true; }
function actual(workout: PlannedWorkout) { return appStore.activities.find(row => row.id === workout.activityId); }
function status(workout: PlannedWorkout) { return workoutStatus(workout, appStore.activities, localDay(now.value)); }
const instanceId = useId();
const detailsId = instanceId + '-day-activities';
const headingId = instanceId + '-day-heading';
const desktop = useMediaQuery('(min-width: 640px)');
const dayDialogOpen = ref(false);
const dayDialogTrigger = shallowRef<HTMLElement | null>(null);
const [DefineDayActivities, DayActivities] = createReusableTemplate();
watch(desktop, (isDesktop) => {
  if (isDesktop) dayDialogOpen.value = false;
});
const timeZone = getLocalTimeZone();
const selectedDate = shallowRef<DateValue>(today(timeZone));
const visibleDate = shallowRef<DateValue>(selectedDate.value.copy());
const canMoveWorkouts = computed(() => data.ready.value && training.loaded.value && !training.busy.value);
const moving = useWorkoutMoving({
  workouts: () => training.workouts.value, canEdit: canMoveWorkouts, accountId: data.uid,
  today: () => localDay(new Date()),
  save: training.saveWorkout,
  onMoved: day => { selectedDate.value = parseDate(day); visibleDate.value = selectedDate.value.copy(); },
});
const calendarArea = moving.grid;
function viewWorkout(row: PlannedWorkout, event: Event) {
  if (moving.ignoreClick(row.id)) return;
  const date = parseDate(row.date);
  selectDate(date); openDayDetails(date, event);
}
function selectDayContent(date: DateValue, event: MouseEvent) {
  if ((event.target as HTMLElement).closest('[data-reka-calendar-cell-trigger], button')) return;
  selectDate(date); openDayDetails(date, event);
}
function workoutKey(event: KeyboardEvent, row: PlannedWorkout) {
  if (event.key === 'Escape') { event.preventDefault(); moving.cancel(); }
  else if (event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey && ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
    const offset = { ArrowRight: 1, ArrowDown: 7, ArrowLeft: -1, ArrowUp: -7 };
    event.preventDefault(); moving.moveBy(row, offset[event.key as keyof typeof offset]);
  }
}
const dateFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone });
const timeFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone });
const selectedDayLabel = computed(() => dateFormatter.format(selectedDate.value.toDate(timeZone)));
const activitiesByDay = computed(() => {
  const grouped = groupActivitiesByLocalDay(props.activities);
  for (const rows of Object.values(grouped)) {
    rows.sort((a, b) => Date.parse(a.start_date) - Date.parse(b.start_date) || a.id - b.id);
  }
  return grouped;
});
const selectedActivities = computed(() => dayActivities(selectedDate.value));

function dayActivities(date: DateValue): ActivityModel[] {
  return showActual.value ? activitiesByDay.value[date.toString()] ?? [] : [];
}
function isDateUnavailable(date: DateValue): boolean {
  return !showPlanned.value && !isSameDay(date, today(timeZone)) && dayActivities(date).length === 0;
}
function selectDate(date: DateValue | undefined) {
  if (date && !isDateUnavailable(date)) selectedDate.value = date;
}
function openDayDetails(date: DateValue, event: Event) {
  if (desktop.value || isDateUnavailable(date)) return;
  selectedDate.value = date;
  dayDialogTrigger.value = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
  dayDialogOpen.value = true;
}
function restoreDayFocus(event: Event) {
  if (dayDialogTrigger.value?.getClientRects().length) {
    event.preventDefault();
    dayDialogTrigger.value.focus();
  }
}
function goToToday() {
  selectedDate.value = today(timeZone);
  visibleDate.value = selectedDate.value.copy();
}
function sport(activity: ActivityModel) {
  const type = activityType(activity);
  const icon = /run|walk|hike/i.test(type) ? Footprints
    : /ride|cycl/i.test(type) ? Bike
      : /swim/i.test(type) ? Waves
        : /weight|workout|strength/i.test(type) ? Dumbbell : Activity;
  return { type, icon, style: { '--sport-color': activityTypeColor(type) } };
}
function startTime(activity: ActivityModel): string {
  const date = new Date(activity.start_date);
  return Number.isNaN(date.getTime()) ? '-' : timeFormatter.format(date);
}
function metrics(activity: ActivityModel) {
  return [
    { label: 'Distance', value: formatDistance(activity.distance) },
    { label: 'Time', value: formatActivityTime(activity) },
    { label: 'Pace', value: calculatePace(activity) },
    { label: 'Heart rate (avg/max)', value: formatHeartrate(activity.average_heartrate, activity.max_heartrate) },
    { label: 'Elevation gain', value: formatMetric(activity.total_elevation_gain) },
  ];
}
</script>

<template>
  <div ref="calendarArea" class="training-calendar-layout" :class="{ embedded, 'side-details': sideDetails }">
    <div class="col-span-full min-w-0 space-y-3">
      <TrainingWeekSummary :activities="appStore.activities" />
      <TrainingStatus />
      <div class="flex flex-wrap items-center gap-4 text-sm">
        <label class="flex items-center gap-2"><input v-model="showPlanned" type="checkbox">Show planned runs</label>
        <label class="flex items-center gap-2"><input v-model="showActual" type="checkbox">Show Strava activities</label>
        <Button size="sm" :disabled="!data.ready.value || !training.loaded.value || training.busy.value" @click="editWorkout(null)">Add planned run</Button>
      </div>
      <p v-if="showPlanned && training.workouts.value.length" class="text-xs text-muted-foreground">Drag an unfinished run to today or a future day. Alt + Left/Right: move by a day; Alt + Up/Down: move by a week. Past dates and completed runs are locked.</p>
      <p class="sr-only" role="status" aria-live="polite">{{ moving.announcement.value }}</p>
      <p v-if="moving.error.value" role="alert" class="text-sm text-destructive">{{ moving.error.value }}</p>
    </div>
    <DefineDayActivities>
      <div v-if="selectedWorkouts.length" class="mb-4 space-y-3">
        <article v-for="workout in selectedWorkouts" :key="workout.id" class="workout-details space-y-2 rounded-xl border border-dashed border-primary p-3" :class="{ 'is-completed': status(workout) === 'Completed' }">
          <h3 class="text-sm font-semibold">{{ workout.kind }} · {{ status(workout) }}</h3>
          <p class="whitespace-pre-wrap break-words text-sm">{{ workout.description }}</p>
          <p class="text-xs text-muted-foreground">Planned: {{ workout.distance === null ? 'No distance target' : formatDistance(workout.distance) }} · {{ workout.seconds === null ? 'No time target' : formatDuration(workout.seconds) }}</p>
          <p v-if="actual(workout)" class="text-xs">Actual: {{ formatDistance(actual(workout)!.distance) }} · {{ formatDuration(actual(workout)!.moving_time) }}{{ formatPlannedDifference(actual(workout)!.distance, workout.distance, 'distance') }}{{ formatPlannedDifference(actual(workout)!.moving_time, workout.seconds, 'seconds') }}</p>
          <p v-else-if="!workout.skipped && matchingRuns(workout, training.workouts.value, appStore.activities).length" class="text-xs font-medium">A Strava run on this day is available. Edit this workout to review and link it.</p>
          <p v-if="workout.notes" class="whitespace-pre-wrap break-words text-sm">{{ workout.notes }}</p>
          <p v-if="workout.effort !== null" class="text-xs">Perceived effort: {{ workout.effort }}/10</p>
          <Button size="sm" variant="outline" :disabled="training.busy.value || !training.loaded.value" @click="editWorkout(workout)">Edit {{ workout.kind }}</Button>
        </article>
      </div>
      <div v-if="selectedActivities.length" class="space-y-3">
        <article v-for="activity in selectedActivities" :key="activity.id" class="rounded-xl border border-border p-4">
          <div class="flex items-start gap-3">
            <span class="sport-symbol" :style="sport(activity).style" aria-hidden="true"><component :is="sport(activity).icon" class="size-5" /></span>
            <div class="min-w-0 flex-1">
              <h3 class="break-words text-sm font-semibold leading-snug">{{ activity.name || sport(activity).type }}</h3>
              <p class="mt-1 break-words text-xs text-muted-foreground">{{ sport(activity).type }} · {{ startTime(activity) }}</p>
            </div>
          </div>
          <dl class="mt-4 grid grid-cols-2 gap-x-3 gap-y-3">
            <div v-for="metric in metrics(activity)" :key="metric.label" class="min-w-0">
              <dt class="text-[11px] text-muted-foreground">{{ metric.label }}</dt>
              <dd class="mt-1 break-words text-sm font-semibold tabular-nums">{{ metric.value }}</dd>
            </div>
          </dl>
        </article>
      </div>
      <div v-else-if="!selectedWorkouts.length" class="flex flex-col items-center rounded-xl bg-muted/50 px-4 py-10 text-center">
        <Activity class="mb-3 size-7 text-muted-foreground" aria-hidden="true" />
        <p class="text-sm font-medium">No activities on this day</p>
        <p class="mt-2 text-xs leading-relaxed text-muted-foreground">Select another day to explore your training.</p>
      </div>
    </DefineDayActivities>
    <!-- With en-GB, Reka's zero weekday offset starts the week on Monday. -->
    <CalendarRoot
      v-slot="{ grid, weekDays }"
      v-model:placeholder="visibleDate"
      :model-value="selectedDate"
      :week-starts-on="0"
      :is-date-unavailable="isDateUnavailable"
      locale="en-GB"
      weekday-format="short"
      calendar-label="Training activities"
      prevent-deselect
      class="activity-card training-calendar min-w-0"
      @update:model-value="selectDate">
      <Teleport defer :disabled="!controlsTarget" :to="controlsTarget || 'body'">
      <CalendarHeader class="flex flex-wrap items-center gap-3" :class="embedded ? 'p-4' : ''">
        <div class="flex items-center gap-1">
          <Button variant="outline" size="sm" class="mr-1" @click="goToToday">Today</Button>
          <CalendarPrev class="calendar-navigation" aria-label="Previous month">
            <ChevronLeft class="size-4" aria-hidden="true" />
          </CalendarPrev>
          <CalendarNext class="calendar-navigation" aria-label="Next month">
            <ChevronRight class="size-4" aria-hidden="true" />
          </CalendarNext>
        </div>
        <div class="min-w-0">
          <CalendarHeading class="text-sm font-semibold tracking-tight" />
        </div>
      </CalendarHeader>
      </Teleport>

      <CalendarGrid v-for="month in grid" :key="month.value.toString()" class="month-grid">
        <CalendarGridHead>
          <CalendarGridRow>
            <CalendarHeadCell v-for="day in weekDays" :key="day" class="weekday-heading">{{ day }}</CalendarHeadCell>
          </CalendarGridRow>
        </CalendarGridHead>
        <CalendarGridBody>
          <CalendarGridRow v-for="(week, index) in month.rows" :key="index">
            <CalendarCell v-for="date in week" :key="date.toString()" :date="date" class="day-cell" :data-workout-day="date.toString()" :class="{ 'is-selected': isSameDay(date, selectedDate), 'is-drop-target': moving.targetDay.value === date.toString() }">
              <div class="day-content" :data-outside-view="!isSameMonth(date, month.value) || undefined" @click="selectDayContent(date, $event)">
              <CalendarCellTrigger
                v-slot="{ today: isToday }"
                :day="date"
                :month="month.value"
                class="day-trigger"
                :aria-label="`${dateFormatter.format(date.toDate(timeZone))}, ${dayActivities(date).length} activities, ${dayWorkouts(date).length} planned runs`"
                :aria-controls="desktop ? detailsId : undefined"
                :aria-haspopup="desktop || isDateUnavailable(date) ? undefined : 'dialog'"
                @click="openDayDetails(date, $event)"
                @keydown.enter.space="openDayDetails(date, $event)">
                <span class="day-number" :class="{ 'day-number-today': isToday }">{{ date.day }}</span>
              </CalendarCellTrigger>
              <div v-if="dayWorkouts(date).length" class="planned-workouts">
                <button
                  v-for="workout in dayWorkouts(date)" :key="workout.id" type="button" class="planned-run" :data-workout-id="workout.id" :data-movable="moving.canMove(workout)" :class="{ 'can-move': moving.canMove(workout), 'is-completed': status(workout) === 'Completed', 'is-dragging': moving.dragging.value && moving.source.value?.id === workout.id }" :title="`${workout.kind} · ${status(workout)}${moving.canMove(workout) ? ' · Drag to today or a future day, or Alt + arrow keys' : ''}`" :aria-label="`${workout.kind} on ${workout.date}: ${status(workout)}`"
                  @pointerdown.stop="moving.start($event, workout)" @pointermove="moving.track" @pointerup="moving.finish" @pointercancel="moving.cancel" @lostpointercapture="moving.cancel" @dragstart.prevent
                  @click.stop="viewWorkout(workout, $event)" @keydown.stop="workoutKey($event, workout)">
                  <Check v-if="status(workout) === 'Completed'" class="size-3 shrink-0" aria-hidden="true" /><GripVertical v-else-if="moving.canMove(workout)" class="size-3 shrink-0" aria-hidden="true" />
                  <span class="truncate">{{ workout.kind }}</span>
                </button>
              </div>
                <span class="desktop-activities" :class="{ 'outside-activities': !isSameMonth(date, month.value) }" aria-hidden="true">
                  <span
                    v-for="activity in dayActivities(date).slice(0, 2)"
                    :key="activity.id"
                    class="calendar-entry"
                    :style="sport(activity).style"
                    :title="`${activity.name} · ${sport(activity).type} · ${formatDistance(activity.distance)}`">
                    <span class="entry-title">
                      <component :is="sport(activity).icon" class="size-3 shrink-0" />
                      <span class="truncate">{{ activity.name || sport(activity).type }}</span>
                    </span>
                    <span class="entry-distance">{{ formatDistance(activity.distance) }}</span>
                  </span>
                  <span v-if="dayActivities(date).length > 2" class="more-activities">+{{ dayActivities(date).length - 2 }} more</span>
                </span>
                <span v-if="dayActivities(date).length" class="mobile-activities" aria-hidden="true">
                  <component :is="sport(activity).icon" v-for="activity in dayActivities(date).slice(0, 2)" :key="activity.id" :style="sport(activity).style" class="sport-icon size-3 shrink-0" />
                  <span class="tabular-nums">{{ dayActivities(date).length }}</span>
                </span>
              </div>
            </CalendarCell>
          </CalendarGridRow>
        </CalendarGridBody>
      </CalendarGrid>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-3 py-3 text-xs text-muted-foreground sm:px-5">
        <span class="flex items-center gap-2"><span class="size-3 rounded-full border border-primary" aria-hidden="true" />Today</span>
        <span class="flex items-center gap-2"><span class="size-3 rounded-sm border border-primary bg-primary/10" aria-hidden="true" />Selected day</span>
        <span class="ml-auto">Select a day to see its activities</span>
      </div>
    </CalendarRoot>

    <section :id="detailsId" class="activity-card day-details hidden min-w-0 self-start p-4 sm:block sm:p-5" :aria-labelledby="headingId">
      <header class="mb-5 border-b border-border pb-4" aria-live="polite" aria-atomic="true">
        <p class="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Day details</p>
        <h2 :id="headingId" class="text-lg font-semibold leading-snug">{{ selectedDayLabel }}</h2>
        <p class="mt-2 text-sm text-muted-foreground">{{ selectedActivities.length }} {{ selectedActivities.length === 1 ? 'activity' : 'activities' }}</p>
      </header>
      <DayActivities />
    </section>

    <Dialog v-model:open="dayDialogOpen">
      <DialogContent @close-auto-focus="restoreDayFocus">
        <template #header>
        <DialogHeader>
          <DialogTitle>{{ selectedDayLabel }}</DialogTitle>
          <DialogDescription>{{ selectedActivities.length }} {{ selectedActivities.length === 1 ? 'activity' : 'activities' }}</DialogDescription>
        </DialogHeader>
        </template>
        <DayActivities />
        <template #footer>
          <DialogClose as-child><Button type="button" variant="outline">Close</Button></DialogClose>
        </template>
      </DialogContent>
    </Dialog>
    <WorkoutEditor v-model:open="workoutOpen" :workout="editingWorkout" :date="selectedDate.toString()" />
  </div>
</template>

<style scoped>
.training-calendar-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.embedded { container: embedded-calendar / inline-size; }
.embedded.training-calendar-layout { grid-template-columns: minmax(0, 1fr); }
.training-calendar { overflow: hidden; }
.calendar-navigation { display: inline-flex; width: 2.25rem; height: 2.25rem; align-items: center; justify-content: center; border: 1px solid hsl(var(--border)); border-radius: 0.5rem; }
.calendar-navigation:disabled { cursor: default; opacity: 0.4; }
.calendar-navigation:not(:disabled):hover { background: hsl(var(--muted)); }
.calendar-navigation:focus-visible, .day-trigger:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: -3px; }
.month-grid { width: 100%; table-layout: fixed; border-collapse: collapse; }
.weekday-heading { padding: 0.75rem 0.25rem; border-top: 1px solid hsl(var(--border)); background: hsl(var(--muted) / 0.5); font-size: 0.6875rem; font-weight: 500; color: hsl(var(--muted-foreground)); text-align: center; }
.day-cell { padding: 0; border-top: 1px solid hsl(var(--border)); border-right: 1px solid hsl(var(--border)); vertical-align: top; }
.day-cell:last-child { border-right: 0; }
.day-content { display: flex; flex-direction: column; gap: 0.375rem; min-width: 0; min-height: 4.5rem; height: 100%; padding: 0.375rem 0.125rem; cursor: pointer; }
.day-trigger { display: flex; justify-content: center; min-width: 0; width: 100%; cursor: pointer; }
.day-trigger:not([data-unavailable]):hover { background: hsl(var(--muted) / 0.6); }
.day-trigger[data-outside-view] { color: hsl(var(--muted-foreground)); background: hsl(var(--muted) / 0.3); }
.day-trigger[data-unavailable] { cursor: default; color: hsl(var(--muted-foreground)); }
.day-cell.is-selected { background: hsl(var(--primary) / 0.08); box-shadow: inset 0 0 0 1px hsl(var(--primary)); }
.day-cell.is-drop-target { background: hsl(var(--primary) / 0.16); box-shadow: inset 0 0 0 2px hsl(var(--primary)); }
.day-content[data-outside-view] { color: hsl(var(--muted-foreground)); background: hsl(var(--muted) / 0.3); }
.planned-workouts { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
.planned-run { display: flex; align-items: center; gap: 0.125rem; min-width: 0; max-width: 100%; min-height: 1.5rem; padding: 0.125rem 0.25rem; border: 1px dashed hsl(var(--primary)); border-radius: 0.25rem; color: hsl(var(--primary)); font-size: 0.625rem; text-align: left; }
.planned-run.can-move { cursor: grab; touch-action: none; user-select: none; }
.planned-run.is-dragging { opacity: 0.5; cursor: grabbing; }
.planned-run:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
.planned-run.is-completed, .workout-details.is-completed { border-style: solid; border-color: #16a34a; }
.planned-run.is-completed { color: #15803d; }
.dark .planned-run.is-completed { border-color: #4ade80; color: #86efac; }
.dark .workout-details.is-completed { border-color: #4ade80; }
.day-number { display: flex; align-items: center; justify-content: center; align-self: center; width: 1.625rem; height: 1.625rem; border: 1px solid transparent; border-radius: 50%; font-size: 0.75rem; font-weight: 500; }
.day-number-today { border-color: hsl(var(--primary)); color: hsl(var(--primary)); font-weight: 700; }
.desktop-activities { display: none; }
.mobile-activities { display: flex; justify-content: center; align-items: center; gap: 0.125rem; font-size: 0.625rem; }
.day-trigger[data-outside-view] .mobile-activities, .outside-activities { opacity: 0.5; }
.calendar-entry, .sport-symbol, .sport-icon { color: color-mix(in srgb, var(--sport-color) 65%, black); }
.calendar-entry, .sport-symbol { background: color-mix(in srgb, var(--sport-color) 12%, transparent); }
.dark .calendar-entry, .dark .sport-symbol, .dark .sport-icon { color: color-mix(in srgb, var(--sport-color) 60%, white); }
.sport-symbol { display: flex; align-items: center; justify-content: center; flex-shrink: 0; width: 2.25rem; height: 2.25rem; border-radius: 0.625rem; }
@media (min-width: 640px) {
  .weekday-heading { text-align: left; padding-left: 0.75rem; font-size: 0.75rem; }
  .day-content { min-height: 10rem; padding: 0.5rem; }
  .day-trigger { justify-content: flex-start; }
  .day-number { align-self: flex-start; font-size: 0.8125rem; }
  .desktop-activities { display: flex; flex-direction: column; gap: 0.375rem; min-width: 0; }
  .mobile-activities { display: none; }
  .calendar-entry { display: flex; flex-direction: column; gap: 0.125rem; min-width: 0; padding: 0.375rem; border-radius: 0.375rem; font-size: 0.6875rem; line-height: 1.25; }
  .entry-title { display: flex; align-items: center; gap: 0.25rem; min-width: 0; font-weight: 600; }
  .entry-distance { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.625rem; font-variant-numeric: tabular-nums; }
  .more-activities { font-size: 0.625rem; color: hsl(var(--muted-foreground)); padding-left: 0.25rem; }
}
@media (min-width: 1280px) {
  .training-calendar-layout { grid-template-columns: minmax(0, 1fr) 20rem; }
  .embedded.training-calendar-layout.side-details { grid-template-columns: minmax(0, 1fr) 20rem; }
}
@container embedded-calendar (max-width: 40rem) {
 .day-content { min-height: 5rem; padding: 0.25rem; }
 .desktop-activities { display: none; }
 .mobile-activities { display: flex; }
}
</style>
