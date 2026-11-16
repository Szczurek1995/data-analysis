import { ANALYSIS_ATTEMPT_STALE_MS, type AnalysisAttempt } from '#shared/types/analysis-attempt';
import { WEEKDAYS, TRAINING_GOALS } from '#shared/types/domain';
import { AI_PROVIDER_LABELS } from '#shared/types/ai';
import { sportDefinition } from '#shared/utils/sports';

export const attemptStageLabels = { availability: 'Checking availability', context: 'Preparing context', limits: 'Checking application limits', generation: 'Generating analysis', validation: 'Validating response' };
export function attemptStatusLabel(attempt: AnalysisAttempt, now = Date.now()) {
  if (attempt.status === 'running') return now - Date.parse(attempt.createdAt) >= ANALYSIS_ATTEMPT_STALE_MS ? 'Result unknown' : 'In progress';
  if (attempt.status === 'cancelled') return 'Cancelled';
  return attempt.status === 'generated' ? 'Generated' : 'Failed';
}
export function attemptCanRetry(attempt: AnalysisAttempt, now = Date.now()) {
  return attempt.retryAvailable && (attempt.status !== 'running' || now - Date.parse(attempt.createdAt) >= ANALYSIS_ATTEMPT_STALE_MS);
}
export function attemptDuration(value: number | null) { return value === null ? '—' : `${(value / 1000).toFixed(1)} s`; }
const optionLabels: Record<string, string> = {
  trainingProfile: 'Training profile', days: 'Days per week', daysAISuggestion: 'AI day suggestion', distance: 'Distance selection', customDistance: 'Custom distance', date: 'Competition date', description: 'Instructions', selectedDays: 'Available training days', longRunDay: 'Long run day', trainingGoal: 'Training goal', activitySelection: 'Activity selection',
};
export function optionText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.length ? value.map(optionText).join(', ') : '—';
  if (typeof value === 'object') {
    const item = value as Record<string, unknown>;
    if ('year' in item && 'month' in item && 'day' in item) return `${item.year}-${String(item.month).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`;
    if (item.mode === 'latest') return `Latest ${item.limit} activities`;
    if (item.mode === 'range') return `${item.startAt} – ${item.endAt}`;
    if ('focus' in item) {
      const profile = value as NonNullable<AnalysisAttempt['options']['trainingProfile']>;
      return [profile.focus === 'sport' ? sportDefinition(profile.primarySport ?? 'Unknown').label : profile.focus === 'triathlon' ? 'Triathlon' : 'General fitness', ...profile.sports.map(sport => sportDefinition(sport).label), ...(profile.event ? [profile.event.name, ...Object.entries(profile.event.distances).map(([sport, distance]) => `${sportDefinition(sport).label}: ${distance} m`)] : [])].join(' · ');
    }
    return Object.entries(item).map(([key, item]) => `${key}: ${optionText(item)}`).join(' · ');
  }
  const weekday = WEEKDAYS.find(day => day.value === value);
  if (weekday) return weekday.label;
  const goal = TRAINING_GOALS.find(goal => goal.value === value);
  if (goal) return goal.label;
  return String(value);
}
function stable(value: unknown): string {
  if (Array.isArray(value)) return JSON.stringify(value.map(stable).sort());
  if (value && typeof value === 'object') return JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, stable(v)]));
  return JSON.stringify(value) ?? '';
}
export function attemptOptionRows(attempt: AnalysisAttempt, source?: AnalysisAttempt | null) {
  const options = Object.entries(attempt.options).map(([key, value]) => ({ label: optionLabels[key] ?? key, value: optionText(value), previous: source ? optionText(source.options[key as keyof typeof source.options]) : '', changed: !!source && stable(value) !== stable(source.options[key as keyof typeof source.options]) }));
  options.push({ label: 'Requested model', value: `${AI_PROVIDER_LABELS[attempt.requestedAi.provider]} · ${attempt.requestedAi.model}`, previous: source ? `${AI_PROVIDER_LABELS[source.requestedAi.provider]} · ${source.requestedAi.model}` : '', changed: !!source && stable(attempt.requestedAi) !== stable(source.requestedAi) });
  options.push({ label: 'Selected activity IDs', value: optionText(attempt.selectedActivityIds), previous: source ? optionText(source.selectedActivityIds) : '', changed: !!source && stable(attempt.selectedActivityIds) !== stable(source.selectedActivityIds) });
  return options;
}
