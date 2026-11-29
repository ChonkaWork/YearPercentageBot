// Phone layout at 360x640 (@small) and on a Pixel 7 (@portrait): no sideways scroll, targets of 44 px, board and action bar in view.
import { expect, test, type Page } from '@playwright/test';
import { dbg } from './helpers';

async function noSideScroll(page: Page, width: number): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
}

/** Every visible button, [role=button] and input is at least 44x44 (board cells are svg rects and not listed). */
async function targets(page: Page): Promise<void> {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, [role="button"], input'))) {
      const r = (el as HTMLElement).getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (r.width < 43.5 || r.height < 43.5) out.push(`${(el as HTMLElement).dataset.testid ?? el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  expect(small, 'targets under 44 px').toEqual([]);
}

async function inView(page: Page, testId: string): Promise<void> {
  const box = await page.getByTestId(testId).boundingBox();
  const vp = page.viewportSize()!;
  expect(box, testId).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-0.5);
  expect(box!.y).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 0.5);
}

async function game(page: Page, fixture = 'mid'): Promise<void> {
  await page.goto(`/?debug&fixture=${fixture}`);
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await page.waitForFunction(() => '__swamp' in window);
}

async function checkGameBoxes(page: Page): Promise<void> {
  await inView(page, 'board');
  await inView(page, 'btn-confirm');
  await inView(page, 'btn-mine');
  const b = await page.getByTestId('board').boundingBox();
  expect(Math.round(b!.width), 'board is square').toBe(Math.round(b!.height));
}

for (const [tag, width] of [['@small', 360], ['@portrait', 412]] as const) {
  test.describe(`layout ${tag}`, () => {
    test(`title, setup, how-to ${tag}`, async ({ page }) => {
      await page.goto('/?debug');
      await expect(page.getByTestId('title-screen')).toBeVisible();
      await noSideScroll(page, width);
      await targets(page);
      await page.getByTestId('btn-howto').click();
      await expect(page.getByTestId('howto-sheet')).toBeVisible();
      await noSideScroll(page, width);
      await targets(page);
      await page.getByTestId('howto-sheet-close').click();
      await page.goto('/?debug&fixture=setup');
      await expect(page.getByTestId('setup-screen')).toBeVisible();
      await noSideScroll(page, width);
      await targets(page);
      await inView(page, 'btn-ready');
    });

    test(`game: idle, tile selected, ghost, partner's land, menu ${tag}`, async ({ page }) => {
      await game(page);
      await noSideScroll(page, width);
      await targets(page);
      await checkGameBoxes(page);

      const pick = await dbg(page, (api) => {
        for (const slot of api.view()!.row) { if (slot.by === null) { const l = api.legal(slot.tile); if (l.length) return { tile: slot.tile, spot: l[0] }; } }
        return null;
      });
      await page.getByTestId(`tile-${pick!.tile}`).click();
      await noSideScroll(page, width);
      await targets(page);
      await checkGameBoxes(page);
      await page.getByTestId(`cell-${pick!.spot.x}-${pick!.spot.y}`).click();
      await expect(page.getByTestId('ghost')).toHaveCount(1);
      await noSideScroll(page, width);
      await targets(page);
      await checkGameBoxes(page);
      await page.getByTestId('btn-undo').click();
      await page.getByTestId('btn-undo').click();

      await page.getByTestId('btn-theirs').click();
      await expect(page.getByTestId('hint')).not.toHaveText('');
      await noSideScroll(page, width);
      await targets(page);
      await checkGameBoxes(page);

      await page.getByTestId('btn-menu').click();
      await expect(page.getByTestId('menu-sheet')).toBeVisible();
      await targets(page);
      await page.getByTestId('btn-howto').click();
      await expect(page.getByTestId('howto-sheet')).toBeVisible();
      await noSideScroll(page, width);
      await targets(page);
    });

    test(`last round and the result ${tag}`, async ({ page }) => {
      await game(page, 'last');
      await noSideScroll(page, width);
      await targets(page);
      await checkGameBoxes(page);
      await page.goto('/?debug&fixture=done');
      await expect(page.getByTestId('result-screen')).toBeVisible();
      await expect(page.getByTestId('final-table')).toBeVisible();
      await noSideScroll(page, width);
      await targets(page);
    });
  });
}
