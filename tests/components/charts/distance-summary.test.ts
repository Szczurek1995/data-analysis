// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, type App } from 'vue';
import DistanceSummaryValue from '../../../app/components/charts/DistanceSummaryValue.vue';

let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

describe('sport distance ordering', () => {
  it('sorts by underlying metres, then names, with zero and missing distances last', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const distances = [
      { sport: 'Yoga', value: 0 }, { sport: 'Run', value: 6000 }, { sport: 'Ride', value: 20000 },
      { sport: 'Swim', value: 25203 }, { sport: 'Hike', value: 111520 }, { sport: 'WeightTraining', value: null },
    ];
    const original = structuredClone(distances);
    const host = document.createElement('div'); document.body.append(host);
    app = createApp({ render: () => h(DistanceSummaryValue, { distances, sport: 'all', value: '' }) });
    app.mount(host);
    host.querySelector('button')!.click();
    for (let index = 0; index < 10; index++) await nextTick();
    const list = document.querySelector('[aria-label="Sport distances"]')!;
    expect([...list.querySelectorAll('dt')].map(row => row.textContent)).toEqual(['Hike', 'Swimming', 'Cycling', 'Running', 'WeightTraining', 'Yoga']);
    expect(list.textContent).toContain('25203');
    expect(distances).toEqual(original);
  });
});
