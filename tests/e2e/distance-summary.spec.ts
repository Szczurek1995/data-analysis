import { test, expect, activity } from './fixtures';

const sports = ['Run', 'Ride', 'Swim', 'Hike', 'Walk', 'Rowing', 'Canoeing', 'Kayaking', 'NordicSki', 'AlpineSki', 'InlineSkate', 'Skateboard'];
const block = (id: string, kind: string, compact: boolean) => ({ id, kind, title: '', compact, width: 1, summaryWidth: 1, columns: [], pageSize: '20' });

for (const width of [1400, 390]) {
  test(`shows compact sport distances in Charts and Custom at ${width}px`, async ({ page, account }) => {
    test.setTimeout(120_000); await page.setViewportSize({ width, height: 1000 });
    const root = `users/${account.uid}`;
    const batch = account.db.batch();
    for (const [index, sport] of sports.entries()) batch.set(account.db.doc(`${root}/activities/${index + 1}`), { ...activity(index + 1), type: sport, sport_type: sport, distance: sport === 'Swim' ? 978 : sport === 'Ride' ? 20000 : 5000 });
    batch.set(account.db.doc(`${root}/activities/20`), { ...activity(20), sport_type: 'TrailRun', distance: 1000 });
    batch.set(account.db.doc(`${root}/activities/21`), { ...activity(21), type: 'Yoga', sport_type: 'Yoga', distance: 0 });
    batch.set(account.db.doc(`${root}/settings/interface`), {
      activityFilters: { type: 'all', period: 'all' },
      layout: { blocksVersion: 2, blocks: [block('charts-count', 'count', true), block('charts-distance', 'distance', true), block('charts-time', 'time', true)] },
      custom: { blocks: [block('custom-distance', 'distance', false)] },
    });
    await batch.commit();
    for (const view of ['charts', 'custom']) {
      await page.goto(`/activities/${view}`);
      const summary = page.locator(`[data-dashboard-block="${view}-distance"]`);
      await expect(summary.getByText('13 sports', { exact: true })).toBeVisible();
      await expect(summary.getByText('Distance by sport', { exact: true })).toBeVisible();
      await expect(summary.getByText('Running', { exact: true })).toHaveCount(0);
      const trigger = summary.getByRole('button', { name: 'View distances', exact: true });
      await trigger.focus(); await page.keyboard.press('Enter');
      const details = page.getByRole('dialog', { name: 'View distances', exact: true });
      await expect(details).toBeVisible();
      await expect(details.locator('dt')).toHaveCount(13);
      await expect(details.locator('dt').first()).toHaveText('Cycling');
      await expect(details.locator('dt').nth(1)).toHaveText('Running');
      await expect(details.locator('dt').last()).toHaveText('Yoga');
      await expect(details.getByText('978 m', { exact: true })).toBeAttached();
      await expect(details.getByText('6.00 km', { exact: true })).toBeAttached();
      const region = details.getByRole('region', { name: 'Sport distances', exact: true });
      expect(await region.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
      const bounds = await details.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      await page.screenshot({ path: `test-results/distance-summary-${view}-${width}.png`, fullPage: true });
      await page.keyboard.press('Escape'); await expect(details).toHaveCount(0);
      await expect(trigger).toBeFocused();
      if (view === 'charts') {
        const height = await summary.locator('[aria-label="Training summary"]').boundingBox();
        const count = await page.locator('[data-dashboard-block="charts-count"] [aria-label="Training summary"]').boundingBox();
        expect(height!.height - count!.height).toBeLessThanOrEqual(40);
      }
    }
    const activityType = page.getByRole('combobox', { name: 'Activity type', exact: true });
    if (!await activityType.isVisible()) await page.getByRole('button', { name: /^Filters/ }).click();
    await activityType.click();
    await page.getByRole('option', { name: 'Running (2)', exact: true }).click();
    const single = page.locator('[data-dashboard-block="custom-distance"]');
    await expect(single.getByText('6.00 km', { exact: true })).toBeVisible();
    await expect(single.getByText('Running', { exact: true })).toHaveCount(0);
    await expect(single.getByRole('button', { name: 'View distances', exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
