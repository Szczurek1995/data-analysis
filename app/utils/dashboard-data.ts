import { computed } from 'vue';
import { buildActivityChartData, type ActivityChartData } from './activity-charts';
import { effectiveBlockFilters, filterDashboardActivities, type DashboardBlock, type DashboardFilters } from './custom-dashboard';
import type { ActivityModel } from './types/types';

export interface DashboardDataset { rows: ActivityModel[]; data: ActivityChartData }
export const dashboardFilterKey = (filters: DashboardFilters) => JSON.stringify([filters.type, filters.period]);

/** A cache belongs to one grid and is rebuilt when reactive inputs change. */
export function createDashboardDatasets(source: {
  activities: () => ActivityModel[]; blocks: () => DashboardBlock[]; filters: () => DashboardFilters; now: () => Date;
}, aggregate = buildActivityChartData) {
  return computed(() => {
    const datasets = new Map<string, DashboardDataset>();
    const activities = source.activities(), now = source.now();
    for (const block of source.blocks()) {
      const filters = effectiveBlockFilters(block, source.filters());
      const key = dashboardFilterKey(filters);
      if (!datasets.has(key)) {
        const rows = filterDashboardActivities(activities, filters, now);
        const chart = computed(() => aggregate(activities, filters.period, filters.type, now));
        datasets.set(key, { rows, get data() { return chart.value; } });
      }
    }
    return datasets;
  });
}
