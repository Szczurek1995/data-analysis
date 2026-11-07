// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import ActivitiesTable from '../../../app/components/activities/ActivitiesTable.vue';
import { useAppStore } from '../../../app/stores/app';
import { createInterfacePreferencesController } from '../../../app/utils/preferences/interface-preferences-controller';
import { applyPreferencePatch, normalizeInterfacePreferences } from '../../../app/utils/preferences/interface-preferences';
import type { ActivityModel } from '#shared/types/domain';

let app: App | undefined;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-21T12:00:00Z'));
  setActivePinia(createPinia());
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('useFirestoreData', () => ({ reloadInterfacePreferences: vi.fn() }));
  document.body.innerHTML = '<div id="filterByType"></div><div id="tableSavedViews"></div><div id="host"></div>';
});
afterEach(() => { app?.unmount(); app = undefined; document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.useRealTimers(); });
async function settle() { for (let i = 0; i < 6; i++) await nextTick(); }
const activity = (id: number, date: string, distance: number, type = 'Run') => ({ id, name: 'Activity ' + id, start_date: date + 'T12:00:00Z', type, sport_type: type, distance, moving_time: 300, elapsed_time: 300 }) as ActivityModel;

describe('table consumes shared filters', () => {
  it('uses an embedded sport context without changing global filters or table preferences', async () => {
    const prefs = { state: ref(normalizeInterfacePreferences({ activityFilters: { type: 'Ride', period: 4 } })), canEdit: ref(true), update: vi.fn() };
    vi.stubGlobal('useInterfacePreferences', () => prefs);
    app = createApp(ActivitiesTable, { embedded: true, sport: 'Swim', records: [activity(1, '2026-10-20', 500, 'Swim')], settings: { columns: ['date', 'distance', 'pace'], pageSize: '20' } });
    app.mount(document.getElementById('host')!); await settle();
    expect(document.getElementById('host')!.textContent).toContain('Pace /100 m');
    expect(document.getElementById('host')!.textContent).not.toContain('Speed');
    expect(prefs.state.value.activityFilters.type).toBe('Ride');
    expect(prefs.update).not.toHaveBeenCalled();
  });
  it('searches before pagination, preserves full week totals and keeps embedded tables independent', async () => {
    const prefs = { state: ref(normalizeInterfacePreferences({ activityFilters: { type: 'Run', period: 'all' } })), canEdit: ref(true), update: vi.fn() };
    vi.stubGlobal('useInterfacePreferences', () => prefs);
    const rows = Array.from({ length: 25 }, (_, i) => ({ ...activity(i + 1, '2026-10-20', 1000), name: i === 24 ? 'Łódź intervals' : `Workout ${i + 1}` }));
    app = createApp(defineComponent({ setup: () => () => h('div', [h(ActivitiesTable, { embedded: true, records: rows }), h(ActivitiesTable, { embedded: true, records: rows })]) }));
    app.mount(document.getElementById('host')!); await settle();
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[type="search"]')];
    document.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click(); await settle();
    inputs[0]!.value = 'LODZ'; inputs[0]!.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    const tables = [...document.querySelectorAll('.activity-card')];
    expect(tables[0]!.textContent).toContain('Łódź intervals');
    expect(tables[0]!.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(tables[0]!.textContent).toContain('1–1 of 1');
    expect(tables[0]!.textContent).toContain('25.00');
    expect(tables[1]!.querySelectorAll('tbody tr')).toHaveLength(20);
    expect(prefs.update).not.toHaveBeenCalled();
    inputs[0]!.value = 'unknown'; inputs[0]!.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(tables[0]!.textContent).toContain('No activities match this search');
    [...tables[0]!.querySelectorAll('button')].find(button => button.textContent === 'Clear search')!.click(); await settle();
    expect(tables[0]!.querySelectorAll('tbody tr')).toHaveLength(20);
  });
  it('resets pagination on sport/period changes and compares Progress beyond the displayed period', async () => {
    let saved = normalizeInterfacePreferences({ activityFilters: { type: 'Run', period: 'all' } });
    const prefs = createInterfacePreferencesController({ uid: ref('test'), remote: ref(saved), loaded: ref(true), loadError: ref(''), save: async patch => { saved = applyPreferencePatch(saved, patch); return saved; } });
    vi.stubGlobal('useInterfacePreferences', () => prefs);
    useAppStore().setActivities([
      ...Array.from({ length: 25 }, (_, i) => activity(i + 1, '2026-10-20', 1000)),
      activity(26, '2026-09-28', 2000), activity(27, '2026-09-21', 1000), activity(28, '2026-10-20', 4000, 'Ride'),
    ]);
    app = createApp(ActivitiesTable); app.mount(document.getElementById('host')!); await settle();
    document.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click(); await settle();
    expect(document.getElementById('host')!.textContent).toContain('21–27 of 27');
    prefs.update({ 'activityFilters.period': 4 }, true); await settle();
    expect(document.getElementById('host')!.textContent).toContain('1–20 of 26');
    document.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click(); await settle();
    expect(document.getElementById('host')!.textContent).toContain('+100.0%');
    expect(document.getElementById('host')!.textContent).not.toContain('Activity 27');
    prefs.update({ 'activityFilters.type': 'Ride' }, true); await settle();
    expect(document.getElementById('host')!.textContent).toContain('1–1 of 1');
    expect(document.getElementById('host')!.textContent).toContain('Activity 28');
    prefs.update({ 'activityFilters.type': 'Swim' }, true); await settle();
    expect(document.getElementById('host')!.textContent).toContain('No activities match the selected sport and period.');
  });
});
