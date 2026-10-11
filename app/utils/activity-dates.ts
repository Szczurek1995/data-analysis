/** Convert a browser-local calendar day into an inclusive UTC boundary. */
export function toLocalBoundary(date: string, endOfDay = false): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const value = new Date(`${date}T00:00:00`);
  if (Number.isNaN(value.getTime()) || toLocalDate(value.toISOString()) !== date) return null;
  if (endOfDay) value.setHours(23, 59, 59, 999);
  return value.toISOString();
}

/** Restore the original local day instead of slicing a UTC timestamp. */
export function toLocalDate(instant: string): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}