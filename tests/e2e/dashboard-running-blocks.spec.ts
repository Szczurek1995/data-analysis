import { test, expect, activity } from './fixtures';
import { createDashboardBlock } from '../../app/utils/dashboard/custom-dashboard';
import { localDay } from '../../app/utils/training/running';

test('upgrades a saved chart layout, moves and resizes running blocks, and restores them after reload', async ({ page, account }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const summary = { ...createDashboardBlock('count'), id: 'old-summary', title: 'My sessions', compact: true, summaryWidth: 2 as const };
  const chart = { ...createDashboardBlock('distanceChart'), id: 'old-chart', title: 'My distance', width: 2 as const };
  const custom = { ...createDashboardBlock('types'), id: 'custom-original' };
  const reference = account.db.doc(`users/${account.uid}/settings/interface`);
  await reference.set({ layout: { blocks: [summary, chart, { ...createDashboardBlock('runningComparison'), id: 'chart-runningComparison', width: 2 }, { ...createDashboardBlock('runningGoals'), id: 'chart-runningGoals', width: 2 }, { ...createDashboardBlock('runningTrends'), id: 'chart-runningTrends', width: 2 }] }, custom: { blocks: [custom] }, activityFilters: { type: 'Ride', period: 12 } });
  await account.db.doc(`users/${account.uid}/activities/1`).set({ ...activity(), start_date: localDay(new Date()) + 'T10:00:00Z' });
  await account.db.doc(`users/${account.uid}/runningGoals/week-count`).set({ id: 'week-count', period: 'week', metric: 'count', target: 3 });
  await page.goto('/activities/charts');
  const goals = page.getByRole('region', { name: 'Training goals', exact: true });
  await expect(goals).toBeVisible({ timeout: 60_000 });
  await expect(goals.getByText('1 sessions / 3 sessions', { exact: false })).toBeVisible();
  const blocks = page.locator('[data-dashboard-block]');
  await expect(blocks).toHaveCount(5);
  for (const title of ['Period comparison', 'Training goals', 'Sport trends']) {
    await expect(page.getByRole('button', { name: `Reorder ${title}`, exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: `Reduce ${title} to one column`, exact: true })).toBeVisible();
  }
  await goals.getByRole('button', { name: 'Reduce Training goals to one column', exact: true }).click();
  const handle = goals.getByRole('button', { name: 'Reorder Training goals', exact: true });
  await handle.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  await expect(handle).toBeFocused();
  await expect(blocks.first()).toHaveAttribute('data-dashboard-block', 'chart-runningGoals');
  await expect(blocks.first()).toHaveClass(/xl:col-span-3/);

  // The same pointer controller also moves an existing summary across a running block.
  const summaryHandle = page.getByRole('button', { name: 'Reorder My sessions', exact: true });
  await summaryHandle.scrollIntoViewIfNeeded();
  const from = (await summaryHandle.boundingBox())!;
  const to = (await goals.getByRole('heading', { name: 'Training goals', exact: true }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(blocks.first()).toHaveAttribute('data-dashboard-block', 'old-summary');
  const expected = ['old-summary', 'chart-runningGoals', 'old-chart', 'chart-runningComparison', 'chart-runningTrends'];
  await expect.poll(async () => (await reference.get()).data()?.layout.blocks.map((block: { id: string }) => block.id)).toEqual(expected);
  const saved = (await reference.get()).data()!;
  expect(saved.layout.blocksVersion).toBe(2);
  expect(saved.layout.blocks[0]).toMatchObject(summary);
  expect(saved.custom.blocks).toEqual([custom]);
  expect(saved.activityFilters).toEqual({ type: 'Ride', period: 12 });
  await page.reload();
  await expect(blocks).toHaveCount(5);
  await expect.poll(() => blocks.evaluateAll(elements => elements.map(element => element.getAttribute('data-dashboard-block')))).toEqual(expected);
  await expect(page.locator('[data-dashboard-block="chart-runningGoals"]')).toHaveClass(/xl:col-span-3/);
  await expect(goals.getByText('1 sessions / 3 sessions', { exact: false })).toBeVisible();
  await goals.screenshot({ path: 'test-results/shared-running-block-header-dark.png' });
  await page.goto('/activities/custom');
  await expect(page.locator('[data-dashboard-block]')).toHaveCount(1);
  await expect(page.locator('[data-dashboard-block]')).toHaveAttribute('data-dashboard-block', 'custom-original');
});

test('running block headers remain usable by keyboard on mobile without horizontal overflow', async ({ page, account }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const reference = account.db.doc(`users/${account.uid}/settings/interface`);
  await reference.set({ layout: { blocks: [{ ...createDashboardBlock('runningComparison'), id: 'chart-runningComparison', width: 2 }, { ...createDashboardBlock('runningGoals'), id: 'chart-runningGoals', width: 2 }, { ...createDashboardBlock('runningTrends'), id: 'chart-runningTrends', width: 2 }] } }); // Previous versions still displayed the three fixed running sections.
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await page.goto('/activities/charts');
  const handle = page.getByRole('button', { name: 'Reorder Training goals', exact: true });
  await expect(handle).toBeEnabled({ timeout: 60_000 });
  await handle.focus();
  await page.keyboard.press('ArrowUp');
  await expect(handle).toBeFocused();
  await expect(page.locator('[data-dashboard-block]').first()).toHaveAttribute('data-dashboard-block', 'chart-runningGoals');
  await expect.poll(async () => (await reference.get()).data()?.layout.blocks[0]?.kind).toBe('goals');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/shared-running-blocks-mobile.png', fullPage: true });
});
