import { test, expect, activity } from './fixtures';

test('shows a date error before next week and sends the chosen November 11 competition date', async ({ page, account }) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2026-11-08T11:57:00+01:00'));
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await account.db.doc(`users/${account.uid}/settings/training`).set({
    trainingGoal: 'race', date: { year: 2026, month: 11, day: 8 },
    trainingProfile: { focus: 'sport', primarySport: 'Run', sports: [], event: { name: '10 km race', distances: { Run: 10000 } } },
  });
  let request: Record<string, unknown> | undefined;
  await page.route('**/api/analyze', async route => {
    request = route.request().postDataJSON();
    await route.fulfill({ json: { analysis: '<p>Przygotowanie kończy się 11 listopada.</p>', proposedWorkouts: [
      { date: '2026-11-10', sport: 'Run', kind: 'Bieg przedstartowy', description: '', distance: 3000, seconds: null },
      { date: '2026-11-11', sport: 'Run', kind: 'Zawody 10 km', description: '', distance: 10000, seconds: null },
    ] } });
  });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await expect(dialog.getByRole('group', { name: 'Goal', exact: true }).getByRole('alert')).toContainText('before the next planning week');
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled();
  await dialog.getByLabel('Competition date', { exact: true }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Wednesday, 11 November 2026', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(request?.date).toMatchObject({ year: 2026, month: 11, day: 11 });
  expect(request?.planningWeek).toEqual({ start: '2026-11-09', end: '2026-11-15' });
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  await expect(review.locator('summary')).toHaveCount(2);
  await expect(review.locator('summary').last()).toContainText('2026-11-11');
});

test('blocks adding post-race workouts from an older analysis and still allows rejecting them', async ({ page, account }) => {
  const source = account.db.doc(`users/${account.uid}/analyses/old-race-plan`);
  await source.set({
    id: 'old-race-plan', date: new Date().toISOString(), analysis: '<p>Older analysis</p>', trainingGoal: 'race', targetDate: { year: 2026, month: 11, day: 11 },
    proposedWorkouts: [{ date: '2026-11-15', sport: 'Run', kind: 'Incorrect pre-race run', description: '', distance: 4000, seconds: null }],
  });
  await page.goto('/analysis');
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  await review.getByRole('button', { name: 'Approve and add to calendar', exact: true }).click();
  await expect(review.getByRole('alert')).toContainText('Race preparation ends on 2026-11-11');
  expect((await account.db.collection(`users/${account.uid}/plannedWorkouts`).get()).empty).toBe(true);
  await review.getByRole('button', { name: 'Reject all proposed workouts', exact: true }).click();
  await expect(review).toHaveCount(0);
  expect((await source.get()).data()?.rejectedProposalIds).toEqual([0]);
});
