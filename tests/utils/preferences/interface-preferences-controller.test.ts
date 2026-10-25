import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { createInterfacePreferencesController } from '../../../app/utils/preferences/interface-preferences-controller';
import { applyPreferencePatch, normalizeInterfacePreferences, type InterfacePreferences, type PreferencePatch } from '../../../app/utils/preferences/interface-preferences';
import { createDashboardBlock } from '../../../app/utils/dashboard/custom-dashboard';

const scopes: ReturnType<typeof effectScope>[] = [];
afterEach(() => { scopes.splice(0).forEach(scope => scope.stop()); vi.useRealTimers(); });
function setup() {
  vi.useFakeTimers();
  const uid = ref<string | null>('user-a');
  const remote = ref<InterfacePreferences | null>(normalizeInterfacePreferences(null));
  const loaded = ref(true);
  const loadError = ref('');
  let server = normalizeInterfacePreferences(null);
  const save = vi.fn(async (patch: PreferencePatch) => { server = applyPreferencePatch(server, patch); return server; });
  const scope = effectScope(); scopes.push(scope);
  const controller = scope.run(() => createInterfacePreferencesController({ uid, remote, loaded, loadError, save }))!;
  return { controller, uid, remote, loaded, save };
}
describe('Preference persistence', () => {
  it('persists custom filters after 500ms while retaining a remotely confirmed layout without a write loop', async () => {
    const { controller, remote, save } = setup();
    const block = createDashboardBlock('table');
    controller.update({ 'activityFilters.type': 'Run', 'activityFilters.period': 4 });
    remote.value = applyPreferencePatch(null, { 'custom.blocks': [block] });
    expect(controller.state.value.custom.blocks).toEqual([block]);
    expect(controller.state.value.activityFilters).toEqual({ type: 'Run', period: 4 });
    await vi.advanceTimersByTimeAsync(499); expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledExactlyOnceWith({ 'activityFilters.type': 'Run', 'activityFilters.period': 4 });
    remote.value = applyPreferencePatch(remote.value, { 'activityFilters.type': 'Ride', 'activityFilters.period': 52 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.state.value.activityFilters.type).toBe('Ride');
    expect(controller.state.value.custom.blocks).toEqual([block]);
    expect(save).toHaveBeenCalledOnce();
  });
  it('keeps custom layout on a failed write, retries and restores it after reload', async () => {
    const { controller, remote, save } = setup();
    const block = createDashboardBlock('calendar');
    save.mockRejectedValueOnce(new Error('offline'));
    controller.update({ 'custom.blocks': [block] }, true);
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.error.value).toContain('Not saved');
    expect(controller.state.value.custom.blocks).toEqual([block]);
    await controller.retry();
    expect(controller.error.value).toBe('');
    remote.value = JSON.parse(JSON.stringify(controller.state.value));
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.state.value.custom.blocks).toEqual([block]);
    expect(save).toHaveBeenCalledTimes(2);
  });
  it('clears custom edits and pending writes when switching accounts', async () => {
    const { controller, uid, remote, save } = setup();
    controller.update({ 'activityFilters.type': 'Run', 'activityFilters.period': 4 });
    uid.value = 'user-b'; remote.value = normalizeInterfacePreferences(null);
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).not.toHaveBeenCalled();
    expect(controller.state.value.custom).toEqual({ blocks: [] });
  });
  it('debounces user edits for 500ms and restores server data without write loops', async () => {
    const { controller, remote, save } = setup();
    remote.value = applyPreferencePatch(null, { 'activityFilters.type': 'Ride', 'activityFilters.period': 52 });
    expect(controller.state.value.activityFilters).toEqual({ type: 'Ride', period: 52 });
    expect(save).not.toHaveBeenCalled();
    controller.update({ 'activityFilters.type': 'Run' });
    await vi.advanceTimersByTimeAsync(400);
    controller.update({ 'activityFilters.period': 4 });
    await vi.advanceTimersByTimeAsync(499);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith({ 'activityFilters.type': 'Run', 'activityFilters.period': 4 });
    expect(controller.dirty.value).toBe(false);
  });
  it('retains failed local changes across remote updates and retries them', async () => {
    const { controller, remote, save } = setup();
    save.mockRejectedValueOnce(new Error('offline'));
    controller.update({ 'activityFilters.type': 'Run' }, true);
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.error.value).toContain('Not saved');
    remote.value = applyPreferencePatch(null, { 'activityFilters.period': 52 });
    expect(controller.state.value.activityFilters.type).toBe('Run');
    expect(controller.state.value.activityFilters.period).toBe(52);
    await controller.retry();
    expect(controller.error.value).toBe('');
    expect(controller.dirty.value).toBe(false);
    expect(controller.state.value.activityFilters.type).toBe('Run');
  });
  it('keeps edits made during a write and serializes the next write', async () => {
    const { controller, save } = setup();
    const held = Promise.withResolvers<InterfacePreferences>();
    save.mockReturnValueOnce(held.promise);
    controller.update({ 'activityFilters.type': 'Run' }, true);
    controller.update({ 'activityFilters.type': 'Ride', 'table.pageSize': '50' });
    held.resolve(applyPreferencePatch(null, { 'activityFilters.type': 'Run' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(controller.state.value.activityFilters.type).toBe('Ride');
    expect(controller.state.value.table.pageSize).toBe('50');
    expect(controller.dirty.value).toBe(false);
  });
  it('cancels queued changes on logout and ignores completion from a previous account', async () => {
    const { controller, uid, remote, save } = setup();
    const held = Promise.withResolvers<InterfacePreferences>();
    save.mockReturnValueOnce(held.promise);
    controller.update({ 'activityFilters.type': 'Run' }, true);
    controller.update({ 'activityFilters.period': 52 });
    uid.value = null;
    remote.value = null;
    uid.value = 'user-b';
    remote.value = applyPreferencePatch(null, { 'activityFilters.type': 'Swim' });
    held.resolve(applyPreferencePatch(null, { 'activityFilters.type': 'Run' }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledOnce();
    expect(controller.state.value.activityFilters.type).toBe('Swim');
    expect(controller.state.value.activityFilters.period).toBe(12);
    expect(controller.dirty.value).toBe(false);
  });
  it('does not overwrite defaults before preferences have loaded', async () => {
    const { controller, loaded, save } = setup();
    loaded.value = false;
    controller.update({ 'activityFilters.type': 'Run' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).not.toHaveBeenCalled();
    expect(controller.state.value.activityFilters.type).toBe('all');
  });
  it('resumes a queued change after a preference subscription reconnects', async () => {
    const { controller, loaded, save } = setup();
    controller.update({ 'activityFilters.period': 52 });
    loaded.value = false;
    await vi.advanceTimersByTimeAsync(500);
    expect(save).not.toHaveBeenCalled();
    loaded.value = true;
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledOnce();
    expect(controller.dirty.value).toBe(false);
  });
});
