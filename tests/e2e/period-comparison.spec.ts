import { test, expect, activity } from './fixtures';
import { comparisonPreset } from '../../app/utils/training/metrics';
import { createDashboardBlock } from '../../app/utils/dashboard/custom-dashboard';

for (const { width, colorScheme } of [{ width: 1400, colorScheme: 'light' }, { width: 390, colorScheme: 'dark' }] as const) {
  test(`compares periods and inspects source activities in Charts and Custom at ${width}px`, async ({ page, account }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const ranges = comparisonPreset('months');
    const comparison = { ...createDashboardBlock('comparison'), id: 'comparison', sport: 'Run' };
    const blocks = [createDashboardBlock('count'), comparison];
    const reference = account.db.doc(`users/${account.uid}/settings/interface`);
    await reference.set({ layout: { blocks }, custom: { blocks }, activityFilters: { type: 'Ride', period: 4 } });
    for (const [id, date, name, sport, distance] of [
      [1, ranges.previous.start, 'Source period A', 'Run', 5000],
      [2, ranges.current.start, 'Source period B', 'Run', 8000],
      [3, ranges.current.start, 'Excluded cycling', 'Ride', 90000],
    ] as const) await account.db.doc(`users/${account.uid}/activities/${id}`).set({ ...activity(id), name, sport_type: sport, type: sport, distance, start_date: date + 'T12:00:00' });

    await page.goto('/activities/charts');
    for (const view of ['charts', 'custom'] as const) {
      if (view === 'custom') await page.locator('[data-activity-tab="custom"]').click();
      const region = page.getByRole('region', { name: 'Period comparison', exact: true });
      await expect(region).toBeVisible({ timeout: 60_000 });
      await region.getByRole('button', { name: 'Last full month', exact: true }).click();
      await region.locator('fieldset').nth(1).getByLabel('To', { exact: true }).click();
      await page.locator(`[data-reka-calendar-cell-trigger][data-value="${ranges.current.start}"]:not([data-outside-view])`).click();
      await expect(region).toContainText('Period B: 1 day');
      await expect(region).toContainText('The periods have different lengths.');
      const summary = region.getByRole('table', { name: 'Training metrics for periods A and B', exact: true });
      await expect(summary.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Distance', exact: true }) })).toContainText('3.00 km');
      await expect(region.getByRole('img', { name: /^Training time: daily comparison/ })).toBeVisible();
      const metric = region.getByRole('combobox', { name: 'Comparison metric', exact: true });
      await metric.focus(); await page.keyboard.press('Space');
      await page.getByRole('option', { name: 'Sessions', exact: true }).click();
      await expect(region.getByRole('img', { name: /^Sessions: daily comparison/ })).toBeVisible();
      await metric.click(); await page.getByRole('option', { name: 'Distance', exact: true }).click();
      await expect(region.getByRole('img', { name: /^Distance: daily comparison/ })).toBeVisible();

      await region.getByText('View data', { exact: true }).click();
      const daily = page.getByRole('table', { name: 'Distance by day for periods A and B', exact: true });
      await expect(daily).toBeVisible();
      await expect(daily.locator('tbody tr').first()).toContainText('5.00 km');
      await expect(daily.locator('tbody tr').first()).toContainText('8.00 km');
      await expect(daily.locator('tbody tr').nth(1).locator('td').last()).toHaveText('—');
      if (width < 640) await page.getByRole('dialog', { name: 'Distance: daily comparison', exact: true }).getByRole('button', { name: 'Close', exact: true }).first().click();

      const open = region.getByRole('button', { name: 'View activities', exact: true });
      await open.click();
      const dialog = page.getByRole('dialog', { name: 'Period comparison: activities', exact: true });
      await expect(dialog.getByRole('tabpanel')).toContainText('Source period A');
      await expect(dialog.getByRole('tabpanel')).not.toContainText('Source period B');
      await dialog.getByRole('tab', { name: 'Period A (1)', exact: true }).focus();
      await page.keyboard.press('ArrowRight');
      await expect(dialog.getByRole('tab', { name: 'Period B (1)', exact: true })).toHaveAttribute('aria-selected', 'true');
      await expect(dialog.getByRole('tabpanel')).toContainText('Source period B');
      await expect(dialog.getByRole('tabpanel')).not.toContainText('Excluded cycling');
      await expect(dialog.getByRole('columnheader', { name: 'Pace', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(open).toBeFocused();
      await expect(summary).toContainText('60.0%');

      if (width >= 1280) await region.getByRole('button', { name: 'Reduce Period comparison to one column', exact: true }).click();
      else await expect(region.locator('[data-width-control]')).toBeHidden();
      const handle = region.getByRole('button', { name: 'Reorder Period comparison', exact: true });
      await handle.focus(); await page.keyboard.press('ArrowUp');
      await expect(handle).toBeFocused();
      await expect(page.locator(`[data-dashboard-block="comparison"]:visible`)).toHaveClass(width >= 1280 ? /xl:col-span-3/ : /xl:col-span-6/);
      await expect.poll(async () => (await reference.get()).data()?.[view === 'charts' ? 'layout' : 'custom'].blocks[0].id).toBe('comparison');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/period-comparison-${view}-${colorScheme}.png`, fullPage: true });
    }
  });
}
