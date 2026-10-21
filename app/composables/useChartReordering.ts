import type { InjectionKey } from 'vue';
import { visibleTiles } from '~/utils/interface-preferences';
import { useTileReordering } from './useTileReordering';

export const chartReorderingKey: InjectionKey<ReturnType<typeof useChartReordering>> = Symbol('chart-reordering');

export function useChartReordering() {
  const prefs = useInterfacePreferences();
  return useTileReordering({
    ids: () => visibleTiles(prefs.state.value.layout.charts),
    canEdit: prefs.canEdit,
    attribute: 'data-chart-id', label: 'Chart',
    saveOrder: next => {
      const layout = prefs.state.value.layout.charts;
      let index = 0;
      const order = layout.order.map(id => layout.hidden.includes(id) ? id : next[index++]!);
      prefs.update({ 'layout.charts': { ...layout, order } }, true);
    },
  });
}
