import { formatTrainingDistance, formatTrainingDuration } from '../formatting';

type MetricColumn = { kind: 'distance' | 'duration'; unit: string; label: string };
const numberPattern = String.raw`\d+(?:[ \u00A0\u202F]\d{3})*(?:[.,]\d+)?`;
const numberValue = (value: string) => Number(value.replace(/[ \u00A0\u202F]/g, '').replace(',', '.'));
const timeUnit = String.raw`hours?|godz\.?|h|minutes?|min(?:ut[ayę]?)?|seconds?|sek(?:und[ayę]?)?\.?|s`;
function timeMultiplier(unit: string) {
  return /^(?:h|godz)/i.test(unit) ? 3600 : /^min/i.test(unit) ? 60 : 1;
}

function column(text: string): MetricColumn | null {
  const distance = text.match(/^(dystans|distance)\s*(?:[([]\s*(km|m)\s*[)\]])?$/i);
  if (distance) return { kind: 'distance', unit: distance[2]?.toLowerCase() ?? 'm', label: distance[1]! };
  const duration = text.match(new RegExp(`^(czas(?: trwania)?|time|duration)\\s*(?:[([]\\s*(${timeUnit})\\s*[)\\]])?$`, 'i'));
  return duration ? { kind: 'duration', unit: duration[2]?.toLowerCase() ?? 's', label: duration[1]! } : null;
}

function distanceValue(text: string, unit: string): number | null {
  const match = text.match(new RegExp(`^(${numberPattern})\\s*(km|m)?$`, 'i'));
  return match ? numberValue(match[1]!) * ((match[2]?.toLowerCase() ?? unit) === 'km' ? 1000 : 1) : null;
}

function durationValue(text: string, unit: string): number | null {
  // Clock values with two fields are minutes:seconds; three fields are hours:minutes:seconds.
  const clock = text.match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/);
  if (clock) return clock[3] === undefined ? Number(clock[1]) * 60 + Number(clock[2]) : Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  if (new RegExp(`^${numberPattern}$`).test(text)) return numberValue(text) * timeMultiplier(unit);
  const tokens = new RegExp(`(${numberPattern})\\s*(${timeUnit})`, 'gi');
  const matches = [...text.matchAll(tokens)];
  if (!matches.length || text.replace(tokens, '').trim()) return null;
  return matches.reduce((seconds, match) => seconds + numberValue(match[1]!) * timeMultiplier(match[2]!), 0);
}

/** Normalize whole target cells, leaving prose, intervals, pace and unknown values intact. */
export function normalizeAnalysisTableMetrics(table: HTMLTableElement) {
  const rows = [...table.rows];
  const header = rows.find(row => [...row.cells].some(cell => column(cell.textContent?.trim() ?? '')));
  if (!header || [...header.cells].some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1)) return;
  const columns = [...header.cells].map(cell => column(cell.textContent?.trim() ?? ''));
  // Legacy unitless columns follow the request contract: metres and seconds.
  for (const row of rows.slice(rows.indexOf(header) + 1)) {
    if (row.cells.length !== columns.length || [...row.cells].some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1)) continue;
    columns.forEach((metric, index) => {
      if (!metric) return;
      const cell = row.cells[index]!;
      const text = cell.textContent?.trim() ?? '';
      const value = metric.kind === 'distance' ? distanceValue(text, metric.unit) : durationValue(text, metric.unit);
      if (value === null || !Number.isFinite(value)) return;
      cell.textContent = metric.kind === 'distance' ? formatTrainingDistance(value) : formatTrainingDuration(value);
    });
  }
  columns.forEach((metric, index) => {
    if (metric) header.cells[index]!.textContent = metric.label;
  });
}
