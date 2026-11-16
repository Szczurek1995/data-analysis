import type { DateRange } from '../types/training';
import { validDay } from './training';
import { WEEKDAY_VALUES, type Weekday } from '../types/domain';

type CompetitionDate = { year: number; month: number; day: number };

/** Availability is a pool to choose from, independently of the requested day count. */
export function analysisScheduleError(days: number | null, selectedDays: Weekday[]): string {
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > 7)) return 'Enter a number of training days from 1 to 7.';
  const minimum = days ?? 1;
  if (new Set(selectedDays).size < minimum) return `Select at least ${minimum} available training ${minimum === 1 ? 'day' : 'days'}.`;
  return '';
}

export function availableAnalysisDates(window: DateRange, selectedDays: Weekday[], competitionDate?: string | null): string[] {
  const dates: string[] = [];
  const start = Date.parse(window.start + 'T00:00:00Z'), end = Date.parse(window.end + 'T00:00:00Z');
  for (let instant = start; instant <= end; instant += 86_400_000) {
    const date = new Date(instant), day = date.toISOString().slice(0, 10);
    // A fixed competition date cannot be rotated onto another weekday.
    if (selectedDays.includes(WEEKDAY_VALUES[(date.getUTCDay() + 6) % 7]!) || day === competitionDate) dates.push(day);
  }
  return dates;
}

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
