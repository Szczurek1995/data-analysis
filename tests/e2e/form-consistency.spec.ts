import { test, expect, activity } from './fixtures';
import type { Locator } from '@playwright/test';
import { localDay } from '../../app/utils/training/metrics';

async function appearance(control: Locator) {
  return control.evaluate(element => {
    const field = element.closest('[data-form-field]')!;
    const label = field.querySelector(':scope > label')!;
    const style = getComputedStyle(element);
    return {
      gap: getComputedStyle(field).rowGap,
      labelGap: Math.round(element.getBoundingClientRect().top - label.getBoundingClientRect().bottom),
      height: element.getBoundingClientRect().height,
      background: style.backgroundColor,
      border: style.borderColor,
      radius: style.borderRadius,
      padding: style.paddingLeft,
      fontSize: style.fontSize,
    };
  });
}

for (const [theme, width] of [['dark', 1402], ['light', 390]] as const) {
  test(`uses consistent fields and gap-2 across forms in ${theme} theme at ${width}px`, async ({ page, account }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: theme });
    await account.db.doc(`users/${account.uid}/activities/1`).set(activity());
    await page.goto('/activities/charts');
    const goals = page.getByRole('region', { name: 'Training goals', exact: true });
    await expect(goals).toBeVisible({ timeout: 60_000 });
    const baseline = await appearance(goals.getByLabel('Goal period', { exact: true }));
    expect(baseline).toMatchObject({ gap: '8px', labelGap: 8, height: 36, padding: '12px' });
    for (const name of ['Goal metric', 'Target (minutes)']) expect(await appearance(goals.getByLabel(name, { exact: true }))).toEqual(baseline);
    const comparison = page.getByRole('region', { name: 'Period comparison', exact: true });
    expect(await appearance(comparison.getByLabel('From', { exact: true }).first())).toEqual(baseline);

    await page.goto('/activities/calendar');
    await page.getByRole('button', { name: `Add planned workout on ${localDay(new Date())}`, exact: true }).click();
    const workout = page.getByRole('dialog', { name: 'Add planned workout', exact: true });
    for (const name of ['Training date', 'Workout type', 'Planned distance (km, optional)', 'Planned time (minutes, optional)', 'Completed Strava activity', 'Perceived effort (1–10, optional)']) {
      expect(await appearance(workout.getByLabel(name, { exact: true }))).toEqual(baseline);
    }
    expect(await appearance(workout.getByLabel('Training notes (optional)', { exact: true }))).toEqual({ ...baseline, height: 96 });
    await workout.screenshot({ path: `test-results/form-consistency-workout-${theme}.png` });
    await workout.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.goto('/analysis');
    await page.getByRole('button', { name: 'Generate analysis', exact: true }).click();
    const analysis = page.getByRole('dialog', { name: 'Generate analysis', exact: true });
    for (const name of ['Activities to analyze', 'Number of latest activities', 'Training goal', 'Preparation focus', 'Sports to plan', 'Days a week']) {
      expect(await appearance(analysis.getByLabel(name, { exact: true }))).toEqual(baseline);
    }
    await analysis.getByLabel('Days a week - AI Suggestion', { exact: true }).uncheck();
    await expect(analysis.getByLabel('Days a week', { exact: true })).toBeEnabled();
    await analysis.getByLabel('Days a week - AI Suggestion', { exact: true }).focus();
    await page.keyboard.press('Space');
    await expect(analysis.getByLabel('Days a week', { exact: true })).toBeDisabled();
    await analysis.screenshot({ path: `test-results/form-consistency-analysis-${theme}.png` });
    await analysis.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.goto('/settings');
    await expect(page.getByLabel('Default activity view', { exact: true })).toBeEnabled();
    expect(await appearance(page.getByLabel('Default activity view', { exact: true }))).toEqual(baseline);
    await page.getByRole('tab', { name: 'AI', exact: true }).click();
    await expect(page.getByLabel('Model', { exact: true })).toBeEnabled();
    for (const name of ['AI provider', 'Model']) expect(await appearance(page.getByLabel(name, { exact: true }))).toEqual(baseline);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
