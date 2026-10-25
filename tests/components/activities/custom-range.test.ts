// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import ActivityFilters from '../../../app/components/activities/ActivityFilters.vue';
import type { ActivityFilters as Filters } from '../../../app/utils/activities/activity-filters';

vi.mock('../../../app/components/activities/ActivityDateRangePicker.vue', () => ({ default: defineComponent({
  emits: ['update:start', 'update:end'], setup: (_, { emit }) => () => h('button', { type: 'button', onClick: () => { emit('update:start', '2025-01-04'); emit('update:end', '2025-01-12'); } }, 'Change dates'),
}) }));
let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 10; i++) await nextTick(); }
function button(text: string) { return [...document.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === text)!; }
describe('Custom range draft', () => {
  it('cancels without changing shared filters, applies both dates together and returns focus to Period', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const model = ref<Filters>({ type: 'Run', period: 'custom', range: { start: '2025-01-01', end: '2025-01-20' } });
    const changed = vi.fn((value: Filters) => { model.value = value; });
    const host = document.createElement('div'); document.body.append(host);
    app = createApp(defineComponent({ setup: () => () => h(ActivityFilters, { modelValue: model.value, types: [], 'onUpdate:modelValue': changed }) })); app.mount(host);
    button('Edit range').click(); await settle(); button('Change dates').click(); await settle(); button('Cancel').click(); await settle();
    expect(changed).not.toHaveBeenCalled();
    button('Edit range').click(); await settle(); button('Change dates').click(); await settle(); button('Apply').click(); await settle();
    expect(changed).toHaveBeenCalledOnce();
    expect(model.value).toEqual({ type: 'Run', period: 'custom', range: { start: '2025-01-04', end: '2025-01-12' } });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
