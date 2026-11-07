import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityModel } from '#shared/types/domain';
import { buildComparisonPeriod } from '../../../app/utils/training/period-comparison';

beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());

const row = (date: string, fields: Partial<ActivityModel> = {}): ActivityModel => ({
  id: 1, name: 'Training', type: 'Run', sport_type: 'Run', start_date: date + 'T12:00:00',
  distance: 5000, moving_time: 1500, elapsed_time: 1600, average_heartrate: 140, max_heartrate: 170, total_elevation_gain: 20, ...fields,
});

describe('Daily period comparison', () => {
  it('aligns by day number without extending a shorter period', () => {
    const rows = [row('2026-01-01'), row('2026-01-03', { id: 2 }), row('2026-02-01', { id: 3, distance: 2000 })];
    const a = buildComparisonPeriod(rows, { start: '2026-01-01', end: '2026-01-03' }, 'Run');
    const b = buildComparisonPeriod(rows, { start: '2026-02-01', end: '2026-02-01' }, 'Run');
    expect(a.days.map(day => day.distance)).toEqual([5000, 0, 5000]);
    expect(b.days.map(day => day.distance)).toEqual([2000]);
    expect(a.rows.map(activity => activity.id)).toEqual([1, 2]);
    expect(a.summary.distance).toBe(a.days.reduce((sum, day) => sum + day.distance!, 0));
  });

  it('distinguishes empty days from missing values and uses valid partial data consistently with totals', () => {
    const missing = row('2026-01-02', { distance: Number.NaN, moving_time: Number.NaN, elapsed_time: Number.NaN });
    const period = buildComparisonPeriod([missing, row('2026-01-03', { distance: -1 }), row('2026-01-03')], { start: '2026-01-01', end: '2026-01-03' }, 'Run');
    expect(period.days).toEqual([
      { date: '2026-01-01', distance: 0, seconds: 0, count: 0 },
      { date: '2026-01-02', distance: null, seconds: null, count: 1 },
      { date: '2026-01-03', distance: 5000, seconds: 3000, count: 2 },
    ]);
    expect(period.summary).toMatchObject({ distance: 5000, seconds: 3000, count: 3 });
  });

  it('uses sport families, includes both endpoints and excludes undated and out-of-range activities', () => {
    const rows = [row('2026-01-01', { sport_type: 'TrailRun' }), row('2026-01-02', { id: 2, type: 'Ride', sport_type: 'Ride' }), row('2026-01-03', { id: 3 }), row('2026-01-04'), row('invalid')];
    const range = { start: '2026-01-01', end: '2026-01-03' };
    expect(buildComparisonPeriod(rows, range, 'Run').summary.count).toBe(2);
    expect(buildComparisonPeriod(rows, range, 'all').summary.count).toBe(3);
    expect(buildComparisonPeriod([], range, 'Run').days.map(day => day.count)).toEqual([0, 0, 0]);
  });

  it.each([
    ['2026-12-31', '2027-01-02', ['2026-12-31', '2027-01-01', '2027-01-02']],
    ['2024-02-28', '2024-03-01', ['2024-02-28', '2024-02-29', '2024-03-01']],
    ['2026-03-28', '2026-03-30', ['2026-03-28', '2026-03-29', '2026-03-30']],
    ['2026-10-24', '2026-10-26', ['2026-10-24', '2026-10-25', '2026-10-26']],
  ])('keeps calendar days across %s – %s', (start, end, expected) => {
    expect(buildComparisonPeriod([], { start, end }, 'Run').days.map(day => day.date)).toEqual(expected);
  });

  it('does not build data for reversed or impossible ranges', () => {
    for (const range of [{ start: '2026-02-30', end: '2026-03-02' }, { start: '2026-02-02', end: '2026-02-01' }]) {
      expect(buildComparisonPeriod([], range, 'all')).toMatchObject({ days: [], rows: [] });
    }
  });
});
