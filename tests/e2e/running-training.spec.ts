import { test, expect, activity } from './fixtures';
import { localDay } from '../../app/utils/training/metrics';
import type { Locator, Page } from '@playwright/test';

async function selectTrainingDate(page: Page, container: Locator, day: string) {
  const trigger = container.getByLabel('Training date', { exact: true });
  const [, month, year] = ((await trigger.textContent()) ?? '').trim().split('/').map(Number);
  const [nextYear, nextMonth] = day.split('-').map(Number);
  const months = (nextYear! - year!) * 12 + nextMonth! - month!;
  await trigger.click();
  const calendar = page.getByRole('dialog').last();
  for (let i = 0; i < Math.abs(months); i++) await calendar.getByRole('button', { name: months > 0 ? 'Next page' : 'Previous page', exact: true }).click();
  const label = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'));
  await calendar.getByRole('button', { name: label, exact: true }).click();
  await expect(trigger).toBeFocused();
}

test('compares running periods and persists a recurring goal without duplicates', async ({ page, account }) => {
  test.setTimeout(120_000); // The first Charts visit also compiles the dev chart modules.
  await page.emulateMedia({ colorScheme: 'dark' });
  await account.db.doc(`users/${account.uid}/activities/1`).set({ ...activity(), start_date: localDay(new Date()) + 'T10:00:00Z' });
  await page.goto('/activities/charts');
  const comparison = page.getByRole('region', { name: 'Period comparison', exact: true });
  await expect(comparison).toBeVisible({ timeout: 60_000 });
  await comparison.getByRole('button', { name: 'Last full month', exact: true }).click();
  await expect(comparison.getByRole('table')).toBeVisible();
  for (const period of ['Period A', 'Period B']) {
    const range = comparison.getByRole('group', { name: period, exact: true });
    for (const edge of ['From', 'To']) {
      await expect(range.getByLabel(edge, { exact: true }).locator('svg')).toBeVisible();
    }
  }
  const periodA = comparison.getByRole('group', { name: 'Period A', exact: true });
  const from = periodA.getByLabel('From', { exact: true });
  const previousFrom = await from.textContent();
  await from.focus();
  await page.keyboard.press('Enter');
  const calendar = page.getByRole('dialog').last();
  await expect(calendar.getByRole('grid')).toBeVisible();
  // The range ends in the displayed month, so the next month is unavailable.
  await expect(calendar.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(from).toBeFocused();
  await expect(from).not.toHaveText(previousFrom!);
  await expect(comparison.getByRole('table')).toBeVisible();
  await comparison.screenshot({ path: 'test-results/comparison-date-pickers-dark.png' });
  const goals = page.getByRole('region', { name: 'Training goals', exact: true });
  await goals.getByLabel('Goal period', { exact: true }).click();
  await page.getByRole('option', { name: 'Month', exact: true }).click();
  await expect(goals.getByLabel('Goal period', { exact: true })).toHaveText('Month');
  await goals.getByLabel('Goal period', { exact: true }).click();
  await page.getByRole('option', { name: 'Week', exact: true }).click();
  await goals.getByLabel('Goal metric', { exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('option', { name: 'Sessions', exact: true }).click();
  await goals.getByLabel('Target (sessions)').fill('3');
  await expect(goals.getByRole('button', { name: 'Save goal', exact: true })).toBeEnabled();
  await goals.getByRole('button', { name: 'Save goal', exact: true }).click();
  const reference = account.db.doc(`users/${account.uid}/runningGoals/all-week-count`);
  await expect.poll(async () => (await reference.get()).data()?.target).toBe(3);
  await goals.getByLabel('Target (sessions)').fill('4');
  await goals.getByRole('button', { name: 'Save goal', exact: true }).click();
  await expect.poll(async () => (await reference.get()).data()?.target).toBe(4);
  expect((await account.db.collection(`users/${account.uid}/runningGoals`).get()).size).toBe(1);
  await page.reload();
  await expect(goals.getByText('1 sessions / 4 sessions', { exact: false })).toBeVisible();
  await page.screenshot({ path: 'test-results/running-charts.png', fullPage: true });
});

test('creates a manual run on mobile, reviews a Strava suggestion and confirms the link', async ({ page, account }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const row = { ...activity(), start_date: localDay(new Date()) + 'T10:00:00Z' };
  await account.db.doc(`users/${account.uid}/activities/1`).set(row);
  await page.goto('/activities/calendar');
  const add = page.getByRole('button', { name: `Add planned workout on ${localDay(new Date())}`, exact: true });
  await expect(add).toBeEnabled();
  await add.focus(); await page.keyboard.press('Enter');
  const editor = page.getByRole('dialog', { name: 'Add planned workout', exact: true });
  const trainingDate = editor.getByLabel('Training date', { exact: true });
  await expect(trainingDate.locator('svg')).toBeVisible();
  await trainingDate.focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').last().getByRole('grid')).toBeVisible();
  await page.screenshot({ path: 'test-results/training-date-picker-dark.png', fullPage: true });
  await page.keyboard.press('Escape');
  await expect(trainingDate).toBeFocused();
  await editor.getByLabel('Sport', { exact: true }).click();
  await page.getByRole('option', { name: 'Running', exact: true }).click();
  await editor.getByLabel('Workout type', { exact: true }).fill('Easy test');
  await editor.getByLabel('Planned distance (km, optional)', { exact: true }).fill('6');
  await editor.getByLabel('Training notes (optional)', { exact: true }).fill('Hilly route');
  await editor.getByLabel('Perceived effort (1–10, optional)', { exact: true }).fill('7');
  await editor.getByRole('button', { name: 'Save workout', exact: true }).click();
  await expect(editor).toHaveCount(0);
  const collection = account.db.collection(`users/${account.uid}/plannedWorkouts`);
  await expect.poll(async () => (await collection.get()).size).toBe(1);
  const saved = (await collection.get()).docs[0]!;
  expect(saved.data()).toMatchObject({ distance: 6000, notes: 'Hilly route', effort: 7, activityId: null });
  await page.locator(`[data-workout-id="${saved.id}"]`).click();
  await page.getByRole('button', { name: 'Edit Easy test', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit planned workout', exact: true });
  const completedRun = edit.getByLabel('Completed Strava activity', { exact: true });
  await completedRun.click();
  await page.screenshot({ path: 'test-results/training-select-dark.png', fullPage: true });
  await page.getByRole('option', { name: row.name, exact: false }).click();
  await expect(edit.getByRole('button', { name: 'Unlink activity', exact: true })).toBeVisible();
  await completedRun.click();
  await page.getByRole('option', { name: 'No linked activity', exact: true }).click();
  await expect(edit.getByRole('button', { name: 'Unlink activity', exact: true })).toHaveCount(0);
  await edit.getByRole('button', { name: `Use ${row.name}`, exact: true }).click();
  // Selecting a suggestion does not save or link anything until confirmation.
  expect((await saved.ref.get()).data()?.activityId).toBeNull();
  await edit.getByRole('button', { name: 'Save workout', exact: true }).click();
  await expect.poll(async () => (await saved.ref.get()).data()?.activityId).toBe(1);
  expect((await account.db.doc(`users/${account.uid}/activityLinks/1`).get()).data()?.workoutId).toBe(saved.id);
  await expect(page.getByText('1/1 planned workouts completed', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/running-calendar-mobile.png', fullPage: true });
});

test('reviews and edits an AI proposal before publishing it exactly once', async ({ page, account }) => {
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  const source = account.db.doc(`users/${account.uid}/analyses/proposal`);
  await source.set({ id: 'proposal', date: new Date().toISOString(), analysis: '<p>Propozycja planu</p>', proposedWorkouts: [{ date: '2026-11-02', kind: 'Bieg spokojny', description: 'Spokojnie', distance: 5000, seconds: null }] });
  await page.goto('/analysis');
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  await expect(review).toBeVisible();
  expect((await account.db.collection(`users/${account.uid}/plannedWorkouts`).get()).size).toBe(0);
  await review.locator('summary').click();
  await selectTrainingDate(page, review, '2026-11-03');
  await review.getByLabel('Planned distance (km, optional)', { exact: true }).fill('7');
  await page.screenshot({ path: 'test-results/running-plan-review.png', fullPage: true });
  await review.getByRole('button', { name: 'Approve and add to calendar', exact: true }).click();
  await expect(review.getByText('This proposal has been added to the calendar.', { exact: false })).toBeVisible();
  const workouts = await account.db.collection(`users/${account.uid}/plannedWorkouts`).get();
  expect(workouts.size).toBe(1);
  expect(workouts.docs[0]!.data()).toMatchObject({ date: '2026-11-03', distance: 7000, planId: 'proposal' });
  await page.reload();
  await expect(review.getByRole('button', { name: 'Approve and add to calendar', exact: true })).toHaveCount(0);
});

test('approves individual proposals, restores the remainder after reload and edits it through the header icon', async ({ page, account }) => {
  const source = account.db.doc(`users/${account.uid}/analyses/partial-proposal`);
  await source.set({ id: 'partial-proposal', date: new Date().toISOString(), analysis: '<p>Propozycja planu</p>', proposedWorkouts: [
    { date: '2026-11-09', kind: 'Easy run', description: 'First workout', distance: 5000, seconds: null },
    { date: '2026-11-10', kind: 'Recovery with a longer workout name to check the header controls', description: 'Second workout', distance: 3000, seconds: null },
  ] });
  await page.goto('/analysis');
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  const firstApproval = review.getByRole('button', { name: 'Approve proposed workout: 2026-11-09 · Easy run', exact: true });
  await expect(firstApproval).toBeEnabled();
  await page.setViewportSize({ width: 375, height: 900 });
  await review.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/plan-review-actions-mobile.png', fullPage: true });
  await expect(review.locator('details[open]')).toHaveCount(0);
  await firstApproval.click();
  await expect(review.locator('summary')).toHaveCount(1);
  expect((await account.db.collection(`users/${account.uid}/plannedWorkouts`).get()).size).toBe(1);
  await page.reload();
  await expect(review.locator('summary')).toHaveCount(1);
  await expect(review.locator('summary')).toContainText('Recovery');
  const edit = review.getByRole('button', { name: /^Edit proposed workout:/ });
  await edit.click();
  await expect(edit).toHaveAttribute('aria-expanded', 'true');
  await expect(review.locator('details')).toHaveAttribute('open', '');
  await review.getByLabel('Planned distance (km, optional)', { exact: true }).fill('4');
  await review.locator('summary').click();
  await expect(edit).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 1438, height: 1252 });
  await page.screenshot({ path: 'test-results/plan-review-actions-desktop.png', fullPage: true });
  await review.getByRole('button', { name: 'Approve and add to calendar', exact: true }).click();
  await expect(review.getByText('This proposal has been added to the calendar.', { exact: false })).toBeVisible();
  const workouts = await account.db.collection(`users/${account.uid}/plannedWorkouts`).get();
  expect(workouts.size).toBe(2);
  expect(workouts.docs.map(row => row.data().distance).sort()).toEqual([4000, 5000]);
  expect((await account.db.doc(`users/${account.uid}/trainingPlans/partial-proposal`).get()).data()).toMatchObject({ approvedProposalIds: [0, 1], completed: true });
  await page.reload();
  await expect(review.getByRole('button', { name: 'Approve and add to calendar', exact: true })).toHaveCount(0);
});

test('opens an empty calendar and saves a plan before any Strava activity exists', async ({ page, account }) => {
  await page.goto('/activities/calendar');
  await page.getByRole('button', { name: `Add planned workout on ${localDay(new Date())}`, exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Add planned workout', exact: true });
  await selectTrainingDate(page, editor, '2027-01-04');
  await editor.getByLabel('Sport', { exact: true }).click();
  await page.getByRole('option', { name: 'Running', exact: true }).click();
  await editor.getByLabel('Workout type', { exact: true }).fill('Easy run');
  await editor.getByRole('button', { name: 'Save workout', exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect.poll(async () => (await account.db.collection(`users/${account.uid}/plannedWorkouts`).get()).size).toBe(1);
});
