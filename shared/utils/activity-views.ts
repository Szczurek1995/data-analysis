export const activityViewPaths = {
  table: '/activities/table',
  calendar: '/activities/calendar',
  charts: '/activities/charts',
  custom: '/activities/custom',
} as const;

export type ActivityView = keyof typeof activityViewPaths;

const activityPaths: readonly string[] = ['/', ...Object.values(activityViewPaths)];

export function isActivityPath(path: unknown): path is string {
  return typeof path === 'string' && activityPaths.includes(path);
}

export function activityViewFromPath(path: string): ActivityView {
  return (Object.keys(activityViewPaths) as ActivityView[]).find(view => activityViewPaths[view] === path) ?? 'table';
}

export function activityReturnTo(value: unknown): string {
  return isActivityPath(value) ? value : '/';
}
