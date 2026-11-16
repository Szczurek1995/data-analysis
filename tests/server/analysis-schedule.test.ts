import { describe, expect, it } from 'vitest';
import { validateAnalysisSchedule } from '../../server/utils/analysis-plan-validation';
import type { Weekday } from '#shared/types/domain';

const week = { start: '2026-11-09', end: '2026-11-15' };
const available: Weekday[] = ['monday', 'wednesday', 'friday', 'saturday', 'sunday'];
const plan = (dates: string[], analysis = '<p>Plan</p>') => ({ analysis, proposedWorkouts: dates.map(date => ({ date, kind: 'Trening', description: '', distance: null, seconds: 1800 })) });

describe('generated training schedule', () => {
  it('chooses three days out of five and counts multiple sports on the same date as one day', () => {
    expect(() => validateAnalysisSchedule(plan(['2026-11-09', '2026-11-11', '2026-11-14', '2026-11-14']), week, week, 3, available, null)).not.toThrow();
  });
  it.each([
    ['2026-11-09', '2026-11-11'],
    ['2026-11-09', '2026-11-11', '2026-11-13', '2026-11-14', '2026-11-15'],
    ['2026-11-09', '2026-11-10', '2026-11-14'],
    ['2026-11-09', '2026-11-09', '2026-11-09'],
  ].map(dates => [dates]))('rejects missing, extra or unavailable training days: %j', dates => {
    expect(() => validateAnalysisSchedule(plan(dates), week, week, 3, available, null)).toThrow(expect.objectContaining({ data: { code: 'ai_invalid_schedule' } }));
  });
  it('does not accept an HTML training table that contradicts the valid structured dates', () => {
    const analysis = '<table><tr><td>2026-11-10</td><td>Trening</td></tr></table>';
    expect(() => validateAnalysisSchedule(plan(['2026-11-09', '2026-11-11', '2026-11-14'], analysis), week, week, 3, available, null)).toThrow();
  });
  it('allows AI to choose between one and all available days', () => {
    expect(() => validateAnalysisSchedule(plan(['2026-11-09']), week, week, null, available, null)).not.toThrow();
    expect(() => validateAnalysisSchedule(plan([]), week, week, null, available, null)).toThrow();
  });
  it('caps the requested day count when a fixed race cuts the week short', () => {
    const window = { start: week.start, end: '2026-11-11' };
    expect(() => validateAnalysisSchedule(plan(['2026-11-09', '2026-11-11']), window, week, 3, available, '2026-11-11')).not.toThrow();
  });
});
