import { sportId } from '#shared/utils/sports';
import type { ActivityModel, WeekBucket } from "#shared/types/domain";

/** Convert a browser-local calendar day into an inclusive UTC boundary. */
export function toLocalBoundary(date: string, endOfDay = false): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const value = new Date(`${date}T00:00:00`);
  if (Number.isNaN(value.getTime()) || toLocalDate(value.toISOString()) !== date) return null;
  if (endOfDay) value.setHours(23, 59, 59, 999);
  return value.toISOString();
}

/** Restore the original local day instead of slicing a UTC timestamp. */
export function toLocalDate(instant: string | null | undefined): string {
  if (typeof instant !== "string" || !instant.trim()) return "";
  // Date.parse normalizes impossible ISO days (for example 31 February).
  const parts = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(instant);
  if (parts) {
    const [, year, month, day] = parts;
    const calendarDate = new Date(`${year}-${month}-${day}T00:00:00Z`);
    if (Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== `${year}-${month}-${day}`) return "";
  }
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export const UNDATED_WEEK = "undated";

/** ISO week of the browser-local calendar day, including its ISO week-year. */
export function localISOWeekKey(instant: string | null | undefined): string | null {
  if (!toLocalDate(instant)) return null;
  const date = new Date(instant!);
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = thursday.getUTCDay() || 7;
  thursday.setUTCDate(thursday.getUTCDate() + 4 - weekday);
  const year = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `W${week}-${year}`;
}

/** Undated records can remain visible in the table, but never contribute to weeks. */
export function groupActivitiesByWeek(activities: ActivityModel[], includeUndated = false): Record<string, WeekBucket> {
  const grouped: Record<string, WeekBucket> = {};
  for (const activity of activities) {
    const week = localISOWeekKey(activity.start_date);
    if (!week && !includeUndated) continue;
    const key = week ?? UNDATED_WEEK;
    const bucket = grouped[key] ?? (grouped[key] = Object.assign([] as ActivityModel[], { summary: {} as Record<string, number> }));
    bucket.push(activity);
    const type = sportId(activity);
    if (week && type && typeof activity.distance === "number" && Number.isFinite(activity.distance) && activity.distance > 0) {
      bucket.summary[type] = (bucket.summary[type] ?? 0) + activity.distance;
    }
  }
  return grouped;
}

/** One local-day index supplies both calendar badges and selected-day rows. */
export function groupActivitiesByLocalDay(activities: ActivityModel[]): Record<string, ActivityModel[]> {
  const grouped: Record<string, ActivityModel[]> = {};
  for (const activity of activities) {
    const day = toLocalDate(activity.start_date);
    if (day) (grouped[day] ??= []).push(activity);
  }
  return grouped;
}
