import { test, expect, activity } from './fixtures';
import type { Page, Locator } from '@playwright/test';

async function choose(page: Page, dialog: Locator, label: string, value: string) {
  await dialog.getByLabel(label, { exact: true }).click();
  await page.getByRole('option', { name: value, exact: true }).click();
}

async function openAnalysis(page: Page) {
  const menu = page.getByRole('button', { name: 'Open menu', exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole('dialog', { name: 'Navigation menu', exact: true }).getByRole('link', { name: 'Analysis', exact: true }).click();
  } else await page.getByRole('link', { name: 'Analysis', exact: true }).click();
}

test('configures AI in Settings, remembers each model and uses it for analysis', async ({ page, account }) => {
  test.setTimeout(120_000);
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await account.db.doc(`users/${account.uid}/settings/training`).set({ days: 4, description: 'Saved training preference', trainingGoal: 'endurance' });
  await page.route('**/api/analyze', async route => {
    const request = route.request().postDataJSON();
    expect(request.ai).toEqual({ provider: 'openai', model: 'gpt-6.1-sol' });
    await route.fulfill({ json: { analysis: '<p>Testowy plan po polsku</p>', proposedWorkouts: [], ai: { provider: 'openai', model: 'gpt-6.1-sol-2026-10-01' } } });
  });
  await page.goto('/settings?tab=ai');
  const settings = page.getByRole('region', { name: 'AI', exact: true });
  await expect(settings.getByLabel('Model', { exact: true })).toHaveText('gemini-2.5-flash');
  await choose(page, settings, 'Model', 'gemini-2.5-pro');
  await choose(page, settings, 'AI provider', 'OpenAI');
  await expect(settings.getByLabel('Model', { exact: true })).toHaveText('Choose a model');
  await choose(page, settings, 'Model', 'gpt-6.1-sol');
  await choose(page, settings, 'AI provider', 'Gemini');
  await expect(settings.getByLabel('Model', { exact: true })).toHaveText('gemini-2.5-pro');
  await choose(page, settings, 'AI provider', 'OpenAI');
  const preferences = account.db.doc(`users/${account.uid}/settings/training`);
  await expect.poll(async () => (await preferences.get()).data()?.ai).toEqual({ provider: 'openai', models: { gemini: 'gemini-2.5-pro', openai: 'gpt-6.1-sol' } });
  expect((await preferences.get()).data()?.description).toBe('Saved training preference');
  await page.reload();
  await expect(settings.getByLabel('AI provider', { exact: true })).toHaveText('OpenAI');
  await expect(settings.getByLabel('Model', { exact: true })).toHaveText('gpt-6.1-sol');
  await openAnalysis(page);
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await expect(dialog.getByLabel('AI provider', { exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel('Model', { exact: true })).toHaveCount(0);
  await expect(dialog.getByText('OpenAI · gpt-6.1-sol', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Testowy plan po polsku', { exact: true })).toBeVisible();
  await expect(page.getByText('gpt-6.1-sol-2026-10-01', { exact: true })).toBeVisible();
  const analyses = account.db.collection(`users/${account.uid}/analyses`);
  await expect.poll(async () => (await analyses.get()).size).toBe(1);
  expect((await analyses.get()).docs[0]?.data().ai).toEqual({ provider: 'openai', model: 'gpt-6.1-sol-2026-10-01' });
  expect((await preferences.get()).data()?.ai).toEqual({ provider: 'openai', models: { gemini: 'gemini-2.5-pro', openai: 'gpt-6.1-sol' } });
  await page.reload();
  await expect(page.getByText('gpt-6.1-sol-2026-10-01', { exact: true })).toBeVisible();
});

test('requires replacement of an unavailable saved model and isolates provider failures on mobile', async ({ page, account }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await account.db.doc(`users/${account.uid}/settings/training`).set({ ai: { provider: 'openai', models: { openai: 'gpt-removed', gemini: 'gemini-2.5-flash' } } });
  let failed = true;
  await page.route('**/api/ai/models', route => route.fulfill({ json: { providers: [
    { provider: 'gemini', status: 'ready', models: [{ id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' }] },
    failed ? { provider: 'openai', status: 'error', models: [], message: 'OpenAI API access was denied.' } : { provider: 'openai', status: 'ready', models: [{ id: 'gpt-6-luna', label: 'gpt-6-luna' }] },
  ] } }));
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled();
  await dialog.getByRole('link', { name: 'AI settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\?tab=ai$/);
  const settings = page.getByRole('region', { name: 'AI', exact: true });
  await expect(settings.getByText('OpenAI API access was denied.', { exact: true })).toBeVisible();
  failed = false;
  await settings.getByRole('button', { name: 'Retry loading models', exact: true }).click();
  await expect(settings.getByText('Your saved model is unavailable. Choose another model.', { exact: true })).toBeVisible();
  await choose(page, settings, 'Model', 'gpt-6-luna');
  await expect.poll(async () => (await account.db.doc(`users/${account.uid}/settings/training`).get()).data()?.ai.models.openai).toBe('gpt-6-luna');
  await settings.screenshot({ path: 'test-results/ai-model-settings-mobile.png' });
  await openAnalysis(page);
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
});
