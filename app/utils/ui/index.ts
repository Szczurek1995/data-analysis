import type { ActivityModel } from "../types/types";
import { toLocalDate } from "../activity-dates";

type ActivityMetrics = Partial<Pick<ActivityModel, "distance" | "moving_time" | "elapsed_time" | "type" | "sport_type">>;
function nonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function formatActivityDate(instant: string | null | undefined): string {
  const local = toLocalDate(instant);
  if (!local) return "-";
  const [year, month, day] = local.split("-");
  return `${day}/${month}/${year}`;
}

export function getActivitySeconds(activity: ActivityMetrics): number | null {
  return nonNegative(activity.moving_time) && activity.moving_time > 0
    ? activity.moving_time : nonNegative(activity.elapsed_time) ? activity.elapsed_time : null;
}

export function formatActivityTime(activity: ActivityMetrics): string {
  return formatDuration(getActivitySeconds(activity));
}

export function formatDuration(seconds: unknown): string {
  if (!nonNegative(seconds)) return "-";
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor(rounded % 3600 / 60);
  const remainder = rounded % 60;
  return [hours, minutes, remainder].map(value => String(value).padStart(2, "0")).join(":");
}

export function calculatePace(activity: ActivityMetrics): string {
  if (activity.type !== "Run" && activity.sport_type !== "Run") return "-";
  const seconds = getActivitySeconds(activity);
  if (!nonNegative(activity.distance) || activity.distance === 0 || seconds === null || seconds === 0) return "-";
  const totalSeconds = Math.round(seconds / (activity.distance / 1000));
  if (!Number.isFinite(totalSeconds)) return "-";
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}/km`;
}

/** Numeric kilometre text; kept for callers that supply their own unit. */
export function distanceComputed(distance: unknown): string {
  return nonNegative(distance) ? (distance / 1000).toFixed(2) : "-";
}

export function formatDistance(distance: unknown): string {
  const value = distanceComputed(distance);
  return value === "-" ? value : `${value}\u00A0km`;
}

/** Show deviations only when they are nonzero at the displayed precision. */
export function formatPlannedDifference(actual: unknown, planned: unknown, metric: 'distance' | 'seconds'): string {
  if (!nonNegative(actual) || !nonNegative(planned)) return '';
  const format = metric === 'distance' ? formatDistance : formatDuration;
  const delta = actual - planned;
  const value = format(Math.abs(delta));
  return value === format(0) ? '' : ` · Δ ${value} ${delta > 0 ? 'above' : 'below'} planned`;
}

export function formatMetric(value: unknown): string {
  return nonNegative(value) ? String(value) : "-";
}

export function formatHeartrate(average: unknown, maximum: unknown): string {
  return `${formatMetric(average)}/${formatMetric(maximum)}`;
}
