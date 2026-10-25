// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import ActivityFilters from '../../../app/components/activities/ActivityFilters.vue';
import type { ActivityFilters as Filters } from '../../../app/utils/activities/activity-filters';
import type { ActivityTypeWithCount } from '#shared/types/domain';

let app: App | undefined;
beforeEach(() => { vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); });
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); }
function trigger(name: string) {
  const label = [...document.querySelectorAll<HTMLLabelElement>('label')].find(label => label.textContent === name)!;
  return document.getElementById(label.htmlFor)!;
}
function mount(type = 'Run', initial: ActivityTypeWithCount[] = []) {
  const model = ref<Filters>({ type, period: 'all' });
  const types = ref(initial), disabled = ref(true), change = vi.fn();
  const host = document.createElement('div'); document.body.append(host);
  app = createApp(defineComponent({ setup: () => () => h(ActivityFilters, { modelValue: model.value, types: types.value, disabled: disabled.value, 'onUpdate:modelValue': change }) }));
  app.mount(host);
  return { model, types, disabled, change };
}

describe('Activity filter labels', () => {
  it('shows a saved selection when its activities arrive after the filter mounted', async () => {
    const { types, disabled, model, change } = mount();
    await settle();
    expect(trigger('Activity type').textContent).toBe('Running (no activities)');
    types.value = [{ type: 'Ride', count: 1 }, { type: 'Run', count: 2 }];
    disabled.value = false; await settle();
    expect(trigger('Activity type').textContent).toBe('Running (2)');
    expect(trigger('Period').textContent).toBe('All history');
    expect(model.value).toEqual({ type: 'Run', period: 'all' });
    expect(change).not.toHaveBeenCalled();
  });
  it('updates selected counts as synchronization changes the available activities', async () => {
    const { types, change } = mount('Run', [{ type: 'Run', count: 2 }]);
    await settle();
    types.value = [{ type: 'Run', count: 7 }]; await settle();
    expect(trigger('Activity type').textContent).toBe('Running (7)');
    expect(change).not.toHaveBeenCalled();
  });
  it('updates All without opening the dropdown and preserves a sport that becomes unavailable', async () => {
    const { types, model, change } = mount('all');
    await settle();
    types.value = [{ type: 'Run', count: 3 }, { type: 'Ride', count: 2 }]; await settle();
    expect(trigger('Activity type').textContent).toBe('All (5)');
    model.value = { type: 'Run', period: 12 }; await settle();
    expect(trigger('Activity type').textContent).toBe('Running (3)');
    types.value = [{ type: 'Ride', count: 2 }]; await settle();
    expect(trigger('Activity type').textContent).toBe('Running (no activities)');
    expect(trigger('Period').textContent).toBe('12 weeks');
    expect(model.value.type).toBe('Run');
    expect(change).not.toHaveBeenCalled();
  });
});
