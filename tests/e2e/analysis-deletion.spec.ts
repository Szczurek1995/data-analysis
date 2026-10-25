import { test, expect, activity } from './fixtures';
import { localDay } from '../../app/utils/training/metrics';
import type { Firestore } from 'firebase-admin/firestore';

async function seed(db: Firestore, uid: string) {
  const root = `users/${uid}`;
  const batch = db.batch();
  batch.set(db.doc(`${root}/activities/1`), activity());
  batch.set(db.doc(`${root}/analyses/analysis-delete`), { id: 'analysis-delete', date: new Date().toISOString(), analysis: '<h3>Plan to remove</h3>' });
  batch.set(db.doc(`${root}/analyses/analysis-keep`), { id: 'analysis-keep', date: '2026-01-01T00:00:00Z', analysis: '<h3>Keep this analysis</h3>' });
  batch.set(db.doc(`${root}/trainingPlans/analysis-delete`), { id: 'analysis-delete', title: 'Approved plan', createdAt: new Date().toISOString() });
  for (const [id, planId, activityId] of [['planned', 'analysis-delete', null], ['completed', 'analysis-delete', 1], ['manual', null, null], ['other-plan', 'analysis-keep', null]] as const) {
    batch.set(db.doc(`${root}/plannedWorkouts/${id}`), { id, planId, activityId, date: localDay(new Date()), kind: id, description: '', distance: 5000, seconds: null, skipped: false, notes: 'Training note', effort: 5 });
  }
  batch.set(db.doc(`${root}/activityLinks/1`), { activityId: 1, workoutId: 'completed' });
  await batch.commit();
  return root;
}

test('previews related workouts, cancels safely and keeps the calendar when deleting only an analysis', async ({ page, account }) => {
  test.setTimeout(120_000);
  const root = await seed(account.db, account.uid);
  await page.goto('/analysis');
  const remove = page.getByRole('button', { name: 'Delete', exact: true });
  await remove.click();
  const dialog = page.getByRole('dialog', { name: 'Delete analysis?', exact: true });
  await expect(dialog.getByText('2 linked calendar workouts · 1 linked to Strava.', { exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Also delete linked calendar workouts (2)', { exact: true })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await account.db.doc(`${root}/analyses/analysis-delete`).get()).exists).toBe(true);
  await remove.click();
  await dialog.getByRole('button', { name: 'Delete analysis', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect((await account.db.doc(`${root}/analyses/analysis-delete`).get()).exists).toBe(false);
  expect((await account.db.doc(`${root}/plannedWorkouts/completed`).get()).exists).toBe(true);
  expect((await account.db.doc(`${root}/activityLinks/1`).get()).exists).toBe(true);
  expect((await account.db.collection(`${root}/plannedWorkouts`).get()).size).toBe(4);
});

test('confirms deletion of linked calendar entries and links while retaining Strava and unrelated data', async ({ page, account }) => {
  const root = await seed(account.db, account.uid);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete analysis?', exact: true });
  await dialog.getByLabel('Also delete linked calendar workouts (2)', { exact: true }).check();
  await expect(dialog.getByText('Completed workouts are included.', { exact: false })).toBeVisible();
  await expect(dialog.getByText('Activities downloaded from Strava will be kept.', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/analysis-delete-confirmation.png', fullPage: true });
  await dialog.getByRole('button', { name: 'Delete analysis and workouts', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  for (const suffix of ['analyses/analysis-delete', 'plannedWorkouts/planned', 'plannedWorkouts/completed', 'activityLinks/1']) expect((await account.db.doc(`${root}/${suffix}`).get()).exists).toBe(false);
  for (const suffix of ['activities/1', 'plannedWorkouts/manual', 'plannedWorkouts/other-plan', 'analyses/analysis-keep']) expect((await account.db.doc(`${root}/${suffix}`).get()).exists).toBe(true);
});

test('uses the same preview for bulk deletion and counts only workouts from selected analyses', async ({ page, account }) => {
  const root = await seed(account.db, account.uid);
  await page.goto('/analysis');
  await page.getByLabel('Select loaded (0/2)', { exact: true }).click();
  await page.getByRole('button', { name: 'Delete (2)', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete analyses?', exact: true });
  await expect(dialog.getByText('3 linked calendar workouts · 1 linked to Strava.', { exact: true })).toBeVisible();
  await dialog.getByLabel('Also delete linked calendar workouts (3)', { exact: true }).check();
  await dialog.getByRole('button', { name: 'Delete analyses and workouts', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect((await account.db.collection(`${root}/analyses`).get()).size).toBe(0);
  const remaining = await account.db.collection(`${root}/plannedWorkouts`).get();
  expect(remaining.docs.map(doc => doc.id)).toEqual(['manual']);
  expect((await account.db.doc(`${root}/activities/1`).get()).exists).toBe(true);
});
