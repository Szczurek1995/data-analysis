import { test, expect, activity } from './fixtures';

test('progress visibility follows the activity filter and remembers the column toggle', async ({ page, account }) => {
  const types = ['Run', 'Ride', 'Swim', 'WeightTraining'];
  for (const [index, type] of types.entries()) await account.db.doc(`users/${account.uid}/activities/${index + 1}`).set({ ...activity(index + 1), type, sport_type: type });
  // Existing accounts did not store Progress in their editable-column list.
  const settings = account.db.doc(`users/${account.uid}/settings/interface`);
  await settings.set({ table: { type: 'Ride', columns: ['date', 'distance'] } });
  await page.goto('/activities/table');
  const progress = page.getByRole('columnheader', { name: 'Progress', exact: true });
  await expect(progress).toBeVisible();
  const columns = page.getByRole('combobox', { name: /^Columns \(/ });
  await columns.click();
  await page.getByRole('option', { name: 'Progress', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(progress).toHaveCount(0);
  await expect.poll(async () => (await settings.get()).data()?.table.columnsVersion).toBe(2);
  expect((await settings.get()).data()?.table.columns).not.toContain('progress');
  await page.reload();
  await expect(columns).toBeEnabled();
  await expect(progress).toHaveCount(0);
  await columns.click();
  await page.getByRole('option', { name: 'Progress', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(progress).toBeVisible();
  for (const type of ['Swim', 'WeightTraining', 'Run']) {
    await page.getByRole('combobox', { name: 'Activity type', exact: true }).click();
    await page.getByRole('option', { name: `${type === 'Run' ? 'Running' : type === 'Ride' ? 'Cycling' : type === 'Swim' ? 'Swimming' : type} (1)`, exact: true }).click();
    if (type === 'WeightTraining') await expect(progress).toHaveCount(0); else await expect(progress).toBeVisible();
  }
  await page.getByRole('combobox', { name: 'Activity type', exact: true }).click();
  await page.getByRole('option', { name: 'All (4)', exact: true }).click();
  await expect(progress).toHaveCount(0);
  await columns.click();
  await expect(page.getByRole('option', { name: 'Progress', exact: true })).toHaveCount(0);
});

test('synchronizes activities, persists them and restores them after reload', async ({ page, account }) => {
  const row = activity();
  await page.route('**/api/strava/activities?**', route => route.fulfill({ json: [row] }));
  await page.goto('/activities/table');
  await page.getByRole('button', { name: 'Sync new activities', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Download', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText(row.name, { exact: true })).toBeVisible();
  expect((await account.db.doc(`users/${account.uid}/activities/1`).get()).data()?.distance).toBe(5000);
  await expect.poll(async () => (await account.db.doc(`users/${account.uid}/settings/sync`).get()).data()?.lastSync).toBe(row.start_date);
  await page.reload();
  await expect(page.getByText(row.name, { exact: true })).toBeVisible();
});

test('recovers an unsaved draft across reloads and clears it only after confirmed save', async ({ page, account }) => {
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await page.goto('/analysis');
  await expect(page.getByRole('button', { name: 'Generate analysis', exact: true })).toBeVisible();
  const key = 'strava_pending_analysis:' + account.uid;
  const draft = { id: 'recovered', date: new Date().toISOString(), analysis: '<h3>Odzyskany plan</h3><p>Spokojny bieg.</p>', ai: { provider: 'openai', model: 'gpt-6-luna' } };
  await page.evaluate(({ key, draft }) => sessionStorage.setItem(key, JSON.stringify(draft)), { key, draft });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Unsaved analysis' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Odzyskany plan' })).toBeVisible();
  await expect(page.getByText('gpt-6-luna', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Unsaved analysis' })).toHaveCount(0);
  await expect.poll(async () => (await account.db.doc(`users/${account.uid}/analyses/recovered`).get()).data()?.analysis).toBe(draft.analysis);
  expect((await account.db.doc(`users/${account.uid}/analyses/recovered`).get()).data()?.ai).toEqual(draft.ai);
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
});

test('reorders dashboard blocks by keyboard on a small screen and persists the result', async ({ page, account }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  const filters = { type: 'all', period: 12 };
  await account.db.doc(`users/${account.uid}/settings/interface`).set({ custom: { filters, blocks: [
    { id: 'count', kind: 'count', title: 'Sessions', width: 1, inheritFilters: true, filters },
    { id: 'distance', kind: 'distance', title: 'Distance', width: 1, inheritFilters: true, filters },
  ] } });
  await page.goto('/activities/custom');
  const handle = page.getByRole('button', { name: 'Reorder Sessions', exact: true });
  await expect(handle).toBeEnabled();
  await handle.focus(); await page.keyboard.press('ArrowDown');
  await expect(handle).toBeFocused();
  await expect(page.locator('[data-dashboard-block]').first()).toHaveAttribute('data-dashboard-block', 'distance');
  await expect.poll(async () => (await account.db.doc(`users/${account.uid}/settings/interface`).get()).data()?.custom.blocks[0].id).toBe('distance');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Edit dashboard', exact: true })).toBeFocused();
  await page.reload();
  await expect(page.locator('[data-dashboard-block]').first()).toHaveAttribute('data-dashboard-block', 'distance');
});

test('loads older analysis pages without selecting unseen records', async ({ page, account }) => {
  const batch = account.db.batch();
  for (let i = 0; i < 25; i++) batch.set(account.db.doc(`users/${account.uid}/analyses/plan-${i}`), { id: `plan-${i}`, date: new Date(Date.now() - i * 60_000).toISOString(), analysis: `<p>Plan ${i}</p>` });
  await batch.commit();
  await page.goto('/analysis');
  await expect(page.getByRole('button', { name: /^Analysis from / })).toHaveCount(20);
  await page.getByLabel('Select loaded (0/20)', { exact: true }).click();
  await expect(page.getByText('Select loaded (20/20)', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Load older analyses', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Analysis from / })).toHaveCount(25);
  await expect(page.getByText('Select loaded (20/25)', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load older analyses', exact: true })).toHaveCount(0);
});
