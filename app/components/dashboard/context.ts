import type { ComputedRef, InjectionKey } from 'vue';
import type { useTileReordering } from '../../composables/useTileReordering';
import type { DashboardBlock } from '~/utils/dashboard/custom-dashboard';

export const dashboardBlockKey: InjectionKey<ComputedRef<DashboardBlock>> = Symbol('dashboard-block');

export const dashboardControlsKey: InjectionKey<{
  reorder: ReturnType<typeof useTileReordering>;
  toggleWidth: (id: string) => void;
  toggleCompact: (id: string) => void;
}> = Symbol('dashboard-controls');
