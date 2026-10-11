import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toLocalBoundary, toLocalDate } from '../../app/utils/activity-dates';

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