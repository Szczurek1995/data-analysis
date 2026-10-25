import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toLocalBoundary, toLocalDate, localISOWeekKey, groupActivitiesByWeek, groupActivitiesByLocalDay, UNDATED_WEEK } from '../../../app/utils/activities/activity-dates';
import type { ActivityModel } from '#shared/types/domain';

beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());

describe('Activity date range', () => {
  it('restores the local selected day rather than the previous UTC day', () => {
    expect(toLocalBoundary('2026-10-10')).toBe('2026-10-09T22:00:00.000Z');
    expect(toLocalDate('2026-10-09T22:00:00.000Z')).toBe('2026-10-10');
    expect(toLocalBoundary('2026-10-10', true)).toBe('2026-10-10T21:59:59.999Z');
  });
  it('includes both boundaries of a one-day activity selection', () => {
    const start = Date.parse(toLocalBoundary('2026-10-10')!);
    const end = Date.parse(toLocalBoundary('2026-10-10', true)!);
    const times = [start - 1, start, start + 1, end, end + 1];
    expect(times.filter(time => time >= start && time <= end)).toEqual([start, start + 1, end]);
  });
  it('handles the daylight-saving transition without assuming a 24-hour day', () => {
    expect(toLocalBoundary('2026-10-25')).toBe('2026-10-24T22:00:00.000Z');
    expect(toLocalBoundary('2026-10-25', true)).toBe('2026-10-25T22:59:59.999Z');
  });
  it.each(['', '2026-02-30', '2026-13-01', '10/10/2026'])('rejects invalid calendar day %s', date => {
    expect(toLocalBoundary(date)).toBeNull();
  });
});
const activity = (id: number, start_date: string, distance = 1000) => ({ id, start_date, distance, type: 'Run' } as ActivityModel);
describe('Local activity grouping', () => {
  it.each([
    ['2026-10-11T22:30:00Z', '2026-10-12', 'W42-2026'],
    ['2021-01-03T23:30:00Z', '2021-01-04', 'W1-2021'],
    ['2021-01-01T10:00:00Z', '2021-01-01', 'W53-2020'],
    ['2026-03-29T00:30:00Z', '2026-03-29', 'W13-2026'],
    ['2026-03-29T01:30:00Z', '2026-03-29', 'W13-2026'],
    ['2026-10-25T00:30:00Z', '2026-10-25', 'W43-2026'],
    ['2026-10-25T01:30:00Z', '2026-10-25', 'W43-2026'],
  ])('uses the local day and ISO week for %s', (instant, day, week) => {
    expect(toLocalDate(instant)).toBe(day);
    expect(localISOWeekKey(instant)).toBe(week);
  });
  it('excludes undated records from weekly totals while retaining table rows', () => {
    const records = [activity(1, '2026-10-11T22:30:00Z'), activity(2, 'bad'), activity(3, '', 9999), activity(4, '2026-10-12T12:00:00Z', Number.NaN)];
    const weeks = groupActivitiesByWeek(records);
    expect(Object.keys(weeks)).toEqual(['W42-2026']);
    expect(weeks['W42-2026']!.summary).toEqual({ Run: 1000 });
    const table = groupActivitiesByWeek(records, true);
    expect(table[UNDATED_WEEK]!.map(a => a.id)).toEqual([2, 3]);
    expect(table[UNDATED_WEEK]!.summary).toEqual({});
  });
});

it('indexes local calendar days consistently across midnight and repeated DST hours', () => {
  const records = [activity(1, '2026-10-24T22:30:00Z'), activity(2, '2026-10-25T00:30:00Z'), activity(3, '2026-10-25T01:30:00Z'), activity(4, 'invalid')];
  const byDay = groupActivitiesByLocalDay(records);
  expect(Object.keys(byDay)).toEqual(['2026-10-25']);
  expect(byDay['2026-10-25']!.length).toBe(3);
  expect(byDay['2026-10-25']!.map(a => a.id)).toEqual([1, 2, 3]);
});
