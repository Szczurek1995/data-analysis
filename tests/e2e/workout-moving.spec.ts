import { test, expect, activity } from './fixtures';
import { currentRange, localDay, shiftDay } from '../../app/utils/training/running';

const planned = (id: string, date: string, activityId: number | null = null) => ({ id, date, kind: id, description: 'Keep description', distance: 5000, seconds: 1800, planId: null, activityId, skipped: false, notes: 'Keep notes', effort: 4 });

test('drags a planned workout both ways within future dates, preserves other runs and locks completed runs', async ({ page, account }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: 'dark' });
  const prefix = shiftDay(currentRange('month').end, 1).slice(0, 8), sourceDay = prefix + '15', destination = prefix + '17', earlier = prefix + '14', completedDay = localDay(new Date());
  const root = `users/${account.uid}`;
  await account.db.doc(`${root}/activities/1`).set({ ...activity(), start_date: completedDay + 'T10:00:00Z' });
  for (const row of [planned('move-run', sourceDay), planned('keep-run', sourceDay), planned('completed-run', completedDay, 1)]) await account.db.doc(`${root}/plannedWorkouts/${row.id}`).set(row);
  await page.goto('/activities/calendar');
  await page.getByRole('button', { name: 'Next month', exact: true }).click();
  const handle = page.locator('[data-workout-id="move-run"]');
  await expect(handle).toHaveAttribute('data-movable', 'true');
  const target = page.locator(`[data-workout-day="${destination}"]`);
  await handle.dragTo(target);
  const reference = account.db.doc(`${root}/plannedWorkouts/move-run`);
  await expect.poll(async () => (await reference.get()).data()?.date).toBe(destination);
  expect((await reference.get()).data()).toMatchObject({ ...planned('move-run', destination) });
  expect((await account.db.doc(`${root}/plannedWorkouts/keep-run`).get()).data()?.date).toBe(sourceDay);
  await expect(target.locator('[data-workout-id="move-run"]')).toBeVisible();
  await handle.dragTo(page.locator(`[data-workout-day="${earlier}"]`));
  await expect.poll(async () => (await reference.get()).data()?.date).toBe(earlier);
  await page.getByRole('button', { name: 'Previous month', exact: true }).click();
  const completed = page.locator('[data-workout-id="completed-run"]');
  await expect(completed).toHaveAttribute('data-movable', 'false');
  await expect(completed).toHaveClass(/is-completed/);
  await expect(completed).toHaveCSS('border-top-color', 'rgb(74, 222, 128)');
  await completed.focus(); await page.keyboard.press('Alt+ArrowRight');
  expect((await account.db.doc(`${root}/plannedWorkouts/completed-run`).get()).data()?.date).toBe(completedDay);
  await completed.click();
  await expect(page.locator('.day-details .workout-details.is-completed')).toBeVisible();
  await page.screenshot({ path: 'test-results/calendar-workout-moving.png', fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(page.locator(`[data-workout-day="${earlier}"] [data-workout-id="move-run"]`)).toBeVisible();
});

test('postpones a planned workout across a month boundary with the keyboard and restores focus', async ({ page, account }) => {
  const lastDay = currentRange('month').end, nextDay = shiftDay(lastDay, 1), root = `users/${account.uid}`;
  await account.db.doc(`${root}/plannedWorkouts/keyboard-run`).set(planned('keyboard-run', lastDay));
  await page.goto('/activities/calendar');
  const handle = page.locator('[data-workout-id="keyboard-run"]');
  await expect(handle).toHaveAttribute('data-movable', 'true');
  await handle.focus(); await page.keyboard.press('Alt+ArrowRight');
  await expect.poll(async () => (await account.db.doc(`${root}/plannedWorkouts/keyboard-run`).get()).data()?.date).toBe(nextDay);
  await expect(page.locator(`[data-workout-day="${nextDay}"] [data-workout-id="keyboard-run"]`)).toBeVisible();
  await expect(handle).toBeFocused();
});
