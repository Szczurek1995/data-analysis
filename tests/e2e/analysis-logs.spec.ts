import { test, expect, activity } from './fixtures';
import type { Page } from '@playwright/test';
import type { Firestore } from 'firebase-admin/firestore';
import type { AnalysisAttempt } from '../../shared/types/analysis-attempt';

async function openLogs(page: Page) {
  await expect(page.getByText('Connected to Firestore.', { exact: true }).first()).toBeAttached();
  const menu = page.getByRole('button', { name: 'Open menu', exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole('dialog', { name: 'Navigation menu', exact: true }).getByRole('link', { name: 'Analysis logs', exact: true }).click();
  } else await page.getByRole('link', { name: 'Analysis logs', exact: true }).click();
  await expect(page).toHaveURL(/\/analysis\/logs$/);
  await expect(page.getByRole('tab', { name: 'Analysis logs', exact: true })).toHaveCount(0);
}

function attempt(id: string, changes: Partial<AnalysisAttempt> = {}): AnalysisAttempt {
  return {
    version: 1, id, rootAttemptId: id, sourceAttemptId: null, createdAt: new Date().toISOString(), finishedAt: new Date().toISOString(), durationMs: 1000,
    status: 'failed', requestedAi: { provider: 'gemini', model: 'gemini-2.5-flash' }, actualAi: null,
    options: { trainingProfile: { focus: 'sport', primarySport: 'Run', sports: [], event: null }, days: 3, daysAISuggestion: false, distance: '', customDistance: '', date: null, description: 'Original request', selectedDays: [], longRunDay: null, trainingGoal: 'endurance', activitySelection: { mode: 'latest', limit: 2 } },
    candidateActivityIds: [1, 2], selectedActivityIds: [1, 2], retryAvailable: true,
    stages: [{ name: 'generation', startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), durationMs: 1000 }],
    error: { code: 'ai_timeout', message: 'The model timed out.', stage: 'generation' }, resultId: id, saveConfirmedAt: null, ...changes,
  };
}

/** Mock API boundaries, with durable per-test records in the demo emulator. */
async function mockLogsApi(page: Page, account: { uid: string; db: Firestore }) {
  const root = `users/${account.uid}`;
  await page.route('**/api/analysis-attempts**', async route => {
    const url = new URL(route.request().url());
    const suffix = url.pathname.replace('/api/analysis-attempts', '').split('/').filter(Boolean);
    if (suffix.length) {
      const snapshot = await account.db.doc(`${root}/analysisAttempts/${suffix[0]}`).get();
      if (!snapshot.exists) { await route.fulfill({ status: 404, json: { statusMessage: 'Not found' } }); return; }
      const entry = snapshot.data() as AnalysisAttempt;
      const result = await account.db.doc(`${root}/analyses/${entry.resultId}`).get();
      const resultExists = result.exists && result.data()?.attemptId === entry.id;
      if (suffix[1] === 'confirm-save') {
        if (resultExists) await snapshot.ref.update({ saveConfirmedAt: new Date().toISOString() });
        await route.fulfill({ json: { confirmed: resultExists } }); return;
      }
      const source = entry.sourceAttemptId ? await account.db.doc(`${root}/analysisAttempts/${entry.sourceAttemptId}`).get() : null;
      await route.fulfill({ json: { attempt: entry, source: source?.data() ?? null, resultExists, result: resultExists ? result.data() : null } }); return;
    }
    const all = await account.db.collection(`${root}/analysisAttempts`).get();
    let rows = all.docs.map(doc => doc.data() as AnalysisAttempt).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    for (const key of ['status', 'rootAttemptId'] as const) if (url.searchParams.get(key)) rows = rows.filter(row => row[key] === url.searchParams.get(key));
    if (url.searchParams.get('provider')) rows = rows.filter(row => row.requestedAi.provider === url.searchParams.get('provider'));
    if (url.searchParams.get('model')) rows = rows.filter(row => row.requestedAi.model === url.searchParams.get('model'));
    if (url.searchParams.get('from')) rows = rows.filter(row => row.createdAt >= url.searchParams.get('from')!);
    if (url.searchParams.get('to')) rows = rows.filter(row => row.createdAt <= url.searchParams.get('to')!);
    const cursor = url.searchParams.get('cursor'); if (cursor) rows = rows.slice(rows.findIndex(row => row.id === cursor) + 1);
    await route.fulfill({ json: { entries: rows.slice(0, 20), nextCursor: rows.length > 20 ? rows[19]!.id : null } });
  });
}

test('retries a timed-out analysis with its exact activity selection and the current model from Settings', async ({ page, account }) => {
  test.setTimeout(120_000);
  await mockLogsApi(page, account);
  const root = `users/${account.uid}`;
  for (const id of [1, 2]) await account.db.doc(`${root}/activities/${id}`).set(activity(id));
  await account.db.doc(`${root}/settings/training`).set({ ...attempt('template').options });
  const requests: Record<string, unknown>[] = [];
  await page.route('**/api/analyze', async route => {
    const body = route.request().postDataJSON(); requests.push(body);
    const metadata = body.attempt;
    const source = metadata.sourceAttemptId ? (await account.db.doc(`${root}/analysisAttempts/${metadata.sourceAttemptId}`).get()).data() : null;
    const { candidateActivityIds, selectedActivityIds, ...savedOptions } = metadata.retry;
    const entry = attempt(metadata.id, { rootAttemptId: source?.rootAttemptId ?? metadata.id, sourceAttemptId: metadata.sourceAttemptId ?? null, requestedAi: body.ai, candidateActivityIds, selectedActivityIds, options: { ...attempt('template').options, ...savedOptions, description: body.description } });
    if (requests.length === 1) {
      await account.db.doc(`${root}/analysisAttempts/${entry.id}`).set(entry);
      await route.fulfill({ status: 504, json: { statusCode: 504, statusMessage: 'AI service timed out. Please try again.', data: { code: 'ai_timeout' } } }); return;
    }
    entry.status = 'generated'; entry.error = null; entry.actualAi = { provider: 'openai', model: 'gpt-6.1-sol-version' };
    await account.db.doc(`${root}/analysisAttempts/${entry.id}`).set(entry);
    await route.fulfill({ json: { attemptId: entry.id, analysis: '<p>Nowa analiza z logu</p>', proposedWorkouts: [], ai: entry.actualAi } });
  });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await expect(dialog.getByLabel('Instructions for your plan', { exact: true })).toHaveValue('Original request');
  await dialog.getByRole('button', { name: 'Edit activity list (2)', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Edit activity list', exact: true });
  await editor.getByRole('row').filter({ hasText: 'Browser test run 2' }).getByRole('checkbox').click();
  await editor.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.getByText('AI service timed out. Please try again.', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(requests).toHaveLength(1);
  const first = (await account.db.collection(`${root}/analysisAttempts`).get()).docs[0]!.data() as AnalysisAttempt;
  await account.db.doc(`${root}/activities/3`).set({ ...activity(3), start_date: new Date().toISOString() });
  await page.goto('/settings/ai');
  const settings = page.getByRole('region', { name: 'AI', exact: true });
  await expect(settings.getByLabel('Model', { exact: true })).toHaveText('gemini-2.5-flash');
  await settings.getByLabel('AI provider', { exact: true }).click(); await page.getByRole('option', { name: 'OpenAI', exact: true }).click();
  await settings.getByLabel('Model', { exact: true }).click(); await page.getByRole('option', { name: 'gpt-6.1-sol', exact: true }).click();
  await expect.poll(async () => (await account.db.doc(`${root}/settings/training`).get()).data()?.ai.models.openai).toBe('gpt-6.1-sol');
  await openLogs(page);
  const logs = page.getByRole('region', { name: 'Analysis logs', exact: true });
  await logs.getByRole('button', { name: 'Retry analysis', exact: true }).click();
  await expect(dialog.getByLabel('Instructions for your plan', { exact: true })).toHaveValue('Original request');
  await expect(dialog.getByText('1 activities selected (maximum 100).', { exact: true })).toBeVisible();
  await expect(dialog.getByText('OpenAI · gpt-6.1-sol', { exact: false })).toBeVisible();
  expect(requests).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.getByText('Nowa analiza z logu', { exact: true })).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]!.ai).toEqual({ provider: 'openai', model: 'gpt-6.1-sol' });
  expect(requests[1]!.attempt).toMatchObject({ sourceAttemptId: first.id, retry: { selectedActivityIds: [1] } });
  expect((await account.db.doc(`${root}/analysisAttempts/${first.id}`).get()).data()).toEqual(first);
  const second = (await account.db.collection(`${root}/analysisAttempts`).get()).docs.map(doc => doc.data() as AnalysisAttempt).find(row => row.id !== first.id)!;
  expect(second.saveConfirmedAt).toBeTruthy();
  await page.goto(`/analysis/logs/${second.id}`);
  const details = page.getByRole('region', { name: 'Attempt details', exact: true });
  await expect(details.getByText('Requested model · Changed', { exact: true })).toBeVisible();
  await expect(details.getByText('Result is saved.', { exact: true })).toBeVisible();
  await details.getByRole('button', { name: 'Open saved analysis', exact: true }).click();
  await expect(page.getByText('Nowa analiza z logu', { exact: true })).toBeVisible();
});

test('filters the complete history, preserves URL state and opens a log directly on mobile', async ({ page, account }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: 390, height: 844 }); await mockLogsApi(page, account);
  const root = `users/${account.uid}/analysisAttempts`;
  const now = Date.now();
  const batch = account.db.batch();
  for (let i = 0; i < 25; i++) batch.set(account.db.doc(`${root}/row-${i}`), attempt('row-' + i, { createdAt: new Date(now - i * 60_000).toISOString(), requestedAi: i === 24 ? { provider: 'openai', model: 'historic-model' } : { provider: 'gemini', model: 'gemini-2.5-flash' } }));
  await batch.commit();
  await page.goto('/analysis');
  await openLogs(page);
  const logs = page.getByRole('region', { name: 'Analysis logs', exact: true });
  await expect(logs.locator('article')).toHaveCount(20);
  await logs.getByRole('button', { name: 'Load older attempts', exact: true }).click();
  await expect(logs.locator('article')).toHaveCount(25);
  await logs.getByLabel('Provider', { exact: true }).click(); await page.getByRole('option', { name: 'OpenAI', exact: true }).click();
  await logs.getByLabel('Model ID (exact)', { exact: true }).fill('historic-model');
  await logs.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(logs.locator('article')).toHaveCount(1); await expect(page).toHaveURL(/provider=openai/);
  await page.reload(); await expect(logs.locator('article')).toHaveCount(1);
  await expect(logs.getByLabel('Attempt ID', { exact: true })).toHaveCount(0);
  await expect(logs.getByRole('button', { name: 'Open attempt', exact: true })).toHaveCount(0);
  await logs.getByRole('link', { name: 'View log row-24', exact: true }).click();
  await expect(page).toHaveURL(/\/analysis\/logs\/row-24\?/);
  const details = page.getByRole('region', { name: 'Attempt details', exact: true });
  await expect(details).toContainText('row-24');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(page.getByText('Related attempts', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /delete/i })).toHaveCount(0);
  await page.reload(); await expect(details).toContainText('row-24');
  await expect(page.getByRole('link', { name: 'Back to logs', exact: true })).toBeInViewport();
  await page.screenshot({ path: 'test-results/analysis-logs-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Back to logs', exact: true }).click();
  await expect(logs.locator('article')).toHaveCount(1);
  await expect(logs.getByLabel('Provider', { exact: true })).toHaveText('OpenAI');
  await logs.getByRole('link', { name: 'View log row-24', exact: true }).click();
  await expect(page).toHaveURL(/\/analysis\/logs\/row-24\?/);
  await expect(details).toContainText('row-24');
  await page.goBack(); await expect(page.getByRole('region', { name: 'Attempt details', exact: true })).toHaveCount(0);
});

test('requires review for missing activities, preserves the log on cancellation and validates an expired competition', async ({ page, account }) => {
  test.setTimeout(120_000); await mockLogsApi(page, account);
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  const original = attempt('missing'); await account.db.doc(`users/${account.uid}/analysisAttempts/missing`).set(original);
  await page.goto('/analysis/logs/missing');
  const details = page.getByRole('region', { name: 'Attempt details', exact: true });
  await details.getByRole('button', { name: 'Retry analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'I reviewed the remaining activities', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await account.db.doc(`users/${account.uid}/analysisAttempts/missing`).get()).data()).toEqual(original);
  expect((await account.db.doc(`users/${account.uid}/settings/training`).get()).exists).toBe(false);
  const race = attempt('expired', { candidateActivityIds: [1], selectedActivityIds: [1], options: { ...original.options, trainingGoal: 'race', trainingProfile: { focus: 'sport', primarySport: 'Run', sports: [], event: { name: 'Past race', distances: { Run: 10000 } } }, date: { year: 2026, month: 1, day: 1, calendar: { identifier: 'gregory' }, era: 'AD' } } });
  await account.db.doc(`users/${account.uid}/analysisAttempts/expired`).set(race);
  await page.goto('/analysis/logs/expired');
  await details.getByRole('button', { name: 'Retry analysis', exact: true }).click();
  await expect(dialog.getByRole('group', { name: 'Goal', exact: true }).getByRole('alert')).toContainText('competition date has passed');
  await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeDisabled();
});

for (const outcome of ['success', 'failure'] as const) {
  test(`blocks every dialog dismissal during generation and unlocks after ${outcome}`, async ({ page, account }) => {
    test.setTimeout(120_000); await mockLogsApi(page, account);
    await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
    await account.db.doc(`users/${account.uid}/settings/training`).set(attempt('template').options);
    let release!: () => void;
    const pause = new Promise<void>(resolve => { release = resolve; });
    let id = '';
    await page.route('**/api/analyze', async route => {
      const body = route.request().postDataJSON(); id = body.attempt.id;
      await pause;
      if (outcome === 'failure') {
        await route.fulfill({ status: 504, json: { statusCode: 504, statusMessage: 'AI service timed out. Please try again.', data: { code: 'ai_timeout' } } });
        return;
      }
      const log = attempt(id, { status: 'generated', error: null, actualAi: body.ai });
      await account.db.doc(`users/${account.uid}/analysisAttempts/${id}`).set(log);
      await route.fulfill({ json: { attemptId: id, analysis: '<p>Background result</p>', ai: body.ai, proposedWorkouts: [] } });
    });
    await page.goto('/analysis');
    const trigger = page.getByRole('button', { name: 'Generate analysis', exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
    const close = dialog.getByRole('button', { name: 'Close', exact: true });
    const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
    // All dismissal methods still work before generation starts.
    for (const dismiss of [
      () => close.click(),
      () => cancel.click(),
      () => page.keyboard.press('Escape'),
      () => page.mouse.click(1, 1),
    ]) {
      await dismiss();
      await expect(dialog).toBeHidden();
      await trigger.click();
    }
    try {
      await expect(dialog.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
      await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
      await expect.poll(() => id).not.toBe('');
      await expect(close).toBeDisabled();
      await expect(cancel).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'Stop generation', exact: true })).toBeEnabled();
      await expect(dialog.getByRole('button', { name: /Generating analysis…/ })).toBeDisabled();
      await close.evaluate((button: HTMLButtonElement) => button.click());
      await cancel.evaluate((button: HTMLButtonElement) => button.click());
      await page.keyboard.press('Escape');
      await expect(dialog).toBeVisible();
      await page.mouse.click(1, 1);
      await expect(dialog).toBeVisible();
      // The settings link must not provide a way to leave the modal while busy.
      await expect(dialog.getByRole('link', { name: 'AI settings', exact: true })).toHaveCount(0);
      await dialog.getByText('AI settings', { exact: true }).click();
      await expect(page).toHaveURL(/\/analysis$/);
    } finally { release(); }
    if (outcome === 'success') {
      await expect(dialog).toBeHidden();
      await expect(page.getByText('Your training plan has been generated successfully.', { exact: true })).toBeVisible();
      expect((await account.db.doc(`users/${account.uid}/analyses/${id}`).get()).data()?.attemptId).toBe(id);
      await trigger.click();
    } else {
      await expect(page.getByText('AI service timed out. Please try again.', { exact: true })).toBeVisible();
      await expect(dialog).toBeVisible();
    }
    await expect(close).toBeEnabled();
    await expect(cancel).toBeEnabled();
    await expect(dialog.getByRole('link', { name: 'AI settings', exact: true })).toBeVisible();
    await close.click();
    await expect(dialog).toBeHidden();
  });
}

test('cancels generation, keeps the form and ignores a late result while a new request runs', async ({ page, account }) => {
  test.setTimeout(120_000);
  await mockLogsApi(page, account);
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await account.db.doc(`users/${account.uid}/settings/training`).set(attempt('template').options);
  const releases: (() => void)[] = [];
  const ids: string[] = [];
  await page.route('**/api/analyze', async route => {
    const body = route.request().postDataJSON();
    const index = ids.length; ids.push(body.attempt.id);
    await new Promise<void>(resolve => { releases.push(resolve); });
    await route.fulfill({ json: { attemptId: body.attempt.id, analysis: index === 0 ? '<p>Cancelled stale result</p>' : '<p>Fresh result</p>', ai: body.ai, proposedWorkouts: [] } });
  });
  await page.goto('/analysis');
  await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
  const stop = dialog.getByRole('button', { name: 'Stop generation', exact: true });
  const generate = dialog.getByRole('button', { name: 'Generate', exact: true });
  const instructions = dialog.getByLabel('Instructions for your plan', { exact: true });
  await expect(stop).toHaveCount(0);
  try {
    await expect(generate).toBeEnabled();
    await generate.click();
    await expect.poll(() => ids.length).toBe(1);
    const aborted = page.waitForEvent('requestfailed', request => request.url().endsWith('/api/analyze'));
    await stop.click();
    await aborted;
    await expect(dialog).toBeVisible();
    await expect(page.getByText('Analysis cancelled', { exact: true })).toBeVisible();
    await expect(stop).toHaveCount(0);
    await expect(generate).toBeEnabled();
    await expect(instructions).toHaveValue('Original request');
    await instructions.fill('A fresh request after cancellation');
    await generate.click();
    await expect.poll(() => ids.length).toBe(2);
    releases[0]!();
    await expect(dialog).toBeVisible();
    await expect(stop).toBeEnabled();
    await expect(dialog.getByRole('button', { name: /Generating analysis…/ })).toBeDisabled();
    releases[1]!();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Fresh result', { exact: true })).toBeVisible();
    await expect(page.getByText('Cancelled stale result', { exact: true })).toHaveCount(0);
    expect((await account.db.doc(`users/${account.uid}/analyses/${ids[0]}`).get()).exists).toBe(false);
    expect((await account.db.doc(`users/${account.uid}/analyses/${ids[1]}`).get()).data()?.description).toBe('A fresh request after cancellation');
    await expect(page.getByText('Analysis failed', { exact: true })).toHaveCount(0);
  } finally { releases.forEach(release => release()); }
});
