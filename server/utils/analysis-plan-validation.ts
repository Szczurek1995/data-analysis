import { validDay } from '#shared/utils/training';
import { availableAnalysisDates } from '#shared/utils/analysis-planning';
import type { Weekday } from '#shared/types/domain';
import type { DateRange, ProposedWorkout } from '#shared/types/training';
import { createError } from 'h3';

/** Check dated workout rows too: the narrative table must not contradict a valid JSON plan. */
export function hasWorkoutTableAfter(html: string, lastDay: string): boolean {
  return workoutTableDates(html).some(date => date > lastDay);
}

function workoutTableDates(html: string): string[] {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].flatMap(([, row]) => {
    const firstCell = row?.match(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/i)?.[1];
    if (!firstCell) return [];
    const text = firstCell.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').trim();
    const iso = text.match(/^(\d{4}-\d{2}-\d{2})(?:\s|$)/)?.[1];
    const local = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:\s|$)/);
    const date = iso ?? (local ? `${local[3]}-${local[2]!.padStart(2, '0')}-${local[1]!.padStart(2, '0')}` : null);
    return date && validDay(date) ? [date] : [];
  });
}

export function validateAnalysisSchedule(result: { analysis: string; proposedWorkouts: ProposedWorkout[] }, window: DateRange, week: DateRange, days: number | null, selectedDays: Weekday[], competitionDate: string | null) {
  const available = new Set(availableAnalysisDates(window, selectedDays, competitionDate));
  const dates = new Set(result.proposedWorkouts.map(row => row.date));
  // A race can shorten the planning week; never fill the requested count after race day.
  const target = days === null ? null : Math.min(days, available.size);
  const tableDates = new Set(workoutTableDates(result.analysis).filter(date => date >= week.start && date <= week.end));
  const invalid = [...dates].some(date => !available.has(date))
    || (target === null ? dates.size < 1 || dates.size > available.size : dates.size !== target)
    || (tableDates.size > 0 && (tableDates.size !== dates.size || [...tableDates].some(date => !dates.has(date))));
  if (invalid) throw createError({ statusCode: 502, statusMessage: 'AI returned a plan that does not match your available days or requested number of training days. Please generate a new analysis.', data: { code: 'ai_invalid_schedule' } });
}
