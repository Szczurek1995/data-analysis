import type { InjectionKey } from 'vue';
import type { useTileReordering } from './useTileReordering';

export const dashboardControlsKey: InjectionKey<{
  reorder: ReturnType<typeof useTileReordering>;
  toggleWidth: (id: string) => void;
  toggleCompact: (id: string) => void;
}> = Symbol('dashboard-controls');
