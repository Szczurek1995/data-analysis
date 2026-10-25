import type { ActivityModel } from '#shared/types/domain';

export function activitySearchText(value: string): string {
  return value.trim().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/gi, 'l').toLocaleLowerCase('en-GB');
}
export function searchActivities(rows: ActivityModel[], query: string): ActivityModel[] {
  const text = activitySearchText(query);
  return text ? rows.filter(row => activitySearchText(row.name ?? '').includes(text)) : rows;
}
