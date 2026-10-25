import { test, expect, activity } from './fixtures';
import { localDay } from '../../app/utils/training/running';
import type { Locator, Page } from '@playwright/test';

async function choose(page: Page, container: Locator, label: string, option: string) {
  await container.getByLabel(label, { exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
  await page.keyboard.press('Escape');
}

test('builds and saves a triathlon profile, analyzes every sport and publishes separate disciplines', async ({ page, account }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 1000 });
  const sports = ['Run', 'Ride', 'Swim', 'Soccer'];
  for (const [index, sport] of sports.entries()) await account.db.doc('users/' + account.uid + '/activities/' + (index + 1)).set({ ...activity(index + 1), type: sport, sport_type: sport, distance: sport === 'Soccer' ? 0 : 5000 });
  let request: Record<string, unknown> | undefined;
  await page.route('**/api/analyze', async route => {
    request = route.request().postDataJSON();
    const week = request!.planningWeek as { start: string };
    await route.fulfill({ json: { analysis: '<p>Plan triathlonowy</p>', proposedWorkouts: ['Swim', 'Ride', 'Run'].map(sport => ({ sport, date: week.start, kind: sport, description: '', distance: sport === 'Swim' ? 1500 : null, seconds: 1800 })) } });
  });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await expect(dialog.getByLabel('Training goal', { exact: true })).toHaveText('General fitness');
  await expect(dialog.getByLabel('Competition date', { exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled();
  await choose(page, dialog, 'Preparation focus', 'Triathlon');
  await choose(page, dialog, 'Training goal', 'Race preparation');
  await dialog.getByRole('button', { name: 'Olympic', exact: true }).click();
  await expect(dialog.getByLabel('Swimming event distance (m)', { exact: true })).toHaveValue('1500');
  await expect(dialog.getByLabel('Cycling event distance (km)', { exact: true })).toHaveValue('40');
  await expect(dialog.getByLabel('Running event distance (km)', { exact: true })).toHaveValue('10');
  await dialog.getByLabel('Competition date', { exact: true }).click();
  const picker = page.getByRole('dialog').last();
  await picker.getByRole('button', { name: 'Next page', exact: true }).click();
  const eventDay = new Date(); eventDay.setDate(1); eventDay.setMonth(eventDay.getMonth() + 1);
  const eventLabel = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(eventDay);
  await picker.getByRole('button', { name: eventLabel, exact: true }).click();
  await dialog.screenshot({ path: 'test-results/multisport-triathlon-profile.png' });
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect((request!.activities as { sport_type: string }[]).map(row => row.sport_type).sort()).toEqual([...sports].sort());
  expect(request!.trainingProfile).toMatchObject({ focus: 'triathlon', event: { distances: { Swim: 1500, Ride: 40000, Run: 10000 } } });
  expect((await account.db.doc('users/' + account.uid + '/settings/training').get()).data()?.trainingProfile.focus).toBe('triathlon');
  expect((await account.db.collection('users/' + account.uid + '/analyses').get()).docs[0]!.data().trainingProfile).toMatchObject({ focus: 'triathlon', event: { distances: { Swim: 1500, Ride: 40000, Run: 10000 } } });
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  await review.getByRole('button', { name: 'Approve and add to calendar', exact: true }).click();
  await expect(review.getByText('This proposal has been added to the calendar.', { exact: false })).toBeVisible();
  const saved = await account.db.collection('users/' + account.uid + '/plannedWorkouts').get();
  expect(saved.docs.map(row => row.data().sport).sort()).toEqual(['Ride', 'Run', 'Swim']);
  await page.reload();
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  await expect(dialog.getByLabel('Preparation focus', { exact: true })).toHaveText('Triathlon');
  await expect(dialog.getByLabel('Swimming event distance (m)', { exact: true })).toHaveValue('1500');
});

test('creates and links a football session on mobile without a distance target', async ({ page, account }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const day = localDay(new Date());
  const row = { ...activity(), type: 'Soccer', sport_type: 'Soccer', name: 'Football match', distance: 0, moving_time: 0, elapsed_time: 5400, start_date: day + 'T10:00:00Z' };
  await account.db.doc('users/' + account.uid + '/activities/1').set(row);
  await page.goto('/activities/calendar');
  await page.getByRole('button', { name: 'Add planned workout on ' + day, exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Add planned workout', exact: true });
  await expect(editor.getByRole('button', { name: 'Save workout', exact: true })).toBeDisabled();
  await choose(page, editor, 'Sport', 'Football');
  await editor.getByLabel('Workout type', { exact: true }).fill('Match');
  await editor.getByLabel('Completed Strava activity', { exact: true }).click();
  await page.getByRole('option', { name: /Football match/ }).click();
  await expect(editor.getByRole('button', { name: 'Unlink activity', exact: true })).toBeVisible();
  await editor.screenshot({ path: 'test-results/multisport-football-mobile.png' });
  await editor.getByRole('button', { name: 'Save workout', exact: true }).click();
  await expect(editor).toHaveCount(0);
  const workouts = await account.db.collection('users/' + account.uid + '/plannedWorkouts').get();
  expect(workouts.docs[0]!.data()).toMatchObject({ sport: 'Soccer', distance: null, activityId: 1 });
  await expect(page.getByText('1/1 planned workouts completed', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('offers cycling event distance without requiring a running race', async ({ page, account }) => {
  await account.db.doc('users/' + account.uid + '/activities/1').set({ ...activity(), type: 'Ride', sport_type: 'Ride' });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await choose(page, dialog, 'Preparation focus', 'Leading sport');
  await choose(page, dialog, 'Leading sport', 'Cycling');
  await choose(page, dialog, 'Training goal', 'Race preparation');
  await dialog.getByLabel('Cycling event distance (km)', { exact: true }).fill('120');
  await expect(dialog.getByLabel('Running event distance (km)', { exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel('Long run day', { exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Marathon', exact: true })).toHaveCount(0);
});


test('keeps competition date errors with the goal and allows analysis without a race', async ({ page, account }) => {
  await account.db.doc('users/' + account.uid + '/activities/1').set(activity());
  await account.db.doc('users/' + account.uid + '/settings/training').set({
    trainingGoal: 'race',
    trainingProfile: { focus: 'sport', primarySport: 'Run', sports: [], event: { name: '', distances: { Run: 10000 } } },
    date: { year: 2020, month: 1, day: 1 },
  });
  let request: Record<string, unknown> | undefined;
  await page.route('**/api/analyze', async route => {
    request = route.request().postDataJSON();
    await route.fulfill({ json: { analysis: '<p>Training analysis</p>', proposedWorkouts: [] } });
  });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  const activities = dialog.getByRole('group', { name: 'Activities', exact: true });
  const goal = dialog.getByRole('group', { name: 'Goal', exact: true });
  await expect(activities.getByRole('alert')).toHaveCount(0);
  await expect(activities).not.toContainText('competition date');
  await expect(goal.getByRole('alert')).toContainText('This competition date has passed.');
  await expect(dialog.getByLabel('Competition date', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled();
  await choose(page, dialog, 'Training goal', 'General fitness');
  await expect(dialog.getByLabel('Competition date', { exact: true })).toHaveCount(0);
  await expect(goal.getByRole('alert')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
  await choose(page, dialog, 'Training goal', 'Race preparation');
  await expect(goal.locator('#date-error')).toContainText('Choose a competition date for race preparation');
  await choose(page, dialog, 'Training goal', 'General fitness');
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(request?.trainingGoal).toBe('general_fitness');
});
