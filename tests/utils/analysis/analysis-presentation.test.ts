import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analysisParameters, formatAnalysisCreatedAt, formatAnalysisDistance, formatAnalysisTargetDate } from '../../../app/utils/analysis/analysis-presentation';
import type { AnalysisEntry, CalendarDateValue } from '#shared/types/domain';
beforeEach(() => vi.stubEnv('TZ', 'Europe/Warsaw'));
afterEach(() => vi.unstubAllEnvs());
describe('Analysis presentation', () => {
  it('shows backend AI metadata without inventing a provider for historical entries', () => {
    const legacy = { date: '2026-11-08', analysis: '<p>Plan</p>' };
    expect(analysisParameters(legacy)).toEqual([]);
    expect(analysisParameters({ ...legacy, ai: { provider: 'openai', model: 'gpt-6-luna' } })).toEqual([
      { label: 'AI provider', value: 'OpenAI' }, { label: 'Model', value: 'gpt-6-luna' },
    ]);
  });
  it('shows triathlon targets in their discipline units from the saved profile', () => {
    const parameters = analysisParameters({ date: '2026-10-25', analysis: '', trainingProfile: { focus: 'triathlon', primarySport: null, sports: [], event: { name: 'My race', distances: { Swim: 1500, Ride: 40000, Run: 10000 } } } });
    expect(parameters).toEqual([
      { label: 'Preparation', value: 'Triathlon' },
      { label: 'Planned sports', value: 'Swimming, Cycling, Running' },
      { label: 'Event', value: 'My race' },
      { label: 'Swimming target', value: '1500 m' },
      { label: 'Cycling target', value: '40.00\u00A0km' },
      { label: 'Running target', value: '10.00\u00A0km' },
    ]);
  });
  it('formats creation dates in English using the local browser day', () => {
    expect(formatAnalysisCreatedAt('2026-10-11T22:30:00Z')).toBe('12/10/2026, 00:30');
    expect(formatAnalysisCreatedAt('bad')).toBe('-');
  });
  it('formats optional competition dates and rejects impossible dates', () => {
    expect(formatAnalysisTargetDate()).toBe('');
    expect(formatAnalysisTargetDate({ year: 2024, month: 2, day: 29 } as CalendarDateValue)).toBe('29/02/2024');
    expect(formatAnalysisTargetDate({ year: 2026, month: 2, day: 31 } as CalendarDateValue)).toBe('');
  });
  it('avoids duplicate distance units for both old and new entries', () => {
    expect(formatAnalysisDistance('42.2km')).toBe('42.2\u00A0km');
    expect(formatAnalysisDistance(' 10 km ')).toBe('10\u00A0km');
    expect(formatAnalysisDistance('5')).toBe('5\u00A0km');
    expect(formatAnalysisDistance()).toBe('');
  });
  it('omits unavailable legacy parameters and presents saved preferences', () => {
    expect(analysisParameters({ date: '2026-10-12', analysis: '<p>Plan</p>' })).toEqual([]);
    const entry: AnalysisEntry = { date: '2026-10-12', analysis: '<p>Plan</p>', days: 3, selectedDays: ['monday','wednesday','sunday'], longRunDay: 'sunday', trainingGoal: 'race', targetDistance: '10km', activitySelection: { mode: 'latest', limit: 30 } };
    expect(analysisParameters(entry)).toEqual([
      { label: 'Goal', value: 'Race preparation' }, { label: 'Target distance', value: '10\u00A0km' },
      { label: 'Days per week', value: '3' }, { label: 'Available training days', value: 'Mon, Wed, Sun' },
      { label: 'Long run day', value: 'Sunday' }, { label: 'Activities analyzed', value: 'Latest 30' },
    ]);
  });
  it('shows local date-range boundaries without shifting back a day', () => {
    const result = analysisParameters({ date: '2026-10-12', analysis: '', activitySelection: { mode: 'range', startAt: '2026-10-09T22:00:00Z', endAt: '2026-10-10T21:59:59Z' } });
    expect(result).toEqual([{ label: 'Activities analyzed', value: '10/10/2026 – 10/10/2026' }]);
  });
});
