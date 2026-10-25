import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { buildActivityChartData } from '../../../app/utils/activities/activity-charts';
import { createDashboardDatasets, dashboardFilterKey } from '../../../app/utils/dashboard/dashboard-data';
import { createDashboardBlock, type DashboardFilters } from '../../../app/utils/dashboard/custom-dashboard';
import type { ActivityModel } from '#shared/types/domain';

describe('dashboard aggregation sharing', () => {
  it('shares identical filters and recalculates after activities, date or filters change', () => {
    const filters = ref<DashboardFilters>({ type: 'all', period: 12 });
    const blocks = ref([createDashboardBlock('count'), createDashboardBlock('distanceChart')]);
    const activities = ref<ActivityModel[]>([]), now = ref(new Date('2026-10-21T12:00:00Z'));
    const aggregate = vi.fn(buildActivityChartData);
    const datasets = createDashboardDatasets({ activities: () => activities.value, blocks: () => blocks.value, filters: () => filters.value, now: () => now.value }, aggregate);
    const current = () => datasets.value.get(dashboardFilterKey(filters.value))!;
    expect(current().data).toBe(current().data);
    expect(aggregate).toHaveBeenCalledTimes(1);
    activities.value = [{ type: 'Run', start_date: '2026-10-20T12:00:00Z', distance: 1000 }] as ActivityModel[];
    expect(current().data.summary.count).toBe(1);
    expect(aggregate).toHaveBeenCalledTimes(2);
    filters.value.period = 4;
    expect(current().data.buckets).toHaveLength(4);
    now.value = new Date('2026-10-22T12:00:00Z');
    expect(current().data.summary.count).toBe(1);
    expect(aggregate).toHaveBeenCalledTimes(4);
  });
  it('uses one shared dataset even for legacy overrides and keeps chart aggregation lazy', () => {
    const filters: DashboardFilters = { type: 'all', period: 12 };
    const first = createDashboardBlock('count'), second = { ...createDashboardBlock('table'), inheritFilters: false, filters: { type: 'Ride', period: 4 } };
    const aggregate = vi.fn(buildActivityChartData);
    const datasets = createDashboardDatasets({ activities: () => [], blocks: () => [first, second], filters: () => filters, now: () => new Date() }, aggregate);
    expect(datasets.value.size).toBe(1);
    expect(datasets.value.get(dashboardFilterKey(filters))!.rows).toEqual([]);
    expect(aggregate).not.toHaveBeenCalled();
    expect(datasets.value.get(dashboardFilterKey(filters))!.data.summary.count).toBe(0);
    expect(aggregate).toHaveBeenCalledTimes(1);
  });
});
