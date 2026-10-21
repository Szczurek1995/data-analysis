<script setup lang="ts">
import { computed, ref, shallowRef, watch, useId } from 'vue';
import { createReusableTemplate, useMediaQuery } from '@vueuse/core';
import { endOfMonth, getLocalTimeZone, isSameDay, today, type DateValue } from '@internationalized/date';
import {
  CalendarRoot, CalendarHeader, CalendarHeading, CalendarPrev, CalendarNext,
  CalendarGrid, CalendarGridHead, CalendarGridBody, CalendarGridRow,
  CalendarHeadCell, CalendarCell, CalendarCellTrigger,
} from 'reka-ui';
import { Activity, Bike, ChevronLeft, ChevronRight, Dumbbell, Footprints, Waves } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { ActivityModel } from '~/utils/types/types';
import { groupActivitiesByLocalDay } from '~/utils/activity-dates';
import { calculatePace, formatActivityTime, formatDistance, formatHeartrate, formatMetric } from '~/utils/ui';

const props = defineProps<{ activities: ActivityModel[]; controlsTarget?: string; embedded?: boolean; sideDetails?: boolean }>();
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
  return activitiesByDay.value[date.toString()] ?? [];
}
function isDateUnavailable(date: DateValue): boolean {
  return date.compare(endOfMonth(today(timeZone))) > 0
    || (!isSameDay(date, today(timeZone)) && dayActivities(date).length === 0);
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
  const type = activity.type || activity.sport_type || 'Activity';
  if (/run|walk|hike/i.test(type)) return { type, icon: Footprints, className: 'sport-foot' };
  if (/ride|cycl/i.test(type)) return { type, icon: Bike, className: 'sport-bike' };
  if (/swim/i.test(type)) return { type, icon: Waves, className: 'sport-swim' };
  if (/weight|workout|strength/i.test(type)) return { type, icon: Dumbbell, className: 'sport-strength' };
  return { type, icon: Activity, className: 'sport-other' };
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
  <div class="training-calendar-layout" :class="{ embedded, 'side-details': sideDetails }">
    <DefineDayActivities>
      <div v-if="selectedActivities.length" class="space-y-3">
        <article v-for="activity in selectedActivities" :key="activity.id" class="rounded-xl border border-border p-4">
          <div class="flex items-start gap-3">
            <span class="sport-symbol" :class="sport(activity).className" aria-hidden="true"><component :is="sport(activity).icon" class="size-5" /></span>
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
      <div v-else class="flex flex-col items-center rounded-xl bg-muted/50 px-4 py-10 text-center">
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
      :max-value="endOfMonth(today(timeZone))"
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
            <CalendarCell v-for="date in week" :key="date.toString()" :date="date" class="day-cell">
              <CalendarCellTrigger
                v-slot="{ today: isToday, outsideView }"
                :day="date"
                :month="month.value"
                class="day-trigger"
                :aria-label="`${dateFormatter.format(date.toDate(timeZone))}, ${dayActivities(date).length} activities`"
                :aria-controls="desktop ? detailsId : undefined"
                :aria-haspopup="desktop || isDateUnavailable(date) ? undefined : 'dialog'"
                @click="openDayDetails(date, $event)"
                @keydown.enter.space="openDayDetails(date, $event)">
                <span class="day-number" :class="{ 'day-number-today': isToday }">{{ date.day }}</span>
                <span class="desktop-activities" :class="{ 'outside-activities': outsideView }" aria-hidden="true">
                  <span
                    v-for="activity in dayActivities(date).slice(0, 2)"
                    :key="activity.id"
                    class="calendar-entry"
                    :class="sport(activity).className"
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
                  <component :is="sport(activity).icon" v-for="activity in dayActivities(date).slice(0, 2)" :key="activity.id" class="size-3 shrink-0 text-primary" />
                  <span class="tabular-nums">{{ dayActivities(date).length }}</span>
                </span>
              </CalendarCellTrigger>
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
.day-trigger { display: flex; flex-direction: column; gap: 0.375rem; min-width: 0; min-height: 4.5rem; height: 100%; padding: 0.375rem 0.125rem; cursor: pointer; }
.day-trigger:not([data-unavailable]):hover { background: hsl(var(--muted) / 0.6); }
.day-trigger[data-outside-view] { color: hsl(var(--muted-foreground)); background: hsl(var(--muted) / 0.3); }
.day-trigger[data-unavailable] { cursor: default; color: hsl(var(--muted-foreground)); }
.day-trigger[data-selected] { background: hsl(var(--primary) / 0.08); box-shadow: inset 0 0 0 1px hsl(var(--primary)); }
.day-number { display: flex; align-items: center; justify-content: center; align-self: center; width: 1.625rem; height: 1.625rem; border: 1px solid transparent; border-radius: 50%; font-size: 0.75rem; font-weight: 500; }
.day-number-today { border-color: hsl(var(--primary)); color: hsl(var(--primary)); font-weight: 700; }
.desktop-activities { display: none; }
.mobile-activities { display: flex; justify-content: center; align-items: center; gap: 0.125rem; font-size: 0.625rem; }
.day-trigger[data-outside-view] .mobile-activities, .outside-activities { opacity: 0.5; }
.calendar-entry, .sport-symbol { color: hsl(var(--sport-color)); background: hsl(var(--sport-color) / 0.1); }
.sport-foot { --sport-color: 17 88% 40%; }
.sport-bike { --sport-color: 173 75% 28%; }
.sport-swim { --sport-color: 210 80% 42%; }
.sport-strength { --sport-color: 270 55% 45%; }
.sport-other { --sport-color: var(--muted-foreground); }
.dark .sport-foot { --sport-color: 25 95% 65%; }
.dark .sport-bike { --sport-color: 173 65% 60%; }
.dark .sport-swim { --sport-color: 210 85% 70%; }
.dark .sport-strength { --sport-color: 270 75% 75%; }
.sport-symbol { display: flex; align-items: center; justify-content: center; flex-shrink: 0; width: 2.25rem; height: 2.25rem; border-radius: 0.625rem; }
@media (min-width: 640px) {
  .weekday-heading { text-align: left; padding-left: 0.75rem; font-size: 0.75rem; }
  .day-trigger { min-height: 10rem; padding: 0.5rem; }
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
 .day-trigger { min-height: 5rem; padding: 0.25rem; }
 .desktop-activities { display: none; }
 .mobile-activities { display: flex; }
}
</style>
