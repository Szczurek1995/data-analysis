import { test, expect, activity } from './fixtures';
import { localDay, shiftDay } from '../../app/utils/training/metrics';

for (const width of [1400, 390]) {
  test(`saves custom dates across views and reload, and searches names locally at ${width}px`, async ({ page, account }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    const today = localDay(new Date()), start = shiftDay(today, -26);
    const root = `users/${account.uid}`;
    for (const [id, date, name] of [[1, start, 'Łódź intervals'], [2, today, 'Easy workout'], [3, shiftDay(today, -35), 'Old workout']] as const) await account.db.doc(`${root}/activities/${id}`).set({ ...activity(id), name, start_date: date + 'T12:00:00Z' });
    await account.db.doc(`${root}/settings/interface`).set({ activityFilters: { type: 'Run', period: 4 } });
    await page.goto('/activities/table');
    await expect(page.locator('#activity-table table tbody')).toContainText('Łódź intervals', { timeout: 60_000 });
    if (width < 640) await page.getByRole('button', { name: /^Filters/ }).click();
    const period = page.getByRole('combobox', { name: 'Period', exact: true });
    await expect(period).toBeEnabled({ timeout: 60_000 });
    await period.click(); await page.getByRole('option', { name: 'Custom range', exact: true }).click();
    const range = page.getByRole('dialog', { name: 'Custom activity range' });
    await range.getByLabel('From', { exact: true }).click();
    await page.locator(`[data-reka-calendar-cell-trigger][data-value="${start}"]:not([data-outside-view])`).click({ timeout: 15_000 });
    await range.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect.poll(async () => (await account.db.doc(`${root}/settings/interface`).get()).data()?.activityFilters).toEqual({ type: 'Run', period: 'custom', range: { start, end: today } });
    await page.getByRole('button', { name: /^(Saved|Modified) filters$/ }).click();
    const saved = page.getByRole('dialog', { name: 'Saved filters' });
    await saved.getByLabel('Filter name', { exact: true }).fill('My custom dates');
    await saved.getByRole('button', { name: 'Save as new' }).click();
    await saved.getByRole('button', { name: 'Close', exact: true }).first().click();
    const search = page.getByRole('searchbox', { name: 'Search activities', exact: true });
    await search.fill('LODZ');
    await expect(page.locator('#activity-table table tbody')).toContainText('Łódź intervals');
    await expect(page.locator('#activity-table table tbody')).not.toContainText('Easy workout');
    for (const view of ['charts', 'custom']) {
      await page.locator(`[data-activity-tab="${view}"]`).click();
      if (width < 640) await page.getByRole('button', { name: /^Filters/ }).click();
      await expect(page.getByRole('combobox', { name: 'Period', exact: true })).toHaveText('Custom range');
      await expect(page.getByRole('button', { name: 'Apply saved filter: My custom dates' })).toHaveAttribute('aria-pressed', 'true');
    }
    await page.reload();
    if (width < 640) await page.getByRole('button', { name: /^Filters/ }).click();
    await expect(page.getByRole('combobox', { name: 'Period', exact: true })).toHaveText('Custom range');
    await page.locator('[data-activity-tab="table"]').click();
    await expect(page.getByRole('searchbox', { name: 'Search activities', exact: true })).toHaveValue('');
    await expect(page.locator('#activity-table table tbody')).toContainText('Easy workout');
    await expect(page.locator('#activity-table table tbody')).not.toContainText('Old workout');
  });

  test(`copies a week and a saved workout with clean state, retaining occupied days at ${width}px`, async ({ page, account }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    const today = localDay(new Date()), target = shiftDay(today, 7), root = `users/${account.uid}`;
    await account.db.doc(`${root}/activities/1`).set({ ...activity(), start_date: today + 'T12:00:00Z' });
    const originals = ['Run', 'Ride', 'Swim'].map((sport, index) => ({ id: `source-${index}`, sport, date: today, kind: `Copy source ${sport}`, description: 'Original plan', distance: 2000, seconds: 1800, planId: 'original-analysis', activityId: index === 0 ? 1 : null, skipped: index === 1, notes: 'Do not copy notes', effort: 8 }));
    for (const row of originals) await account.db.doc(`${root}/plannedWorkouts/${row.id}`).set(row);
    await account.db.doc(`${root}/plannedWorkouts/occupied`).set({ ...originals[2], id: 'occupied', date: target });
    await page.goto('/activities/calendar');
    await expect(page.locator('#calendarControls').getByRole('button', { name: 'Copy week', exact: true, includeHidden: true })).toBeEnabled({ timeout: 60_000 });
    if (width < 640) await page.getByRole('button', { name: 'Calendar controls', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Copy week', exact: true })).toBeEnabled({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Copy week', exact: true }).click();
    const copy = page.getByRole('dialog', { name: 'Copy week', exact: true });
    await expect(copy.getByRole('checkbox')).toHaveCount(3);
    await expect(copy).toContainText('Already planned on this day (kept)');
    await copy.getByRole('button', { name: 'Copy selected workouts' }).click();
    await expect(copy).toBeHidden();
    await expect.poll(async () => (await account.db.collection(`${root}/plannedWorkouts`).get()).size).toBe(7);
    const documents = (await account.db.collection(`${root}/plannedWorkouts`).get()).docs;
    const copies = documents.filter(doc => !doc.id.startsWith('source-') && doc.id !== 'occupied');
    for (const doc of copies) expect(doc.data()).toMatchObject({ date: target, planId: null, activityId: null, skipped: false, notes: '', effort: null });
    for (const original of originals) expect((await account.db.doc(`${root}/plannedWorkouts/${original.id}`).get()).data()).toEqual(original);
    await page.locator('[data-workout-id="source-0"]:visible').click();
    await page.getByRole('button', { name: 'Edit Copy source Run', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Edit planned workout' });
    await editor.getByLabel('Training notes (optional)').fill('Unsaved changes');
    await editor.getByRole('button', { name: 'Copy workout', exact: true }).click();
    const single = page.getByRole('dialog', { name: 'Copy workout', exact: true });
    await expect(single).toContainText('last saved plan');
    await expect(single.getByRole('checkbox')).toHaveCount(1);
    await single.getByRole('button', { name: 'Copy selected workouts' }).click();
    await expect(single).toBeHidden();
    await expect.poll(async () => (await account.db.collection(`${root}/plannedWorkouts`).get()).size).toBe(8);
    await expect(editor.getByRole('button', { name: 'Copy workout', exact: true })).toBeFocused();
  });
}
