import { test, expect } from './fixtures';

const proposals = [
  { date: '2026-11-10', kind: 'First run', description: '', distance: 5000, seconds: null },
  { date: '2026-11-12', kind: 'Second run', description: '', distance: 6000, seconds: null },
  { date: '2026-11-15', kind: 'Third run', description: '', distance: 10000, seconds: null },
];

test('persists rejection of all proposals across reloads while preserving the analysis and existing calendar', async ({ page, account }) => {
  const source = account.db.doc(`users/${account.uid}/analyses/reject-all`);
  await source.set({ id: 'reject-all', date: new Date().toISOString(), analysis: '<p>Original training analysis</p>', proposedWorkouts: proposals });
  const manual = { id: 'manual', date: '2026-11-11', kind: 'Keep this workout', description: '', distance: 3000, seconds: null, activityId: null, planId: null, skipped: false, notes: 'Keep notes', effort: 5 };
  await account.db.doc(`users/${account.uid}/plannedWorkouts/manual`).set(manual);
  await page.goto('/analysis');
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  await expect(review.locator('summary')).toHaveCount(3);
  await review.getByRole('button', { name: 'Reject all proposed workouts', exact: true }).click();
  await expect(review.locator('summary')).toHaveCount(0);
  await expect.poll(async () => (await source.get()).data()?.rejectedProposalIds).toEqual([0, 1, 2]);
  await page.reload();
  await expect(review).toHaveCount(0);
  expect((await source.get()).data()?.proposedWorkouts).toEqual(proposals);
  expect((await source.get()).data()?.analysis).toBe('<p>Original training analysis</p>');
  expect((await account.db.doc(`users/${account.uid}/plannedWorkouts/manual`).get()).data()).toEqual(manual);
  expect((await account.db.collection(`users/${account.uid}/plannedWorkouts`).get()).size).toBe(1);
});

test('keeps original proposal IDs and approved workouts when rejecting individual and remaining proposals', async ({ page, account }) => {
  const source = account.db.doc(`users/${account.uid}/analyses/reject-remainder`);
  await source.set({ id: 'reject-remainder', date: new Date().toISOString(), analysis: '<p>Plan</p>', proposedWorkouts: proposals });
  await page.goto('/analysis');
  const review = page.getByRole('region', { name: 'Review proposed training plan', exact: true });
  await review.getByRole('button', { name: 'Approve proposed workout: 2026-11-10 · First run', exact: true }).click();
  await expect(review.locator('summary')).toHaveCount(2);
  await review.getByRole('button', { name: 'Remove proposed workout: 2026-11-12 · Second run', exact: true }).click();
  await expect(review.locator('summary')).toHaveCount(1);
  await page.reload();
  await expect(review.locator('summary')).toHaveCount(1);
  await expect(review.locator('summary')).toHaveText('2026-11-15 · Third run');
  await review.getByRole('button', { name: 'Reject all proposed workouts', exact: true }).click();
  await expect.poll(async () => (await source.get()).data()?.rejectedProposalIds).toEqual([1, 2]);
  await page.reload();
  await expect(review).toHaveCount(0);
  expect((await account.db.doc(`users/${account.uid}/trainingPlans/reject-remainder`).get()).data()?.approvedProposalIds).toEqual([0]);
  const workouts = await account.db.collection(`users/${account.uid}/plannedWorkouts`).get();
  expect(workouts.size).toBe(1);
  expect(workouts.docs[0]?.data()).toMatchObject({ kind: 'First run', planId: 'reject-remainder' });
});
