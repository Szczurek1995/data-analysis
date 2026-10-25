import { test, expect, activity } from './fixtures';
import type { Page } from '@playwright/test';

async function select(page: Page, name: string, option: string) {
  await page.getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
async function tab(page: Page, view: string) { await page.locator(`[data-activity-tab="${view}"]`).click(); }
async function filters(page: Page, sport: string, period: string) {
  await expect(page.getByRole('combobox', { name: 'Activity type', exact: true })).toHaveText(sport);
  await expect(page.getByRole('combobox', { name: 'Period', exact: true })).toHaveText(period);
}

test('shows the saved sport before and after activities arrive and after a cache-disabled reload', async ({ page, account }) => {
  test.setTimeout(120_000);
  const settings = account.db.doc(`users/${account.uid}/settings/interface`);
  await settings.set({ activityFilters: { type: 'Run', period: 'all' } });
  await account.db.doc(`users/${account.uid}/activities/1`).set({ ...activity(1), type: 'Ride', sport_type: 'Ride' });
  const network = await page.context().newCDPSession(page);
  await network.send('Network.enable');
  await network.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.goto('/activities/charts');
  const type = page.getByRole('combobox', { name: 'Activity type', exact: true });
  await expect(type).toHaveText('Running (no activities)', { timeout: 60_000 });
  await expect(type).toBeEnabled();
  const batch = account.db.batch();
  for (const id of [2, 3]) batch.set(account.db.doc(`users/${account.uid}/activities/${id}`), activity(id));
  await batch.commit();
  await filters(page, 'Running (2)', 'All history');
  await account.db.doc(`users/${account.uid}/activities/4`).set(activity(4));
  await filters(page, 'Running (3)', 'All history');
  await page.reload();
  await filters(page, 'Running (3)', 'All history');
  await expect(type).toBeEnabled();
  await type.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Running (3)', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(type).toBeFocused();
  await select(page, 'Activity type', 'All (4)');
  await account.db.doc(`users/${account.uid}/activities/5`).set(activity(5));
  await filters(page, 'All (5)', 'All history');
  await expect.poll(async () => (await settings.get()).data()?.activityFilters).toEqual({ type: 'all', period: 'all' });
});

test('shares sport and period across tabs, ignores old block filters and preserves Calendar', async ({ page, account }) => {
  const recentRun = { ...activity(1), name: 'Recent run' };
  const oldDate = new Date(); oldDate.setDate(oldDate.getDate() - 120);
  const oldRun = { ...activity(2), name: 'Old run', start_date: oldDate.toISOString() };
  const ride = { ...activity(3), name: 'Recent ride', type: 'Ride', sport_type: 'Ride' };
  for (const row of [recentRun, oldRun, ride]) await account.db.doc(`users/${account.uid}/activities/${row.id}`).set(row);
  const settings = account.db.doc(`users/${account.uid}/settings/interface`);
  const oldFilters = { type: 'Ride', period: 'all' };
  await settings.set({
    table: { type: 'Run', columns: ['date', 'distance'], columnsVersion: 2 }, charts: { type: 'Ride', period: 4 },
    layout: { blocks: [{ id: 'chart-count', kind: 'count', title: 'Chart count', inheritFilters: false, filters: oldFilters }] },
    custom: { filters: oldFilters, blocks: [{ id: 'custom-count', kind: 'count', title: 'Custom count', inheritFilters: false, filters: oldFilters }] },
  });
  await page.goto('/activities/table');
  await filters(page, 'Running (2)', '4 weeks');
  await expect(page.getByText('Recent run', { exact: true })).toBeVisible();
  await expect(page.getByText('Old run', { exact: true })).not.toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Progress', exact: true })).toHaveCount(0);
  await tab(page, 'charts');
  await filters(page, 'Running (2)', '4 weeks');
  await expect(page.locator('#activity-charts [data-dashboard-block="chart-count"] dd span').first()).toHaveText('1');
  await select(page, 'Period', 'All history');
  await expect(page.locator('#activity-charts [data-dashboard-block="chart-count"] dd span').first()).toHaveText('2');
  await tab(page, 'custom'); await filters(page, 'Running (2)', 'All history');
  await expect(page.locator('#activity-custom [data-dashboard-block="custom-count"] dd span').first()).toHaveText('2');
  await select(page, 'Activity type', 'Cycling (1)');
  await tab(page, 'table'); await filters(page, 'Cycling (1)', 'All history');
  await expect(page.getByText('Recent ride', { exact: true })).toBeVisible();
  await expect(page.getByText('Recent run', { exact: true })).not.toBeVisible();
  await expect.poll(async () => (await settings.get()).data()?.activityFilters).toEqual({ type: 'Ride', period: 'all' });
  await page.reload(); await filters(page, 'Cycling (1)', 'All history');
  await expect(page.getByRole('columnheader', { name: 'Progress', exact: true })).toHaveCount(0);
  await tab(page, 'calendar');
  await expect(page.getByRole('combobox', { name: 'Activity type', exact: true })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Period', exact: true })).toHaveCount(0);
  // Both sports on the recent day are present despite selecting Ride globally.
  await page.locator('#activity-calendar .day-trigger[aria-label$=", 2 activities, 0 planned workouts"]').first().click();
  await expect(page.locator('#activity-calendar .day-details').getByText('2 activities', { exact: true })).toBeVisible();
  await expect(page.locator('#activity-calendar .day-details').getByRole('heading', { name: 'Recent run', exact: true })).toBeVisible();
  await expect(page.locator('#activity-calendar .day-details').getByRole('heading', { name: 'Recent ride', exact: true })).toBeVisible();
  const monthsBack = (new Date().getFullYear() - oldDate.getFullYear()) * 12 + new Date().getMonth() - oldDate.getMonth();
  for (let i = 0; i < monthsBack; i++) await page.getByRole('button', { name: 'Previous month', exact: true }).click();
  await expect(page.locator('#activity-calendar').getByText('Old run', { exact: true })).toBeVisible();
  await tab(page, 'custom'); await filters(page, 'Cycling (1)', 'All history');
  await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Use dashboard filters', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Activity type', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
  await filters(page, 'All (3)', '12 weeks');
  await tab(page, 'table'); await filters(page, 'All (3)', '12 weeks');
  await expect(page.getByRole('columnheader', { name: 'Progress', exact: true })).toHaveCount(0);
});

test('saved table and chart views apply shared filters while retaining local appearance', async ({ page, account }) => {
  const rows = [activity(1), { ...activity(2), type: 'Ride', sport_type: 'Ride' }];
  for (const row of rows) await account.db.doc(`users/${account.uid}/activities/${row.id}`).set(row);
  const settings = account.db.doc(`users/${account.uid}/settings/interface`);
  await settings.set({ presets: {
    runs: { name: 'Legacy runs', view: 'table', table: { type: 'Run', columns: ['date'], columnsVersion: 2, pageSize: '50' } },
    rides: { name: 'Legacy rides', view: 'charts', charts: { type: 'Ride', period: 52 } },
  } });
  await page.goto('/activities/table');
  await expect(page.getByRole('button', { name: 'Apply saved filter: Legacy runs', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Apply saved filter: Legacy runs', exact: true }).click();
  await filters(page, 'Running (1)', 'All history');
  await expect(page.getByRole('columnheader', { name: 'Distance', exact: true })).toHaveCount(0);
  await tab(page, 'charts'); await filters(page, 'Running (1)', 'All history');
  await page.getByRole('button', { name: 'Apply saved filter: Legacy rides', exact: true }).click();
  await filters(page, 'Cycling (1)', '52 weeks');
  await tab(page, 'table'); await filters(page, 'Cycling (1)', '52 weeks');
  await expect(page.getByRole('columnheader', { name: 'Distance', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset columns', exact: true }).click();
  await filters(page, 'Cycling (1)', '52 weeks');
  await expect(page.getByRole('columnheader', { name: 'Distance', exact: true })).toBeVisible();
});

test('shared controls remain usable on a phone and retain filters after changing tabs', async ({ page, account }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const row of [activity(1), { ...activity(2), type: 'Ride', sport_type: 'Ride' }]) await account.db.doc(`users/${account.uid}/activities/${row.id}`).set(row);
  await page.goto('/activities/table');
  await page.getByRole('button', { name: /^Filters/ }).click();
  await select(page, 'Activity type', 'Cycling (1)');
  await select(page, 'Period', '52 weeks');
  await filters(page, 'Cycling (1)', '52 weeks');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await tab(page, 'charts');
  await page.getByRole('button', { name: /^Filters/ }).click();
  await filters(page, 'Cycling (1)', '52 weeks');
  await expect(page.getByRole('button', { name: 'Saved filters', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('creates and manages one saved filter list from all three tabs with persistence', async ({ page, account }) => {
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity(1));
  const settings = account.db.doc(`users/${account.uid}/settings/interface`);
  await settings.set({ presetOrder: ['oldTable', 'oldCharts'], presets: {
    oldTable: { name: 'Old table', view: 'table', table: { type: 'Run', columns: ['date'], columnsVersion: 2 } },
    oldCharts: { name: 'Old charts', view: 'charts', charts: { type: 'all', period: 52 } },
  } });
  await page.goto('/activities/custom');
  await page.getByRole('button', { name: 'Apply saved filter: Old table', exact: true }).click();
  await filters(page, 'Running (1)', 'All history');
  await page.getByRole('button', { name: 'Apply saved filter: Old charts', exact: true }).click();
  await filters(page, 'All (1)', '52 weeks');
  await select(page, 'Activity type', 'Running (1)');
  await select(page, 'Period', '4 weeks');
  await page.getByRole('button', { name: /^(Saved|Modified) filters$/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('checkbox', { name: 'Include table settings' })).not.toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Include chart layout' })).not.toBeChecked();
  await dialog.getByRole('textbox', { name: 'Filter name' }).fill('My recent runs');
  await dialog.getByRole('button', { name: 'Save as new', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  for (const view of ['table', 'charts', 'custom']) {
    await tab(page, view);
    const shortcuts = page.getByRole('group', { name: 'Quick saved filters', exact: true });
    await expect(shortcuts.getByRole('button')).toHaveText(['Old table', 'Old charts', 'My recent runs']);
    await expect(page.getByRole('button', { name: 'Apply saved filter: My recent runs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await tab(page, 'charts');
  await page.getByRole('button', { name: 'Saved filters', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Filter name' }).fill('Renamed runs');
  await dialog.getByRole('button', { name: 'Rename selected', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  await tab(page, 'table');
  await select(page, 'Period', '12 weeks');
  await page.getByRole('button', { name: 'Modified filters', exact: true }).click();
  await dialog.getByRole('button', { name: 'Overwrite with current filters', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect.poll(async () => Object.values((await settings.get()).data()?.presets ?? {}).find(p => (p as { name?: string }).name === 'Renamed runs')).toEqual({ name: 'Renamed runs', activityFilters: { type: 'Run', period: 12 } });
  await page.reload();
  await tab(page, 'custom');
  await page.getByRole('button', { name: 'Apply saved filter: Renamed runs', exact: true }).click();
  await filters(page, 'Running (1)', '12 weeks');
  await tab(page, 'calendar');
  await expect(page.getByRole('group', { name: 'Quick saved filters', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Saved filters', exact: true })).toHaveCount(0);
  await tab(page, 'custom');
  await page.getByRole('button', { name: 'Saved filters', exact: true }).click();
  await dialog.getByRole('button', { name: 'Delete selected', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Apply saved filter: Renamed runs', exact: true })).toHaveCount(0);
  await expect.poll(async () => Object.keys((await settings.get()).data()?.presets ?? {}).length).toBe(2);
  await page.reload();
  await expect(page.getByRole('group', { name: 'Quick saved filters', exact: true }).getByRole('button')).toHaveText(['Old table', 'Old charts']);
});
