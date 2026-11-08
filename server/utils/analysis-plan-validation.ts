import { validDay } from '#shared/utils/training';

/** Check dated workout rows too: the narrative table must not contradict a valid JSON plan. */
export function hasWorkoutTableAfter(html: string, lastDay: string): boolean {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].some(([, row]) => {
    const firstCell = row?.match(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/i)?.[1];
    if (!firstCell) return false;
    const text = firstCell.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').trim();
    const iso = text.match(/^(\d{4}-\d{2}-\d{2})(?:\s|$)/)?.[1];
    const local = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:\s|$)/);
    const date = iso ?? (local ? `${local[3]}-${local[2]!.padStart(2, '0')}-${local[1]!.padStart(2, '0')}` : null);
    return !!date && validDay(date) && date > lastDay;
  });
}
