import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { createAiPreferencesController } from '../../../app/utils/preferences/ai-preferences-controller';
import type { TrainingPreferences } from '#shared/types/domain';
import type { AiPreferences } from '#shared/types/ai';

const scopes: ReturnType<typeof effectScope>[] = [];
afterEach(() => { scopes.splice(0).forEach(scope => scope.stop()); });
function setup() {
  const uid = ref<string | null>('a'), ready = ref(true), remote = ref<TrainingPreferences | null>(null);
  const save = vi.fn<(value: AiPreferences) => Promise<void>>().mockResolvedValue(undefined);
  const scope = effectScope(); scopes.push(scope);
  const controller = scope.run(() => createAiPreferencesController({ uid, ready, remote, save }))!;
  return { controller, uid, ready, remote, save };
}
async function settle() { for (let index = 0; index < 6; index++) await Promise.resolve(); }
const openai: AiPreferences = { provider: 'openai', models: { gemini: 'gemini-2.5-pro', openai: 'gpt-6-luna' } };

describe('shared AI settings', () => {
  it('reads saved AI preferences without a write and uses the legacy default when absent', () => {
    const { controller, remote, save } = setup();
    expect(controller.state.value.models.gemini).toBe('gemini-2.5-flash');
    remote.value = { ai: openai } as TrainingPreferences;
    expect(controller.state.value).toEqual(openai);
    expect(save).not.toHaveBeenCalled();
  });
  it('retains optimistic settings during navigation and serializes rapid edits without mutating an in-flight choice', async () => {
    const { controller, save, remote } = setup();
    let complete!: () => void;
    save.mockImplementationOnce(() => new Promise<void>(resolve => { complete = resolve; }));
    controller.update(openai);
    controller.update({ ...openai, models: { ...openai.models, openai: 'gpt-6.1-sol' } });
    remote.value = { ai: openai } as TrainingPreferences;
    expect(controller.state.value.models.openai).toBe('gpt-6.1-sol');
    expect(save.mock.calls[0]?.[0].models.openai).toBe('gpt-6-luna');
    expect(controller.saving.value).toBe(true);
    complete(); await settle();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]?.[0].models.openai).toBe('gpt-6.1-sol');
    expect(controller.dirty.value).toBe(false);
  });
  it('keeps failed settings for retry and accepts later remote updates once saved', async () => {
    const { controller, save, remote } = setup();
    save.mockRejectedValueOnce(new Error('Offline'));
    controller.update(openai); await settle();
    expect(controller.error.value).toContain('Could not save');
    expect(controller.dirty.value).toBe(true);
    await controller.retry();
    expect(controller.error.value).toBe('');
    expect(controller.dirty.value).toBe(false);
    remote.value = { ai: { provider: 'gemini', models: { gemini: 'gemini-2.5-pro' } } } as TrainingPreferences;
    expect(controller.state.value.provider).toBe('gemini');
  });
  it('isolates account changes and ignores delayed completions from the previous account', async () => {
    const { controller, save, uid, remote } = setup();
    let complete!: () => void;
    save.mockImplementationOnce(() => new Promise<void>(resolve => { complete = resolve; }));
    controller.update(openai);
    uid.value = 'b';
    remote.value = null;
    complete(); await settle();
    expect(controller.state.value).toEqual({ provider: 'gemini', models: { gemini: 'gemini-2.5-flash' } });
    expect(controller.saving.value).toBe(false);
    expect(controller.dirty.value).toBe(false);
  });
});
