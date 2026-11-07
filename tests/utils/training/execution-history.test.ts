import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityModel } from '#shared/types/domain';
import type { PlannedWorkout } from '#shared/types/training';
import { buildExecutionHistory } from '../../../app/utils/training/execution-history';
import { weeklyExecution } from '../../../app/utils/training/metrics';

const now = new Date('2026-11-07T12:00:00');
const workout = (id: string, fields: Partial<PlannedWorkout> = {}): PlannedWorkout => ({ id, date: '2026-11-04', kind: 'Easy', description: '', distance: 6000, seconds: 1800, planId: null, activityId: null, skipped: false, notes: '', effort: null, ...fields });
const activity = (id: number, fields: Partial<ActivityModel> = {}): ActivityModel => ({ id, name: 'Completed', start_date: '2026-10-01T12:00:00', type: 'Run', sport_type: 'TrailRun', distance: 5000, moving_time: 1500, elapsed_time: 1800, average_heartrate: 140, max_heartrate: 160, total_elevation_gain: 20, ...fields });
beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());

describe('Training execution history', () => {
  it('counts every status, excludes future plans, and retains the entire planned target', () => {
    const result = buildExecutionHistory([
      workout('done', { activityId: 1 }), workout('skip', { skipped: true }), workout('review'),
      workout('today', { date: '2026-11-07' }), workout('future', { date: '2026-11-08' }),
    ], [activity(1), activity(2)], 4, 'Run', now);
    expect(result.weeks).toHaveLength(4);
    expect(result.range).toEqual({ start: '2026-10-12', end: '2026-11-07' });
    expect(result.summary).toMatchObject({ count: 4, percent: 25, statuses: { Completed: 1, Skipped: 1, 'Needs review': 1, Planned: 1 }, seconds: { planned: 7200, actual: 1500, targets: 4, notCompleted: 3 } });
    expect(result.summary.sports[0]).toMatchObject({ sport: 'Run', planned: 24000, actual: 5000 });
    expect(result.weeks.at(-1)).toMatchObject({ partial: true, range: { start: '2026-11-02', end: '2026-11-07' } });
  });
  it('assigns a linked activity outside the filter to the planned date and ignores unrelated Strava sessions', () => {
    const result = buildExecutionHistory([workout('done', { activityId: 1 })], [activity(1), activity(2, { distance: 100000 })], 'custom', 'Run', now, { start: '2026-11-04', end: '2026-11-04' });
    expect(result.weeks).toHaveLength(1);
    expect(result.weeks[0]).toMatchObject({ key: '2026-11-02', partial: true, range: { start: '2026-11-04', end: '2026-11-04' } });
    expect(result.summary.sports[0]?.actual).toBe(5000);
    expect(result.weeks[0]?.entries[0]?.activity?.start_date).toBe('2026-10-01T12:00:00');
  });
  it('distinguishes missing targets, missing actuals, and uncompleted workouts without manufacturing zero', () => {
    const result = buildExecutionHistory([
      workout('missing-actual', { activityId: 1 }), workout('no-target', { activityId: 2, distance: null, seconds: null }), workout('unlinked'),
    ], [activity(1, { distance: Number.NaN, moving_time: Number.NaN, elapsed_time: Number.NaN }), activity(2)], 12, 'all', now);
    expect(result.summary.seconds).toEqual({ planned: 3600, actual: null, targets: 2, missingTarget: 1, missingActual: 1, notCompleted: 1 });
    expect(result.summary.sports[0]).toMatchObject({ planned: 12000, actual: null, missingTarget: 1, missingActual: 1 });
    const zero = buildExecutionHistory([workout('zero', { activityId: 3 })], [activity(3, { distance: 0, moving_time: 0, elapsed_time: 0 })], 12, 'all', now);
    expect(zero.summary.seconds.actual).toBe(0);
    expect(zero.summary.sports[0]?.actual).toBe(0);
  });
  it('keeps valid partial actual totals and reports incomplete metric coverage', () => {
    const result = buildExecutionHistory([workout('one', { activityId: 1 }), workout('two', { activityId: 2 })], [activity(1), activity(2, { distance: Number.NaN, moving_time: Number.NaN, elapsed_time: 2100 })], 12, 'all', now);
    expect(result.summary.seconds).toMatchObject({ actual: 3600, missingActual: 0 });
    expect(result.summary.sports[0]).toMatchObject({ actual: 5000, missingActual: 1 });
  });
  it('groups sport aliases and legacy runs, keeps distances separate, and rejects wrong-sport or missing links', () => {
    const rows = [workout('legacy', { activityId: 1 }), workout('ride', { sport: 'Ride', activityId: 2 }), workout('swim', { sport: 'Swim', activityId: 3, distance: 1000 }), workout('wrong', { activityId: 2 }), workout('deleted', { activityId: 99 })];
    const activities = [activity(1), activity(2, { type: 'Ride', sport_type: 'VirtualRide', distance: 20000 }), activity(3, { type: 'Swim', sport_type: 'Swim', distance: 800 })];
    const result = buildExecutionHistory(rows, activities, 4, 'all', now);
    expect(result.summary.statuses).toMatchObject({ Completed: 3, 'Needs review': 2 });
    expect(result.summary.sports.map(row => [row.sport, row.actual])).toEqual([['Run', 5000], ['Ride', 20000], ['Swim', 800]]);
    expect(buildExecutionHistory(rows, activities, 4, 'TrailRun', now).summary.count).toBe(3);
    expect(buildExecutionHistory(rows, activities, 4, 'Ride', now).summary.count).toBe(1);
  });
  it('includes empty weeks without displaying a completion percentage', () => {
    const result = buildExecutionHistory([], [], 4, 'all', now);
    expect(result.weeks).toHaveLength(4);
    expect(result.summary).toMatchObject({ count: 0, percent: null, seconds: { planned: null, actual: null } });
    expect(result.weeks.every(row => row.summary.percent === null)).toBe(true);
    expect(buildExecutionHistory([], [], 'all', 'all', now).weeks).toEqual([]);
  });
  it('starts All history from the first matching planned workout and stays weekly across gaps', () => {
    const result = buildExecutionHistory([workout('old', { date: '2026-10-20' }), workout('ride', { date: '2020-01-01', sport: 'Ride' }), workout('future', { date: '2026-11-09' })], [], 'all', 'Run', now);
    expect(result.range.start).toBe('2026-10-20');
    expect(result.weeks.map(row => row.key)).toEqual(['2026-10-19', '2026-10-26', '2026-11-02']);
    expect(result.weeks[1]?.summary.count).toBe(0);
  });
  it('clips custom boundaries across the ISO year and retains stable Monday weeks', () => {
    const result = buildExecutionHistory([workout('year', { date: '2027-01-01' }), workout('outside', { date: '2026-12-29' })], [], 'custom', 'all', new Date('2027-01-10T12:00:00'), { start: '2026-12-30', end: '2027-01-05' });
    expect(result.weeks.map(row => [row.key, row.range, row.partial])).toEqual([
      ['2026-12-28', { start: '2026-12-30', end: '2027-01-03' }, true],
      ['2027-01-04', { start: '2027-01-04', end: '2027-01-05' }, true],
    ]);
    expect(result.summary.count).toBe(1);
  });
  it('uses calendar weeks across both DST changes', () => {
    for (const [start, end, keys] of [
      ['2026-03-23', '2026-04-05', ['2026-03-23', '2026-03-30']],
      ['2026-10-19', '2026-11-01', ['2026-10-19', '2026-10-26']],
    ] as const) {
      const result = buildExecutionHistory([], [], 'custom', 'all', now, { start, end });
      expect(result.weeks.map(row => row.key)).toEqual(keys);
      expect(result.weeks.every(row => !row.partial)).toBe(true);
    }
  });
  it('preserves the existing matched-target calendar summary including future planned workouts', () => {
    const rows = [workout('done', { activityId: 1 }), workout('skipped', { skipped: true }), workout('future', { date: '2026-11-08' })];
    expect(weeklyExecution(rows, [activity(1)], now)).toMatchObject({ count: 3, completed: 1, skipped: 1, review: 0, distance: { planned: 6000, actual: 5000, count: 1 }, seconds: { planned: 1800, actual: 1500, count: 1 } });
  });
});
