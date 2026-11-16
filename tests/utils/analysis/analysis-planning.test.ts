import { describe, expect, it } from 'vitest';
import { analysisPlanningWindow, analysisScheduleError, availableAnalysisDates, competitionDateIso } from '#shared/utils/analysis-planning';
import { hasWorkoutTableAfter } from '../../../server/utils/analysis-plan-validation';

const week = { start: '2026-11-09', end: '2026-11-15' };

describe('training day availability', () => {
  it('requires at least the requested number of distinct available weekdays', () => {
    expect(analysisScheduleError(3, ['monday', 'wednesday', 'friday', 'saturday', 'sunday'])).toBe('');
    expect(analysisScheduleError(3, ['monday', 'wednesday', 'friday'])).toBe('');
    expect(analysisScheduleError(3, ['monday', 'wednesday'])).toBe('Select at least 3 available training days.');
    expect(analysisScheduleError(3, [])).toBe('Select at least 3 available training days.');
    expect(analysisScheduleError(3, ['monday', 'monday', 'friday'])).not.toBe('');
  });
  it('keeps AI day suggestions separate from the disabled manual day count', () => {
    expect(analysisScheduleError(null, ['monday'])).toBe('');
    expect(analysisScheduleError(null, [])).toBe('Select at least 1 available training day.');
    expect(analysisScheduleError(0, ['monday'])).not.toBe('');
    expect(analysisScheduleError(3.5, ['monday'])).not.toBe('');
  });
  it('maps availability to actual dates and preserves a fixed race date', () => {
    expect(availableAnalysisDates(week, ['monday', 'wednesday', 'friday'])).toEqual(['2026-11-09', '2026-11-11', '2026-11-13']);
    expect(availableAnalysisDates({ start: week.start, end: '2026-11-11' }, ['monday', 'friday'], '2026-11-11')).toEqual(['2026-11-09', '2026-11-11']);
  });
});
describe('race preparation calendar boundary', () => {
  it.each([9, 11, 15])('ends on race day November %s, inclusively', day => {
    expect(analysisPlanningWindow(week, 'race', { year: 2026, month: 11, day })).toEqual({ start: week.start, end: `2026-11-${String(day).padStart(2, '0')}` });
  });
  it('preserves the full week before a later race and for non-race goals', () => {
    expect(analysisPlanningWindow(week, 'race', { year: 2026, month: 11, day: 18 })).toEqual(week);
    expect(analysisPlanningWindow(week, 'endurance', { year: 2026, month: 11, day: 11 })).toEqual(week);
  });
  it('rejects missing dates and competitions before the planning period', () => {
    expect(() => analysisPlanningWindow(week, 'race', null)).toThrow('competition date');
    expect(() => analysisPlanningWindow(week, 'race', { year: 2026, month: 11, day: 8 })).toThrow('before the next planning week');
  });
  it('handles a year boundary and validates calendar dates without a timezone conversion', () => {
    expect(analysisPlanningWindow({ start: '2026-12-28', end: '2027-01-03' }, 'race', { year: 2027, month: 1, day: 1 }).end).toBe('2027-01-01');
    expect(competitionDateIso({ year: 2026, month: 11, day: 11 })).toBe('2026-11-11');
    expect(() => competitionDateIso({ year: 2026, month: 2, day: 30 })).toThrow();
  });
  it.each(['2026-11-12', '15/11/2026', '15.11.2026', '2026-11-15<br>Niedziela'])('catches contradictory dates in the narrative workout table: %s', date => {
    expect(hasWorkoutTableAfter(`<table><tr><th>Data</th></tr><tr><td><strong>${date}</strong></td><td>Rozruch przedstartowy</td></tr></table>`, '2026-11-11')).toBe(true);
  });
  it('allows race day, historical table dates and post-race dates mentioned outside workout rows', () => {
    expect(hasWorkoutTableAfter('<p>Nie trenuj 2026-11-15.</p><table><tr><td>2026-11-11</td><td>Zawody</td></tr><tr><td>2026-10-01</td><td>Historia</td></tr></table>', '2026-11-11')).toBe(false);
  });
});
