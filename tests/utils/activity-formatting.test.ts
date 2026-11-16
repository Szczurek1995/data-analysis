import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { calculatePace, formatActivityTime, formatActivityDate, formatDistance, formatMetric, formatHeartrate, formatTrainingDistance, formatTrainingDuration } from '../../app/utils/formatting';
beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());
describe('Activity metric formatting', () => {
  it.each([[400, '400\u00A0m'], [999, '999\u00A0m'], [1000, '1\u00A0km'], [1500, '1,5\u00A0km'], [12345, '12,345\u00A0km'], [0, '0\u00A0m']])('formats analysis distance %s by magnitude', (meters, expected) => {
    expect(formatTrainingDistance(meters)).toBe(expected);
  });
  it.each([[2700, '45min'], [3600, '1h'], [4200, '1h 10min'], [9000, '2h 30min'], [30, '0,5min'], [90000, '25h'], [0, '0min']])('formats analysis duration %s in hours and minutes', (seconds, expected) => {
    expect(formatTrainingDuration(seconds)).toBe(expected);
  });
  it.each([undefined, null, -1, Number.NaN, Infinity])('rejects invalid analysis targets %s', value => {
    expect(formatTrainingDistance(value)).toBe('-');
    expect(formatTrainingDuration(value)).toBe('-');
  });
  it('keeps hours above 24 and prefers positive moving time', () => {
    expect(formatActivityTime({ moving_time: 90061, elapsed_time: 100000 })).toBe('25:01:01');
    expect(formatActivityTime({ moving_time: 1 })).toBe('00:00:01');
  });
  it.each([0, -1, Number.NaN, Infinity, undefined])('falls back from invalid moving time %s', moving_time => {
    expect(formatActivityTime({ moving_time, elapsed_time: 3661 })).toBe('01:01:01');
  });
  it('distinguishes zero elapsed time from missing duration', () => {
    expect(formatActivityTime({ elapsed_time: 0 })).toBe('00:00:00');
    expect(formatActivityTime({ moving_time: 0 })).toBe('-');
    expect(formatActivityTime({ elapsed_time: Number.NaN })).toBe('-');
  });
  it('rounds pace before separating seconds and accepts either running field', () => {
    expect(calculatePace({ type: 'Run', distance: 1000, moving_time: 299.8 })).toBe('5:00/km');
    expect(calculatePace({ type: 'Other', sport_type: 'Run', distance: 2000, moving_time: 601 })).toBe('5:01/km');
    expect(calculatePace({ type: 'Run', moving_time: 0, elapsed_time: 300, distance: 1000 })).toBe('5:00/km');
    expect(calculatePace({ type: 'Ride', distance: 1000, moving_time: 300 })).toBe('12.0 km/h');
  });
  it.each([0, -1, Number.NaN, Infinity, undefined])('rejects invalid pace inputs %s', value => {
    expect(calculatePace({ type: 'Run', distance: value, moving_time: 300 })).toBe('-');
    expect(calculatePace({ type: 'Run', distance: 1000, moving_time: value })).toBe('-');
  });
  it('formats distance with a real space and preserves zero metrics', () => {
    expect(formatDistance(1234)).toBe('1.23\u00A0km');
    expect(formatDistance(0)).toBe('0.00\u00A0km');
    expect(formatMetric(0)).toBe('0');
    expect(formatHeartrate(0, undefined)).toBe('0/-');
    expect(formatHeartrate(undefined, 180)).toBe('-/180');
  });
  it.each([undefined, null, -1, Number.NaN, Infinity, '123'])('marks missing or invalid metrics %s', value => {
    expect(formatDistance(value)).toBe('-');
    expect(formatMetric(value)).toBe('-');
  });
  it('renders browser-local dates consistently and handles invalid dates', () => {
    expect(formatActivityDate('2026-10-10T23:30:00Z')).toBe('11/10/2026');
    expect(formatActivityDate('invalid')).toBe('-');
    expect(formatActivityDate('2026-02-31T12:00:00Z')).toBe('-');
    expect(formatActivityDate('2024-02-29T12:00:00Z')).toBe('29/02/2024');
    expect(formatActivityDate(undefined)).toBe('-');
  });
});
