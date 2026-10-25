import { sportId, matchesSport } from '#shared/utils/sports';
import type { ActivityModel } from '#shared/types/domain';
import { toLocalDate, localISOWeekKey } from './activity-dates';
import { getActivitySeconds } from '../formatting';
import { validActivityRange, type ActivityDateRange } from './activity-filters';

export type ChartPeriod = 4 | 12 | 52 | 'all' | 'custom';
export function chartAxisTickLimit(width: number): number {
  return width > 0 ? Math.max(2, Math.min(18, Math.floor(width / 75))) : 6;
}
export interface ActivityChartBucket {
  key: string;
  label: string;
  start: string;
  end: string;
  partial: boolean;
  count: number;
  distance: number | null;
  seconds: number | null;
}
export interface ActivityChartData {
  buckets: ActivityChartBucket[];
  summary: { count: number; distance: number | null; seconds: number | null };
  types: { type: string; count: number; percentage: number; color: string }[];
  monthly: boolean;
}

const sportColors: Record<string, string> = {
  Run: '#ea580c', Ride: '#0891b2', Swim: '#2563eb', Walk: '#059669',
  Hike: '#a16207', WeightTraining: '#7c3aed', Workout: '#db2777', Yoga: '#0d9488',
  TrailRun: '#dc2626', VirtualRun: '#be123c', VirtualRide: '#4f46e5', EBikeRide: '#65a30d',
};
export function activityTypeColor(type: string): string {
  if (Object.hasOwn(sportColors, type)) return sportColors[type]!;
  let hash = 0;
  for (const letter of type) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  // Stable individual colours rather than repeating a short palette for other sports.
  const hue = (hash % 3600) / 10;
  const saturation = (60 + ((hash >>> 12) % 16)) / 100;
  const lightness = (38 + ((hash >>> 20) % 12)) / 100;
  const amplitude = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    const value = lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}
export function activityType(activity: ActivityModel): string {
  return sportId(activity);
}
const dayDate = (day: string) => new Date(day + 'T12:00:00');
const dateKey = (date: Date) => toLocalDate(date.toISOString());
function monday(date: Date): Date {
  const value = new Date(date);
  value.setDate(value.getDate() - ((value.getDay() + 6) % 7));
  return value;
}
function metricTotal(values: Array<number | null>): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? present.reduce((sum, value) => sum + value, 0) : null;
}

export function activityPeriodBounds(period: ChartPeriod, now = new Date(), range?: ActivityDateRange) {
  const today = dateKey(now);
  if (period === 'custom' && validActivityRange(range, now)) return { start: range.start, end: range.end, monthly: (Date.parse(range.end) - Date.parse(range.start)) / 86400000 + 1 > 366 };
  const start = monday(dayDate(today));
  if (period !== 'all') start.setDate(start.getDate() - ((typeof period === 'number' ? period : 12) - 1) * 7);
  return { start: period === 'all' ? '' : dateKey(start), end: today, monthly: period === 'all' };
}

export function filterActivitiesByPeriod(activities: ActivityModel[], period: ChartPeriod, selectedType = 'all', now = new Date(), includeUndated = false, range?: ActivityDateRange): ActivityModel[] {
  const bounds = activityPeriodBounds(period, now, range);
  return activities.filter(activity => {
    const day = toLocalDate(activity.start_date);
    if (!day) return includeUndated && period === 'all' && (selectedType === 'all' || matchesSport(activity, selectedType));
    return day && day <= bounds.end && (!bounds.start || day >= bounds.start) && (selectedType === 'all' || matchesSport(activity, selectedType));
  });
}

/** Local calendar arithmetic keeps buckets stable across DST and ISO week-years. */
export function buildActivityChartData(activities: ActivityModel[], period: ChartPeriod = 12, selectedType = 'all', now = new Date(), range?: ActivityDateRange): ActivityChartData {
  const bounds = activityPeriodBounds(period, now, range);
  const monthly = bounds.monthly;
  const rows = filterActivitiesByPeriod(activities, period, selectedType, now, false, range).map(activity => ({ activity, day: toLocalDate(activity.start_date) }));
  const byBucket = new Map<string, ActivityModel[]>();
  const typeCounts = new Map<string, number>();
  for (const { activity, day } of rows) {
    const key = monthly ? day.slice(0, 7) : dateKey(monday(dayDate(day)));
    const bucket = byBucket.get(key) ?? [];
    bucket.push(activity);
    byBucket.set(key, bucket);
    const type = activityType(activity);
    typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1);
  }
  const buckets: ActivityChartBucket[] = [];
  if (period !== 'all' || rows.length) {
    const first = bounds.start || rows.map(row => row.day).sort()[0]!;
    const cursor = monthly ? dayDate(first.slice(0, 7) + '-01') : monday(dayDate(first));
    while (dateKey(cursor) <= bounds.end) {
      const bucketStart = dateKey(cursor);
      const key = monthly ? bucketStart.slice(0, 7) : bucketStart;
      const next = new Date(cursor);
      if (monthly) next.setMonth(next.getMonth() + 1);
      else next.setDate(next.getDate() + 7);
      const last = new Date(next);
      last.setDate(last.getDate() - 1);
      const bucketEnd = dateKey(last);
      const records = byBucket.get(key) ?? [];
      const distances = records.map(record => typeof record.distance === 'number' && Number.isFinite(record.distance) && record.distance >= 0 ? record.distance : null);
      const durations = records.map(record => getActivitySeconds(record));
      buckets.push({
        key,
        label: monthly ? key.split('-').reverse().join('/') : localISOWeekKey(cursor.toISOString())!,
        start: bounds.start && bucketStart < bounds.start ? bounds.start : bucketStart,
        end: bucketEnd > bounds.end ? bounds.end : bucketEnd,
        partial: (!!bounds.start && bucketStart < bounds.start) || bucketEnd > bounds.end || (period !== 'custom' && bucketEnd === bounds.end),
        count: records.length,
        distance: records.length ? metricTotal(distances) : 0,
        seconds: records.length ? metricTotal(durations) : 0,
      });
      cursor.setTime(next.getTime());
    }
  }
  const types = [...typeCounts.entries()].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)).map(([type, count]) => ({
    type, count, percentage: count / rows.length * 100, color: activityTypeColor(type),
  }));
  // Empty buckets must not turn a completely missing metric into a valid total.
  const occupied = buckets.filter(bucket => bucket.count > 0);
  return { buckets, types, monthly, summary: {
    count: rows.length,
    distance: metricTotal(occupied.map(bucket => bucket.distance)),
    seconds: metricTotal(occupied.map(bucket => bucket.seconds)),
  } };
}
