import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityModel } from '../../../shared/types/domain';
import type { PlannedWorkout } from '../../../shared/types/training';
import { comparisonPreset, currentRange, difference, goalProgress, matchingActivities, activitySummary, activitiesInRange, shiftDay, weeklyExecution, workoutStatus } from '../../../app/utils/training/metrics';
import { parsePlanResponse, validDay, validateGoal, validateWorkout } from '../../../shared/utils/training';

beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());
const run = (id: number, date = '2026-10-24T10:00:00Z', fields: Partial<ActivityModel> = {}): ActivityModel => ({ id, name: `Run ${id}`, type: 'Run', sport_type: 'Run', start_date: date, distance: 5000, moving_time: 1500, elapsed_time: 1600, average_heartrate: 140, max_heartrate: 160, total_elevation_gain: 20, ...fields });
const workout = (fields: Partial<PlannedWorkout> = {}): PlannedWorkout => ({ id: 'w1', date: '2026-10-24', kind: 'Easy run', description: '', distance: 6000, seconds: 1800, planId: null, activityId: null, skipped: false, notes: '', effort: null, ...fields });

describe('Running periods and metrics', () => {
  it('compares full weeks across the year boundary without including the partial week', () => {
    expect(comparisonPreset('weeks', new Date('2027-01-05T12:00:00Z'))).toEqual({ current: { start: '2026-12-07', end: '2027-01-03' }, previous: { start: '2026-11-09', end: '2026-12-06' } });
  });
  it('compares full months across leap February and the year boundary', () => {
    expect(comparisonPreset('months', new Date('2024-03-15T12:00:00Z'))).toEqual({ current: { start: '2024-02-01', end: '2024-02-29' }, previous: { start: '2024-01-01', end: '2024-01-31' } });
    expect(comparisonPreset('months', new Date('2026-01-01T12:00:00Z')).current).toEqual({ start: '2025-12-01', end: '2025-12-31' });
  });
  it('uses calendar arithmetic across DST and inclusive local day boundaries', () => {
    expect(shiftDay('2026-03-28', 2)).toBe('2026-03-30');
    const rows = [run(1, '2026-10-23T22:00:00Z'), run(2, '2026-10-24T21:59:59Z'), run(3, '2026-10-24T22:00:00Z')];
    expect(activitiesInRange(rows, { start: '2026-10-24', end: '2026-10-24' }).map(row => row.id)).toEqual([1, 2]);
  });
  it('includes trail and virtual running while excluding other sports and invalid dates', () => {
    const rows = [run(1), run(2, undefined, { type: 'TrailRun', sport_type: 'TrailRun' }), run(3, undefined, { sport_type: 'VirtualRun' }), run(4, undefined, { type: 'Ride', sport_type: 'Ride' }), run(5, 'bad')];
    expect(activitiesInRange(rows, { start: '2026-10-24', end: '2026-10-24' }).map(row => row.id)).toEqual([1, 2, 3]);
    expect(activitiesInRange(rows, { start: '2026-02-30', end: '2026-10-24' })).toEqual([]);
  });
  it('computes weighted pace from moving time and distance, and heart rate from valid moving time', () => {
    const result = activitySummary([run(1), run(2, undefined, { distance: 10000, moving_time: 3600, average_heartrate: 160 }), run(3, undefined, { average_heartrate: 0 })]);
    expect(result.pace).toBe(330);
    expect(result.heartrate).toBeCloseTo((140 * 1500 + 160 * 3600) / 5100);
    expect(result.distance).toBe(20000);
    expect(result.averageDistance).toBeCloseTo(20000 / 3);
  });
  it('uses elapsed time for missing moving time but keeps missing heart rate unavailable', () => {
    const result = activitySummary([run(1, undefined, { moving_time: Number.NaN, average_heartrate: 0 })]);
    expect(result.seconds).toBe(1600); expect(result.pace).toBe(320); expect(result.heartrate).toBeNull();
    expect(activitySummary([])).toMatchObject({ count: 0, distance: 0, seconds: 0, averageDistance: null });
  });
  it('keeps changes neutral and zero baselines undefined', () => {
    expect(difference(10, 0)).toEqual({ absolute: 10, percent: null });
    expect(difference(0, 0)).toEqual({ absolute: 0, percent: null });
    expect(difference(null, 10)).toEqual({ absolute: null, percent: null });
    expect(difference(5, 10)).toEqual({ absolute: -5, percent: -50 });
  });
  it('calculates current recurring goals from running only, excludes future runs and permits exceeding a goal', () => {
    const now = new Date('2026-10-24T12:00:00Z');
    expect(currentRange('week', now)).toEqual({ start: '2026-10-19', end: '2026-10-25' });
    const result = goalProgress({ id: 'week-distance', period: 'week', metric: 'distance', target: 4000 }, [run(1), run(2, '2026-10-25T12:00:00Z'), run(3, undefined, { type: 'Ride', sport_type: 'Ride' })], now);
    expect(result.value).toBe(5000); expect(result.percent).toBe(125);
  });
});

describe('Training plan execution', () => {
  it('requires an existing running activity for completion; past unlinked runs need review', () => {
    expect(workoutStatus(workout(), [], '2026-10-25')).toBe('Needs review');
    expect(workoutStatus(workout(), [], '2026-10-24')).toBe('Planned');
    expect(workoutStatus(workout({ skipped: true }), [], '2026-10-25')).toBe('Skipped');
    expect(workoutStatus(workout({ activityId: 1 }), [run(1)], '2026-10-25')).toBe('Completed');
    expect(workoutStatus(workout({ activityId: 1 }), [], '2026-10-25')).toBe('Needs review');
  });
  it('suggests only same-day unused running activities without linking automatically', () => {
    const planned = workout();
    const matches = matchingActivities(planned, [planned, workout({ id: 'other', activityId: 2 })], [run(1), run(2), run(3, '2026-10-23T12:00:00Z'), run(4, undefined, { type: 'Ride', sport_type: 'Ride' })]);
    expect(matches.map(row => row.id)).toEqual([1]); expect(planned.activityId).toBeNull();
  });
  it('compares only matched workouts that have a target, even when completed on another day', () => {
    const rows = [workout({ activityId: 1 }), workout({ id: 'w2', activityId: 2, distance: null, seconds: null }), workout({ id: 'w3', skipped: true }), workout({ id: 'w4', date: '2026-10-19' })];
    const summary = weeklyExecution(rows, [run(1, '2026-10-23T12:00:00Z'), run(2)], new Date('2026-10-24T12:00:00Z'));
    expect(summary).toMatchObject({ count: 4, completed: 2, skipped: 1, review: 1, distance: { planned: 6000, actual: 5000, count: 1 }, seconds: { planned: 1800, actual: 1500, count: 1 } });
  });
});

describe('Training contracts', () => {
  it('validates real calendar dates, optional targets, notes and perceived effort', () => {
    expect(validDay('2024-02-29')).toBe(true); expect(validDay('2026-02-29')).toBe(false);
    expect(validateWorkout(workout({ distance: null, seconds: null, notes: 'Good', effort: 8 }))).toMatchObject({ notes: 'Good', effort: 8 });
    for (const fields of [{ effort: 11 }, { effort: 1.5 }, { distance: -1 }, { seconds: 0 }, { activityId: 1, skipped: true }, { id: '../other' }]) expect(() => validateWorkout(workout(fields))).toThrow();
  });
  it('rejects invalid goals including fractional session counts and zero targets', () => {
    for (const target of [0, -1, Number.NaN, 2.5]) expect(() => validateGoal({ id: 'week-count', period: 'week', metric: 'count', target })).toThrow();
    expect(validateGoal({ id: 'week-count', period: 'week', metric: 'count', target: 3 }).target).toBe(3);
  });
  it('parses structured plans without converting old HTML analyses or accepting malformed workouts', () => {
    expect(parsePlanResponse(JSON.stringify({ analysis: '<p>Plan</p>', workouts: [{ date: '2026-10-26', kind: 'Bieg', description: '', distance: null }] }))).toMatchObject({ proposedWorkouts: [{ seconds: null }] });
    for (const raw of ['<p>Old HTML</p>', '{}', JSON.stringify({ analysis: 'Plan', workouts: [{ date: '2026-02-30' }] })]) expect(() => parsePlanResponse(raw)).toThrow();
  });
});
