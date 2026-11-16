import { test, expect, activity } from './fixtures';

test('renders saved analysis targets consistently without changing stored HTML', async ({ page, account }) => {
  const analysis = '<h3>Plan z różnymi jednostkami</h3><table><thead><tr><th>Dyscyplina</th><th>Opis</th><th>Dystans</th><th>Czas</th></tr></thead><tbody><tr><td>Bieg</td><td>4 × 1000 m</td><td>8000</td><td>70 min</td></tr><tr><td>Pływanie</td><td>4 × 50 m</td><td>1000 m</td><td>30 min</td></tr><tr><td>Pływanie</td><td>Technika</td><td>0.4 km</td><td>3600 s</td></tr></tbody></table>';
  const reference = account.db.doc(`users/${account.uid}/analyses/unit-test`);
  await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
  await reference.set({ id: 'unit-test', date: new Date().toISOString(), analysis });
  await page.goto('/analysis');
  const table = page.locator('.analysis-reader table');
  await expect(table.locator('tbody tr').nth(0).locator('td')).toHaveText(['Bieg', '4 × 1000 m', '8 km', '1h 10min']);
  await expect(table.locator('tbody tr').nth(1).locator('td')).toHaveText(['Pływanie', '4 × 50 m', '1 km', '30min']);
  await expect(table.locator('tbody tr').nth(2).locator('td')).toHaveText(['Pływanie', 'Technika', '400 m', '1h']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(table.locator('tbody tr').nth(0).locator('td')).toHaveText(['Bieg', '4 × 1000 m', '8 km', '1h 10min']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect((await reference.get()).data()?.analysis).toBe(analysis);
});
