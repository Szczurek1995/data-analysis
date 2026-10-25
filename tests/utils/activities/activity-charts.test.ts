import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { buildActivityChartData, activityTypeColor, chartAxisTickLimit } from '../../../app/utils/activities/activity-charts';
import { getActivitySeconds, formatDuration } from '../../../app/utils/formatting';
import type { ActivityModel } from '#shared/types/domain';

beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());
const now = new Date('2026-10-11T12:00:00Z');
const activity = (id: number, start_date: string, fields: Partial<ActivityModel> = {}) => ({
  id, start_date, name: 'Activity ' + id, type: 'Run', sport_type: 'Run', distance: 1000, moving_time: 300,
  ...fields,
} as ActivityModel);

describe('Activity chart aggregation', () => {
  it('shows more axis labels when a chart has more actual space', () => {
    expect(chartAxisTickLimit(375)).toBe(5);
    expect(chartAxisTickLimit(900)).toBe(12);
    expect(chartAxisTickLimit(1800)).toBe(18);
    expect(chartAxisTickLimit(100)).toBe(2);
    expect(chartAxisTickLimit(0)).toBe(6);
  });
  it('includes four local Monday weeks and both date boundaries through today', () => {
    const data = buildActivityChartData([
      activity(1, '2026-09-13T22:00:00Z'), activity(2, '2026-09-13T21:59:59Z'),
      activity(3, '2026-10-11T21:59:59Z'), activity(4, '2026-10-11T22:00:00Z'),
    ], 4, 'all', now);
    expect(data.buckets.map(b => b.key)).toEqual(['2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']);
    expect(data.buckets.map(b => b.count)).toEqual([1, 0, 0, 1]);
    expect(data.summary).toEqual({ count: 2, distance: 2000, seconds: 600 });
    expect(data.buckets.at(-1)).toMatchObject({ partial: true, end: '2026-10-11' });
  });
  it.each([4, 12, 52] as const)('creates exactly %s consecutive weeks including empty weeks', period => {
    const data = buildActivityChartData([], period, 'all', now);
    expect(data.buckets).toHaveLength(period);
    expect(data.buckets.every(b => b.distance === 0 && b.seconds === 0)).toBe(true);
    expect(data.summary).toEqual({ count: 0, distance: null, seconds: null });
  });
  it('keeps ISO week-years and local midnight consistent', () => {
    const data = buildActivityChartData([activity(1, '2021-01-03T23:30:00Z')], 4, 'all', new Date('2021-01-04T12:00:00Z'));
    expect(data.buckets.at(-2)?.label).toBe('W53-2020');
    expect(data.buckets.at(-1)).toMatchObject({ label: 'W1-2021', key: '2021-01-04', count: 1 });
  });
  it.each([
    ['2026-03-30T12:00:00Z', ['2026-03-09', '2026-03-16', '2026-03-23', '2026-03-30'], '2026-03-29T22:15:00Z'],
    ['2026-10-26T12:00:00Z', ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26'], '2026-10-25T23:15:00Z'],
  ])('uses calendar arithmetic across DST at %s', (reference, keys, instant) => {
    const data = buildActivityChartData([activity(1, instant)], 4, 'all', new Date(reference));
    expect(data.buckets.map(b => b.key)).toEqual(keys);
    expect(data.buckets.at(-1)?.count).toBe(1);
  });
  it('groups all history chronologically by local month, filling empty months', () => {
    const data = buildActivityChartData([
      activity(1, '2021-03-01T12:00:00Z'), activity(2, '2020-12-31T23:30:00Z'),
      activity(3, 'invalid'), activity(4, '2021-02-31T12:00:00Z'), activity(5, '2021-04-01T12:00:00Z'),
    ], 'all', 'all', new Date('2021-03-10T12:00:00Z'));
    expect(data.monthly).toBe(true);
    expect(data.buckets.map(b => [b.key, b.label, b.count])).toEqual([['2021-01', '01/2021', 1], ['2021-02', '02/2021', 0], ['2021-03', '03/2021', 1]]);
    expect(data.summary.count).toBe(2);
    expect(buildActivityChartData([], 'all', 'all', now).buckets).toEqual([]);
  });
  it('distinguishes missing metrics, zero metrics and empty weeks', () => {
    const data = buildActivityChartData([
      activity(1, '2026-10-05T12:00:00Z', { distance: Number.NaN, moving_time: Number.NaN }),
      activity(2, '2026-09-28T12:00:00Z', { distance: 0, moving_time: 0, elapsed_time: 0 }),
    ], 4, 'all', now);
    expect(data.buckets[0]).toMatchObject({ count: 0, distance: 0, seconds: 0 });
    expect(data.buckets[2]).toMatchObject({ count: 1, distance: 0, seconds: 0 });
    expect(data.buckets[3]).toMatchObject({ count: 1, distance: null, seconds: null });
    expect(data.summary).toEqual({ count: 2, distance: 0, seconds: 0 });
    const missing = buildActivityChartData([activity(3, '2026-10-05T12:00:00Z', { distance: Infinity, moving_time: -1 })], 4, 'all', now);
    expect(missing.summary).toEqual({ count: 1, distance: null, seconds: null });
  });
  it('totals available values independently and prefers moving time with elapsed fallback', () => {
    const data = buildActivityChartData([
      activity(1, '2026-10-05T12:00:00Z', { moving_time: 90061, elapsed_time: 100000 }),
      activity(2, '2026-10-05T12:00:00Z', { distance: -1, moving_time: 0, elapsed_time: 600 }),
      activity(3, '2026-10-05T12:00:00Z', { distance: 0, moving_time: Number.NaN, elapsed_time: Number.NaN }),
    ], 4, 'all', now);
    expect(data.summary).toEqual({ count: 3, distance: 1000, seconds: 90661 });
    expect(formatDuration(data.summary.seconds)).toBe('25:11:01');
    expect(getActivitySeconds({ moving_time: 0, elapsed_time: 0 })).toBe(0);
  });
  it('filters all statistics by type and keeps type colours stable', () => {
    const rows = [activity(1, '2026-10-05T12:00:00Z'), activity(2, '2026-10-05T12:00:00Z', { type: '', sport_type: 'Ride', distance: 5000 })];
    const all = buildActivityChartData(rows, 4, 'all', now);
    expect(all.types.map(t => [t.type, t.count, t.percentage])).toEqual([['Ride', 1, 50], ['Run', 1, 50]]);
    const ride = buildActivityChartData(rows, 4, 'Ride', now);
    expect(ride.summary).toEqual({ count: 1, distance: 5000, seconds: 300 });
    expect(ride.types[0]).toMatchObject({ color: all.types[0]!.color, percentage: 100 });
    expect(buildActivityChartData(rows, 4, 'Swim', now).summary.count).toBe(0);
    expect(activityTypeColor('VirtualRide')).toBe(activityTypeColor('VirtualRide'));
    expect(activityTypeColor('toString')).toMatch(/^#[a-f0-9]{6}$/);
  });
});
