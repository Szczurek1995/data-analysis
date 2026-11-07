// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue';
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import PeriodComparisonChart from '../../../app/components/training/PeriodComparisonChart.vue';
import { buildComparisonPeriod } from '../../../app/utils/training/period-comparison';
import type { ComparisonMetric } from '../../../app/utils/training/period-comparison';
import type { ActivityModel } from '#shared/types/domain';

const motion = ref(false);
vi.mock('@vueuse/core', async importOriginal => ({ ...await importOriginal<object>(), useMediaQuery: () => motion, useElementSize: () => ({ width: ref(700) }) }));
let chart: { data: ChartData<'line', (number | null)[]>; options: ChartOptions<'line'> };
vi.mock('vue-chartjs', () => ({ Line: defineComponent({ props: ['data', 'options'], setup: props => () => { chart = props as unknown as typeof chart; return h('div', { 'data-chart': true }); } }) }));
vi.mock('../../../app/components/charts/ChartDataDetails.vue', () => ({ default: defineComponent({ setup: (_, { slots }) => () => h('div', slots.default?.()) }) }));
let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; motion.value = false; });

describe('Period comparison chart', () => {
  it('renders real dates, missing-value gaps and unequal series, responds to metric, theme and motion, and suspends inactive charts', async () => {
    const row = { id: 1, name: 'Swim', sport_type: 'Swim', type: 'Swim', start_date: '2026-01-02T12:00:00', distance: 500, moving_time: 1800, elapsed_time: 1900 } as ActivityModel;
    const previous = buildComparisonPeriod([row, { ...row, start_date: '2026-01-03T12:00:00', distance: Number.NaN }], { start: '2026-01-01', end: '2026-01-03' }, 'Swim');
    const current = buildComparisonPeriod([], { start: '2026-02-01', end: '2026-02-01' }, 'Swim');
    const state = reactive({ metric: 'seconds' as ComparisonMetric, active: true, dark: false });
    const host = document.createElement('div'); document.body.append(host);
    app = createApp({ render: () => h(PeriodComparisonChart, { previous, current, sport: 'Swim', ...state }) }); app.mount(host);
    expect(chart.data.labels).toEqual(['Day 1', 'Day 2', 'Day 3']);
    expect(chart.data.datasets.map(dataset => dataset.data)).toEqual([[0, 0.5, 0.5], [0]]);
    const tooltip = chart.options.plugins!.tooltip!.callbacks!.label!;
    const text = tooltip.call({} as never, { datasetIndex: 0, dataIndex: 1, dataset: { label: 'Period A' } } as TooltipItem<'line'>);
    expect(text).toContain('Period A');
    expect(text).toContain('02/01/2026');
    expect(text).toContain('00:30:00');
    state.metric = 'distance'; state.dark = true; motion.value = true; await nextTick();
    expect(chart.data.datasets.map(dataset => dataset.data)).toEqual([[0, 500, null], [0]]);
    expect(chart.data.datasets[0]!.borderColor).toBe('#fb923c');
    expect(chart.options.animation).toBe(false);
    expect(document.body.textContent).toContain('—');
    state.metric = 'count'; await nextTick();
    expect(chart.data.datasets[0]!.data).toEqual([0, 1, 1]);
    state.active = false; await nextTick();
    expect(document.querySelector('[data-chart]')).toBeNull();
  });
});
