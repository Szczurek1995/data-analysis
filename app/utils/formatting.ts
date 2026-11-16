import { activitySeconds, sportDefinition } from '#shared/utils/sports';
import type { ActivityModel } from "#shared/types/domain";
import { toLocalDate } from "./activities/activity-dates";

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
  return activitySeconds(activity);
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
  const sport = sportDefinition(activity);
  if (!sport.motion) return '-';
  const seconds = getActivitySeconds(activity);
  if (!nonNegative(activity.distance) || activity.distance === 0 || seconds === null || seconds === 0) return "-";
  if (sport.motion === 'speed') return (activity.distance / seconds * 3.6).toFixed(1) + ' km/h';
  const totalSeconds = Math.round(seconds / (activity.distance / (sport.unit === 'm' ? 100 : 1000)));
  if (!Number.isFinite(totalSeconds)) return "-";
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}/${sport.unit === "m" ? "100 m" : "km"}`;
}

/** Numeric kilometre text; kept for callers that supply their own unit. */
export function distanceComputed(distance: unknown): string {
  return nonNegative(distance) ? (distance / 1000).toFixed(2) : "-";
}

export function formatDistance(distance: unknown): string {
  const value = distanceComputed(distance);
  return value === "-" ? value : `${value}\u00A0km`;
}

const trainingNumber = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 3, useGrouping: false });

/** Readable targets in an analysis, independent of the sport's input unit. */
export function formatTrainingDistance(meters: unknown): string {
  if (!nonNegative(meters)) return '-';
  return meters < 1000 ? `${trainingNumber.format(meters)}\u00A0m` : `${trainingNumber.format(meters / 1000)}\u00A0km`;
}

export function formatTrainingDuration(seconds: unknown): string {
  if (!nonNegative(seconds)) return '-';
  const totalMinutes = Math.round(seconds / 60 * 100) / 100;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round((totalMinutes % 60) * 100) / 100;
  return hours ? `${hours}h${minutes ? ` ${trainingNumber.format(minutes)}min` : ''}` : `${trainingNumber.format(minutes)}min`;
}

/** Show deviations only when they are nonzero at the displayed precision. */
export function formatPlannedDifference(actual: unknown, planned: unknown, metric: 'distance' | 'seconds', sport = 'Run'): string {
  if (!nonNegative(actual) || !nonNegative(planned)) return '';
  const format = metric === 'distance' ? (value: unknown) => formatSportDistance(value, sport) : formatDuration;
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

export function formatSportDistance(distance: unknown, sport: string): string {
  return sportDefinition(sport).unit === 'm' ? (nonNegative(distance) ? String(Math.round(distance)) + ' m' : '-') : formatDistance(distance);
}
