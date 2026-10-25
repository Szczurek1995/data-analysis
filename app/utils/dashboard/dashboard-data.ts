import { computed } from 'vue';
import { buildActivityChartData, type ActivityChartData } from '../activities/activity-charts';
import { filterDashboardActivities, type DashboardBlock, type DashboardFilters } from './custom-dashboard';
import type { ActivityModel } from '#shared/types/domain';

export interface DashboardDataset { rows: ActivityModel[]; data: ActivityChartData }
export const dashboardFilterKey = (filters: DashboardFilters) => JSON.stringify([filters.type, filters.period, filters.range ?? null]);

/** A cache belongs to one grid and is rebuilt when reactive inputs change. */
export function createDashboardDatasets(source: {
  activities: () => ActivityModel[]; blocks: () => DashboardBlock[]; filters: () => DashboardFilters; now: () => Date;
}, aggregate = buildActivityChartData) {
  return computed(() => {
    const datasets = new Map<string, DashboardDataset>();
    const activities = source.activities(), now = source.now();
    if (source.blocks().length) {
      const filters = source.filters();
      const key = dashboardFilterKey(filters);
      if (!datasets.has(key)) {
        const rows = filterDashboardActivities(activities, filters, now);
        const chart = computed(() => aggregate(activities, filters.period, filters.type, now, filters.range));
        datasets.set(key, { rows, get data() { return chart.value; } });
      }
    }
    return datasets;
  });
}
