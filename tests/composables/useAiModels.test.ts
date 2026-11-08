import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { useAiModels } from '../../app/composables/useAiModels';
import { normalizeAiPreferences, type AiPreferences, type AiCatalog } from '#shared/types/ai';
const fetch = vi.fn();
const catalog: AiCatalog = { providers: [
  { provider: 'gemini', status: 'ready', models: [{ id: 'gemini-2.5-flash', label: 'Gemini' }] },
  { provider: 'openai', status: 'ready', models: [{ id: 'gpt-6-luna', label: 'GPT' }] },
] };
beforeEach(() => { fetch.mockReset().mockResolvedValue(catalog); vi.stubGlobal('$fetch', fetch); });
afterEach(() => vi.unstubAllGlobals());

describe('AI model selection', () => {
  it('defaults historical preferences to Gemini and preserves an explicit first-time provider choice', () => {
    expect(normalizeAiPreferences(undefined)).toEqual({ provider: 'gemini', models: { gemini: 'gemini-2.5-flash' } });
    expect(normalizeAiPreferences({ provider: 'openai', models: {} })).toEqual({ provider: 'openai', models: {} });
  });
  it('enables generation only for a selected model in a ready catalog', async () => {
    const scope = effectScope();
    const preferences = ref<AiPreferences>(normalizeAiPreferences(undefined));
    const controller = scope.run(() => useAiModels(() => preferences.value))!;
    await controller.load();
    for (const [saved, expected] of [
      [preferences.value, { provider: 'gemini', model: 'gemini-2.5-flash' }],
      [{ provider: 'openai', models: {} }, null],
      [{ provider: 'openai', models: { openai: 'removed' } }, null],
      [{ provider: 'openai', models: { openai: 'gpt-6-luna' } }, { provider: 'openai', model: 'gpt-6-luna' }],
    ] as [AiPreferences, unknown][]) {
      preferences.value = saved;
      expect(controller.selection.value).toEqual(expected);
    }
    scope.stop();
  });
  it('ignores stale catalog loads and blocks a selected model after a failed refresh', async () => {
    const scope = effectScope();
    const controller = scope.run(() => useAiModels(() => normalizeAiPreferences(undefined)))!;
    let complete!: (value: AiCatalog) => void;
    fetch.mockImplementationOnce(() => new Promise<AiCatalog>(resolve => { complete = resolve; }));
    const old = controller.load();
    await controller.load();
    complete({ providers: [] }); await old;
    expect(controller.selection.value?.model).toBe('gemini-2.5-flash');
    fetch.mockRejectedValueOnce(new Error('Offline'));
    await controller.load();
    expect(controller.selection.value).toBeNull();
    expect(controller.error.value).toContain('retry');
    scope.stop();
  });
});
