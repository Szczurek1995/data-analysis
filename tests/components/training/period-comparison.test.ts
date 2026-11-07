// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue';
import TrainingComparison from '../../../app/components/training/TrainingComparison.vue';
import { comparisonPreset } from '../../../app/utils/training/metrics';
import type { ActivityModel } from '#shared/types/domain';

vi.mock('../../../app/components/shared/DatePicker.vue', () => ({ default: defineComponent({ setup: () => () => h('button', 'Date picker') }) }));
vi.mock('../../../app/components/training/PeriodComparisonChart.vue', () => ({ default: defineComponent({ props: ['metric'], setup: props => () => h('div', { 'data-chart-metric': props.metric }) }) }));
vi.mock('../../../app/components/activities/ActivitiesTable.vue', () => ({ default: defineComponent({ props: ['records', 'sport'], setup: props => () => h('div', { 'data-table-sport': props.sport }, (props.records as ActivityModel[]).map(row => row.name).join(', ')) }) }));
let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 10; i++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 20)); }

describe('Period comparison controls', () => {
  it('defaults to time, resets unavailable distance, shows the proper source periods and closes when inactive', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const ranges = comparisonPreset('weeks');
    const rows = [
      { id: 1, name: 'Source A', start_date: ranges.previous.start + 'T12:00:00', sport_type: 'Run' },
      { id: 2, name: 'Source B', start_date: ranges.current.start + 'T12:00:00', sport_type: 'Run' },
    ] as ActivityModel[];
    const state = reactive({ sport: 'Run', active: true });
    const host = document.createElement('div'); document.body.append(host);
    app = createApp({ render: () => h(TrainingComparison, { activities: rows, ...state }) }); app.mount(host); await settle();
    expect(document.querySelector('[data-chart-metric]')!.getAttribute('data-chart-metric')).toBe('seconds');
    document.querySelector<HTMLButtonElement>('[role="combobox"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true, cancelable: true })); await settle();
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent === 'Distance')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await settle();
    expect(document.querySelector('[data-chart-metric]')!.getAttribute('data-chart-metric')).toBe('distance');
    state.sport = 'Soccer'; await settle();
    expect(document.querySelector('[data-chart-metric]')!.getAttribute('data-chart-metric')).toBe('seconds');
    state.sport = 'Run'; await settle();
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'View activities')!.click(); await settle();
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Source A');
    expect(dialog.textContent).not.toContain('Source B');
    expect(dialog.querySelector('[data-table-sport]')!.getAttribute('data-table-sport')).toBe('Run');
    [...dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(tab => tab.textContent?.includes('Period B'))!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await settle();
    expect(dialog.textContent).toContain('Source B');
    expect(dialog.textContent).not.toContain('Source A');
    state.active = false; await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
