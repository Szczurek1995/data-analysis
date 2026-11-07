import { test, expect, activity } from './fixtures';
import { createDashboardBlock } from '../../app/utils/dashboard/custom-dashboard';
import { localDay, shiftDay } from '../../app/utils/training/metrics';

for (const width of [1400, 390]) {
  test(`adds and reviews training history in both dashboards at ${width}px`, async ({ page, account }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light', reducedMotion: 'reduce' });
    const today = localDay(new Date()), plannedDate = shiftDay(today, -1);
    const reference = account.db.doc(`users/${account.uid}/settings/interface`);
    await reference.set({ layout: { blocks: [createDashboardBlock('count')] }, custom: { blocks: [createDashboardBlock('count')] }, activityFilters: { type: 'Ride', period: 4 } });
    const base = { date: plannedDate, sport: 'Run', kind: 'Completed run', description: '', distance: 6000, seconds: 1800, planId: null, activityId: 1, skipped: false, notes: '', effort: null };
    for (const row of [
      { ...base, id: 'completed' }, { ...base, id: 'skipped', kind: 'Skipped run', activityId: null, skipped: true },
      { ...base, id: 'future', date: shiftDay(today, 1), kind: 'Future run', activityId: null },
      { ...base, id: 'ride', sport: 'Ride', kind: 'Planned ride', activityId: null },
    ]) await account.db.doc(`users/${account.uid}/plannedWorkouts/${row.id}`).set(row);
    await account.db.doc(`users/${account.uid}/activityLinks/1`).set({ activityId: 1, workoutId: 'completed' });
    await account.db.doc(`users/${account.uid}/activities/1`).set({ ...activity(1), name: 'Earlier linked run', start_date: '2020-01-01T12:00:00', distance: 5000 });
    await account.db.doc(`users/${account.uid}/activities/2`).set({ ...activity(2), name: 'Unlinked completion', start_date: '2020-01-02T12:00:00', distance: 7000 });
    await page.goto('/activities/charts');

    for (const view of ['charts', 'custom'] as const) {
      if (view === 'custom') await page.locator('[data-activity-tab="custom"]').click();
      const customize = page.getByRole('button', { name: view === 'charts' ? 'Customize view' : 'Edit dashboard', exact: true });
      await expect(customize).toBeEnabled({ timeout: 60_000 });
      await customize.click();
      const editor = page.getByRole('dialog', { name: view === 'charts' ? 'Customize view' : 'Edit dashboard', exact: true });
      await editor.getByRole('combobox', { name: 'Block type', exact: true }).click();
      await page.getByRole('option', { name: 'Training plan history', exact: true }).click();
      await editor.getByRole('button', { name: 'Add block', exact: true }).click();
      await editor.getByRole('combobox', { name: 'Sport context', exact: true }).click();
      await page.getByRole('option', { name: 'Running', exact: true }).click();
      await editor.getByRole('button', { name: 'Save', exact: true }).click();
      const region = page.getByRole('region', { name: 'Training plan history', exact: true });
      await expect(region).toBeVisible();
      await expect(region).toContainText(view === 'charts' ? '1/2 completed · 50.0% completed' : '2/2 completed · 100.0% completed');
      await expect(region).toContainText('12.00');
      await expect(region.getByRole('img', { name: /^Weekly training plan status/ })).toBeVisible();
      await region.getByText('View data', { exact: true }).click();
      const weeks = page.getByRole('table', { name: 'Training plan history by week', exact: true });
      await expect(weeks).toBeVisible();
      const openWeek = weeks.locator('button[aria-label^="View workouts for"]:enabled').first();
      await openWeek.focus(); await expect(openWeek).toBeFocused(); await page.keyboard.press('Enter');
      const details = page.getByRole('dialog', { name: 'Training plan history: workouts', exact: true });
      await expect(details).toContainText('Earlier linked run');
      await expect(details).not.toContainText('Future run');
      await expect(details).not.toContainText('Planned ride');
      if (view === 'charts') {
        await details.getByRole('button', { name: `Review Skipped run on ${plannedDate}`, exact: true }).click();
        const workout = page.getByRole('dialog', { name: 'Edit planned workout', exact: true });
        await workout.getByRole('checkbox', { name: 'Mark as skipped', exact: true }).uncheck();
        await workout.getByRole('combobox', { name: 'Completed Strava activity', exact: true }).click();
        await page.getByRole('option', { name: /Unlinked completion/ }).click();
        await workout.getByRole('button', { name: 'Save workout', exact: true }).click();
        await expect(workout).toHaveCount(0);
        await expect(details).toContainText('2/2 completed · 100.0% completed');
        await expect(details).toContainText('Unlinked completion');
      }
      await page.keyboard.press('Escape');
      await expect(details).toHaveCount(0);
      await expect(openWeek).toBeFocused();
      if (width < 640) await page.getByRole('dialog', { name: 'Training plan history: weeks', exact: true }).getByRole('button', { name: 'Close', exact: true }).first().click();
      if (width >= 1280) await region.getByRole('button', { name: 'Reduce Training plan history to one column', exact: true }).click();
      const handle = region.getByRole('button', { name: 'Reorder Training plan history', exact: true });
      await handle.focus(); await page.keyboard.press('ArrowUp');
      await expect(handle).toBeFocused();
      const section = view === 'charts' ? 'layout' : 'custom';
      await expect.poll(async () => (await reference.get()).data()?.[section].blocks[0].kind).toBe('executionHistory');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await region.screenshot({ path: `test-results/execution-history-${view}-${width}.png` });
      await page.reload();
      await expect(region).toContainText('2/2 completed · 100.0% completed', { timeout: 60_000 });
      await expect(region).toContainText('12.00');
      const block = page.locator('[data-dashboard-block]:visible').first();
      await expect(block).toHaveClass(width >= 1280 ? /xl:col-span-3/ : /xl:col-span-6/);
    }
    // Removing the explicit sport restores the shared filter as the history scope.
    const custom = (await reference.get()).data()!.custom.blocks;
    delete custom[0].sport;
    await reference.update({ 'custom.blocks': custom });
    const region = page.getByRole('region', { name: 'Training plan history', exact: true });
    await expect(region).toContainText('0/1 completed');
    await expect(region).toContainText('Cycling');
    await expect(region).toContainText('uses activity date filters');
  });
}
