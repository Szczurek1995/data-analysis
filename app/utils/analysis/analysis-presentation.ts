import { plannedSports } from '#shared/utils/training-profile';
import { sportDefinition } from '#shared/utils/sports';
import type { AnalysisEntry, CalendarDateValue } from '#shared/types/domain';
import { TRAINING_GOALS, WEEKDAYS } from '#shared/types/domain';
import { formatActivityDate, formatSportDistance } from '../formatting';
import { AI_PROVIDER_LABELS, isAiProvider } from '#shared/types/ai';

export function formatAnalysisCreatedAt(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
}
export function formatAnalysisTargetDate(value?: CalendarDateValue): string {
  if (!value) return '';
  const date = [value.year, String(value.month).padStart(2, '0'), String(value.day).padStart(2, '0')].join('-');
  const formatted = formatActivityDate(date + 'T12:00:00');
  return formatted === '-' ? '' : formatted;
}
export function formatAnalysisDistance(value?: string): string {
  const text = value?.trim();
  return text ? text.replace(/\s*km$/i, '') + '\u00A0km' : '';
}
export function analysisParameters(entry: AnalysisEntry): { label: string; value: string }[] {
  const parameters: { label: string; value: string }[] = [];
  const add = (label: string, value?: string) => { if (value) parameters.push({ label, value }); };
  if (entry.ai && isAiProvider(entry.ai.provider) && typeof entry.ai.model === 'string') {
    add('AI provider', AI_PROVIDER_LABELS[entry.ai.provider]);
    add('Model', entry.ai.model);
  }
  add('Goal', TRAINING_GOALS.find(goal => goal.value === entry.trainingGoal)?.label);
  if (entry.trainingProfile) {
    const profile = entry.trainingProfile;
    add('Preparation', profile.focus === 'general' ? 'General fitness' : profile.focus === 'triathlon' ? 'Triathlon' : sportDefinition(profile.primarySport ?? 'Unknown').label);
    add('Planned sports', plannedSports(profile).map(sport => sportDefinition(sport).label).join(', '));
    add('Event', profile.event?.name);
    for (const [sport, distance] of Object.entries(profile.event?.distances ?? {})) add(sportDefinition(sport).label + ' target', formatSportDistance(distance, sport));
  } else add('Target distance', formatAnalysisDistance(entry.targetDistance));
  add('Competition date', formatAnalysisTargetDate(entry.targetDate));
  if (entry.days && Number.isFinite(entry.days)) add('Days per week', String(entry.days));
  add('Available training days', entry.selectedDays?.map(day => WEEKDAYS.find(item => item.value === day)?.short).filter(Boolean).join(', '));
  add('Long run day', WEEKDAYS.find(day => day.value === entry.longRunDay)?.label);
  if (entry.activitySelection?.mode === 'latest') add('Activities analyzed', 'Latest ' + entry.activitySelection.limit);
  if (entry.activitySelection?.mode === 'range') {
    const start = formatActivityDate(entry.activitySelection.startAt);
    const end = formatActivityDate(entry.activitySelection.endAt);
    if (start !== '-' && end !== '-') add('Activities analyzed', start + ' – ' + end);
  }
  return parameters;
}
