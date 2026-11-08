import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

async function openSettingsSection(page: Page, label: string, path: string) {
  const menu = page.getByRole('button', { name: 'Open menu', exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole('dialog', { name: 'Navigation menu', exact: true }).getByRole('link', { name: label, exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Navigation menu', exact: true })).toHaveCount(0);
  } else await page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: label, exact: true }).click();
  await expect(page).toHaveURL(path);
}

for (const width of [1440, 390]) {
  test(`navigates settings subpages and preserves personalization edits at ${width}px`, async ({ page, account }) => {
    test.setTimeout(120_000); await page.setViewportSize({ width, height: 1000 });
    await page.goto('/settings/personalization');
    const personalization = page.getByRole('region', { name: 'Personalization', exact: true });
    await expect(personalization.getByLabel('Default activity view', { exact: true })).toBeEnabled();
    await expect(page.getByRole('tab')).toHaveCount(0);
    await personalization.getByRole('button', { name: 'Move Table down', exact: true }).click();
    await expect(personalization.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await openSettingsSection(page, 'Configuration', '/settings/configuration');
    await expect(page.getByRole('region', { name: 'Configuration', exact: true })).toContainText('This app runs locally');
    await expect(personalization).not.toBeVisible();
    await openSettingsSection(page, 'Personalization', '/settings/personalization');
    await expect(personalization.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await expect(personalization.locator('[data-reorder-id]').first()).toHaveAttribute('data-reorder-id', 'calendar');
    await personalization.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(async () => (await account.db.doc(`users/${account.uid}/settings/interface`).get()).data()?.tabs.order).toEqual(['calendar', 'table', 'charts', 'custom']);
    await openSettingsSection(page, 'AI', '/settings/ai');
    const ai = page.getByRole('region', { name: 'AI', exact: true });
    await expect(ai.getByLabel('Model', { exact: true })).toHaveText('gemini-2.5-flash');
    await page.reload(); await expect(ai.getByLabel('Model', { exact: true })).toHaveText('gemini-2.5-flash');
    await page.goBack(); await expect(page).toHaveURL('/settings/personalization');
    await expect(personalization.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await page.goto('/settings/configuration'); await page.reload();
    await expect(page.getByRole('region', { name: 'Configuration', exact: true })).toContainText('This app runs locally');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
