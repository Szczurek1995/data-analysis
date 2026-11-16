import { describe, expect, it } from 'vitest';
import type { AnalysisAttempt } from '#shared/types/analysis-attempt';
import { attemptCanRetry, attemptDuration, attemptOptionRows, attemptStatusLabel } from '~/utils/analysis/attempt-presentation';

const entry = { createdAt: '2026-11-08T10:00:00Z', status: 'running', retryAvailable: true, options: { description: 'Easy', selectedDays: ['monday', 'friday'] }, requestedAi: { provider: 'gemini', model: 'one' }, selectedActivityIds: [1, 2] } as AnalysisAttempt;
describe('attempt presentation', () => {
  it('labels cancelled attempts and allows retry without waiting for the stale threshold', () => {
    const cancelled = { ...entry, status: 'cancelled' } as AnalysisAttempt;
    expect(attemptStatusLabel(cancelled)).toBe('Cancelled');
    expect(attemptCanRetry(cancelled, Date.parse(entry.createdAt))).toBe(true);
  });
  it('does not mislabel an interrupted request as a provider timeout', () => {
    expect(attemptStatusLabel(entry, Date.parse('2026-11-08T10:04:59Z'))).toBe('In progress');
    expect(attemptCanRetry(entry, Date.parse('2026-11-08T10:04:59Z'))).toBe(false);
    expect(attemptStatusLabel(entry, Date.parse('2026-11-08T10:05:00Z'))).toBe('Result unknown');
    expect(attemptCanRetry(entry, Date.parse('2026-11-08T10:05:00Z'))).toBe(true);
    expect(attemptCanRetry({ ...entry, retryAvailable: false }, Date.parse('2026-11-09'))).toBe(false);
  });
  it('compares options and model while ignoring selection order', () => {
    const retried = { ...entry, status: 'generated', options: { ...entry.options, description: 'Different', selectedDays: ['friday', 'monday'] }, requestedAi: { provider: 'openai', model: 'two' }, selectedActivityIds: [2, 1] } as AnalysisAttempt;
    const rows = attemptOptionRows(retried, entry);
    expect(rows.filter(row => row.changed).map(row => row.label)).toEqual(['Instructions', 'Requested model']);
    expect(attemptStatusLabel(retried)).toBe('Generated');
    expect(attemptDuration(1234)).toBe('1.2 s'); expect(attemptDuration(null)).toBe('—');
  });
});
