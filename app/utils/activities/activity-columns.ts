export const ACTIVITY_COLUMNS = ['progress', 'date', 'type', 'distance', 'time', 'pace', 'avg_max_hr', 'elev_gain'] as const;

/** Progress used to be mandatory and absent from the saved editable column list. */
export function normalizeActivityColumns(value: { columns?: unknown; columnsVersion?: unknown }): { columns: string[]; columnsVersion: 2 } {
  const columns = Array.isArray(value.columns)
    ? [...new Set(value.columns.filter((id): id is string => typeof id === 'string' && (ACTIVITY_COLUMNS as readonly string[]).includes(id)))]
    : [...ACTIVITY_COLUMNS];
  if (value.columnsVersion !== 2 && !columns.includes('progress')) columns.unshift('progress');
  return { columns, columnsVersion: 2 };
}
