import { test, expect, activity } from './fixtures';
import { createDashboardBlock } from '../../app/utils/dashboard/custom-dashboard';
import type { Locator } from '@playwright/test';

async function boxes(grid: Locator) {
  return grid.locator(':scope > [data-dashboard-block]').evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { id: element.getAttribute('data-dashboard-block'), x, y, width, height };
  }));
}
async function overlaps(grid: Locator) {
  const cards = await boxes(grid);
  return cards.flatMap((a, i) => cards.slice(i + 1).filter(b => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1).map(b => `${a.id}/${b.id}`));
}
async function paintedBars(card: Locator, metric: 'distance' | 'time') {
  return card.locator('canvas').evaluate((element, kind) => {
    const canvas = element as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    if (!canvas.width || !canvas.height || rect.width < 100 || rect.height < 100) return false;
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const colored = kind === 'distance' ? pixels[i]! > 150 && pixels[i + 1]! > 50 && pixels[i + 1]! < 190 && pixels[i + 2]! < 100 : pixels[i]! < 100 && pixels[i + 1]! > 120 && pixels[i + 2]! > 150;
      if (pixels[i + 3] && colored && ++count > 25) return true;
    }
    return false;
  }, metric);
}

test('packs cards below short neighbors, responds to content and width changes, and returns to one mobile column', async ({ page, account }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const blocks = [
    { ...createDashboardBlock('calendar'), id: 'calendar', width: 1 as const },
    { ...createDashboardBlock('distanceChart'), id: 'short', width: 1 as const },
    { ...createDashboardBlock('timeChart'), id: 'gap', width: 1 as const },
    { ...createDashboardBlock('types'), id: 'types', width: 1 as const },
    ...(['count', 'distance', 'time'] as const).map(kind => ({ ...createDashboardBlock(kind), id: kind, compact: true })),
    { ...createDashboardBlock('timeChart'), id: 'full', width: 2 as const },
  ];
  const settings = account.db.doc(`users/${account.uid}/settings/interface`);
  await settings.set({ activityFilters: { type: 'all', period: 'all' }, custom: { blocks } });
  const batch = account.db.batch();
  for (let id = 1; id <= 8; id++) batch.set(account.db.doc(`users/${account.uid}/activities/${id}`), activity(id));
  await batch.commit();
  await page.goto('/activities/custom', { timeout: 60_000 });
  const grid = page.locator('#activity-custom .dashboard-grid');
  const calendar = grid.locator('[data-dashboard-block="calendar"]');
  const short = grid.locator('[data-dashboard-block="short"]');
  const gap = grid.locator('[data-dashboard-block="gap"]');
  await expect(calendar.locator('.month-grid')).toBeVisible({ timeout: 60_000 });
  await expect(grid).toHaveAttribute('data-masonry-ready', 'true');
  await expect.poll(async () => {
    const a = (await short.boundingBox())!, b = (await gap.boundingBox())!;
    return Math.abs(b.y - a.y - a.height - 20);
  }).toBeLessThan(1.1);
  const tall = (await calendar.boundingBox())!, first = (await short.boundingBox())!, packed = (await gap.boundingBox())!;
  expect(packed.x).toBeCloseTo(first.x, 0);
  expect(packed.y).toBeLessThan(tall.y + tall.height - 100);
  expect(await grid.locator(':scope > [data-dashboard-block]').evaluateAll(elements => elements.map(element => element.getAttribute('data-dashboard-block')))).toEqual(blocks.map(block => block.id));
  await expect.poll(() => overlaps(grid)).toEqual([]);
  await expect.poll(() => paintedBars(short, 'distance')).toBe(true);
  await expect.poll(() => paintedBars(gap, 'time')).toBe(true);

  await short.locator('summary').click();
  await expect.poll(async () => (await gap.boundingBox())!.y).toBeGreaterThan(packed.y + 50);
  await expect.poll(async () => {
    const a = (await short.boundingBox())!, b = (await gap.boundingBox())!;
    return Math.abs(b.y - a.y - a.height - 20);
  }).toBeLessThan(1.1);
  await expect.poll(() => overlaps(grid)).toEqual([]);
  await short.locator('summary').click();
  await expect.poll(async () => Math.abs((await gap.boundingBox())!.y - packed.y)).toBeLessThan(1.1);

  const widthBefore = (await grid.boundingBox())!.width;
  await page.getByRole('button', { name: 'Collapse menu', exact: true }).click();
  await expect.poll(async () => (await grid.boundingBox())!.width).toBeGreaterThan(widthBefore + 100);
  await expect(grid).toHaveAttribute('data-masonry-ready', 'true');
  await expect.poll(() => overlaps(grid)).toEqual([]);

  await short.getByRole('button', { name: 'Expand Distance over time to two columns', exact: true }).click();
  await expect.poll(async () => Math.abs((await short.boundingBox())!.width - (await grid.boundingBox())!.width)).toBeLessThan(1.1);
  await expect.poll(() => overlaps(grid)).toEqual([]);
  const handle = gap.getByRole('button', { name: 'Reorder Training time chart', exact: true });
  await handle.focus(); await page.keyboard.press('ArrowUp');
  await expect(handle).toBeFocused();
  const reordered = [blocks[0]!, blocks[2]!, { ...blocks[1]!, width: 2 }, ...blocks.slice(3)];
  await expect.poll(async () => (await settings.get()).data()?.custom.blocks.map((block: { id: string }) => block.id)).toEqual(reordered.map(block => block.id));
  await expect.poll(() => overlaps(grid)).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(grid).not.toHaveAttribute('data-masonry-ready', 'true');
  const mobile = await boxes(grid);
  for (let i = 1; i < mobile.length; i++) {
    expect(mobile[i]!.x).toBeCloseTo(mobile[0]!.x, 0);
    expect(mobile[i]!.y - mobile[i - 1]!.y - mobile[i - 1]!.height).toBeCloseTo(20, 0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1600, height: 1100 });
  await expect(grid).toHaveAttribute('data-masonry-ready', 'true');
  await expect.poll(() => overlaps(grid)).toEqual([]);
  await page.reload();
  await expect(grid).toHaveAttribute('data-masonry-ready', 'true');
  await expect.poll(() => overlaps(grid)).toEqual([]);
  const saved = (await settings.get()).data()!;
  await expect.poll(() => paintedBars(short, 'distance')).toBe(true);
  expect(saved.custom.blocks.map((block: { id: string }) => block.id)).toEqual(reordered.map(block => block.id));
  expect(saved.custom.blocks.find((block: { id: string }) => block.id === 'short').width).toBe(2);
  expect(saved.custom.blocks.every((block: object) => !Object.hasOwn(block, 'rowSpan'))).toBe(true);
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'test-results/dashboard-masonry-desktop.png', fullPage: true });
});
