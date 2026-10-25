import { test, expect, activity } from './fixtures';
import { createDashboardBlock } from '../../app/utils/dashboard/custom-dashboard';

for (const [view, width] of [['charts', 1400], ['custom', 390]] as const) {
  test('switches distance sports in one chart in ' + view + ' at ' + width + 'px', async ({ page, account }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    const block = { ...createDashboardBlock('distanceChart'), id: 'distance-tabs', width: 2 };
    await account.db.doc('users/' + account.uid + '/settings/interface').set({ activityFilters: { type: 'all', period: 4 }, layout: { blocks: [block], blocksVersion: 2 }, custom: { blocks: [block] } });
    for (const [index, sport] of ['Run', 'Ride', 'Soccer', 'Swim'].entries()) await account.db.doc('users/' + account.uid + '/activities/' + (index + 1)).set({ ...activity(index + 1), type: sport, sport_type: sport, distance: sport === 'Soccer' ? 0 : sport === 'Swim' ? 1500 : 10000, ...(sport === 'Swim' ? { start_date: '2020-01-01T12:00:00Z' } : {}) });
    await page.goto('/activities/' + view);
    const card = page.locator('[data-dashboard-block="distance-tabs"]');
    const tabs = card.getByRole('tablist', { name: 'Distance chart sports', exact: true });
    await expect(tabs).toBeVisible({ timeout: 60_000 });
    await expect(tabs.getByRole('tab')).toHaveCount(2);
    await expect(tabs.getByRole('tab', { name: 'Football', exact: true })).toHaveCount(0);
    await expect(tabs.getByRole('tab', { name: 'Swimming', exact: true })).toHaveCount(0);
    await expect(card.locator('canvas')).toHaveCount(1);
    const first = tabs.getByRole('tab', { selected: true });
    const firstName = (await first.textContent())!.trim();
    await tabs.getByRole('tab', { name: 'Running', exact: true }).focus(); await page.keyboard.press('ArrowLeft');
    const cycling = tabs.getByRole('tab', { name: 'Cycling', exact: true });
    await expect(cycling).toHaveAttribute('aria-selected', 'true');
    await expect(cycling).toBeFocused();
    await expect(card.getByRole('tabpanel').getByRole('heading', { name: 'Cycling', exact: true })).toBeVisible();
    await expect(card.locator('canvas')).toHaveCount(1);
    await expect(card.getByRole('button', { name: 'Reorder Distance over time', exact: true })).toHaveCount(1);
    if (width < 640) await page.getByRole('button', { name: /^Filters/ }).click();
    await page.getByRole('combobox', { name: 'Period', exact: true }).click();
    await page.getByRole('option', { name: 'All history', exact: true }).click();
    await expect(tabs.getByRole('tab')).toHaveCount(3);
    await expect(cycling).toHaveAttribute('aria-selected', 'true');
    await tabs.getByRole('tab', { name: 'Swimming', exact: true }).click();
    await expect(card.locator('canvas')).toHaveCount(1);
    if (width < 640) {
      await card.getByRole('button', { name: 'View data: Swimming', exact: true }).click();
      const details = page.getByRole('dialog', { name: 'Swimming', exact: true });
      await expect(details.getByRole('cell', { name: '1500 m', exact: true })).toBeVisible();
      await details.locator('.app-dialog-footer').getByRole('button', { name: 'Close', exact: true }).click();
    } else {
      await card.getByRole('tabpanel').locator('summary').click();
      await expect(card.getByRole('tabpanel').getByRole('cell', { name: '1500 m', exact: true })).toBeVisible();
    }
    await page.getByRole('combobox', { name: 'Period', exact: true }).click();
    await page.getByRole('option', { name: '4 weeks', exact: true }).click();
    await expect(tabs.getByRole('tab', { name: 'Swimming', exact: true })).toHaveCount(0);
    await expect(tabs.getByRole('tab', { name: firstName, exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(card.getByRole('tabpanel')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await card.screenshot({ path: 'test-results/distance-sport-tabs-' + view + '.png' });
  });
}
