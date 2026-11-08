import type { DateRange } from '../types/training';
import { validDay } from './training';

type CompetitionDate = { year: number; month: number; day: number };

export function competitionDateIso(date: CompetitionDate | null | undefined): string | null {
  if (!date) return null;
  const value = `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
  if (!validDay(value)) throw new Error('Choose a valid competition date.');
  return value;
}

/** Race preparation ends on race day, even when the requested calendar week continues. */
export function analysisPlanningWindow(week: DateRange, goal: string | null | undefined, date: CompetitionDate | null | undefined): DateRange {
  if (!validDay(week.start) || !validDay(week.end) || week.start > week.end) throw new Error('Choose a valid planning period.');
  if (goal !== 'race') return { ...week };
  const race = competitionDateIso(date);
  if (!race) throw new Error('Choose a competition date for race preparation.');
  if (race < week.start) throw new Error('Your competition is before the next planning week. Choose a later competition date or another training goal.');
  return { start: week.start, end: race < week.end ? race : week.end };
}
