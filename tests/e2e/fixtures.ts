import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export const test = base.extend<{ account: { uid: string; db: Firestore } }>({
  // Playwright requires destructuring for fixture dependency discovery.
  // eslint-disable-next-line no-empty-pattern
  account: async ({}, use) => {
    if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099') {
      throw new Error('Browser tests require the local demo emulators. Run npm run test:e2e.');
    }
    const uid = 'e2e:' + randomUUID();
    const app = initializeApp({ projectId: 'demo-data-analysis' }, uid);
    const db = getFirestore(app);
    try { await use({ uid, db }); }
    finally {
      await db.recursiveDelete(db.doc('users/' + uid));
      await getAuth(app).deleteUser(uid).catch(() => {});
      await deleteApp(app);
    }
  },
  page: async ({ page, account }, use) => {
    const app = initializeApp({ projectId: 'demo-data-analysis' }, 'token:' + account.uid);
    try {
      const token = await getAuth(app).createCustomToken(account.uid);
      await page.context().addCookies(['strava_access_token', 'strava_refresh_token', 'strava_expires_at'].map(name => ({
        name, value: name === 'strava_expires_at' ? String(Math.floor(Date.now() / 1000) + 3600) : 'local-test-token',
        url: 'http://127.0.0.1:3100', httpOnly: true, sameSite: 'Lax' as const,
      })));
      // Real Firebase SDK + emulator; external OAuth and AI are deterministic boundary stubs.
      await page.route('**/api/firebase/token', route => route.fulfill({ json: { uid: account.uid, token } }));
      await page.route('**/api/strava/refresh', route => route.fulfill({ json: { isAuth: true } }));
      await page.route('**/api/ai/models', route => route.fulfill({ json: { providers: [
        { provider: 'gemini', status: 'ready', models: [{ id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' }, { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro' }] },
        { provider: 'openai', status: 'ready', models: [{ id: 'gpt-6-luna', label: 'gpt-6-luna' }, { id: 'gpt-6.1-sol', label: 'gpt-6.1-sol' }] },
      ] } }));
      await page.route('https://**/*', route => route.abort());
      await use(page);
    } finally { await deleteApp(app); }
  },
});
export { expect };

export function activity(id = 1) {
  const date = new Date(); date.setDate(date.getDate() - 1);
  return { id, name: 'Browser test run ' + id, type: 'Run', sport_type: 'TrailRun', start_date: date.toISOString(), distance: 5000, moving_time: 1500, elapsed_time: 1600, average_heartrate: 140, max_heartrate: 170, total_elevation_gain: 40 };
}
