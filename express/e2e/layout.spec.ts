import { expect, test, type Page } from '@playwright/test';
import { dbg, open } from './helpers';

async function noHorizontalScroll(page: Page, what: string): Promise<void> {
  const r = await page.evaluate(() => {
    const over: string[] = [];
    const check = (el: Element, name: string): void => { if (el.scrollWidth > el.clientWidth) over.push(`${name} ${el.scrollWidth}>${el.clientWidth}`); };
    check(document.documentElement, 'html');
    check(document.body, 'body');
    document.querySelectorAll('[data-testid$="-screen"]').forEach((el) => check(el, (el as HTMLElement).dataset.testid ?? 'screen'));
    return over;
  });
  expect(r, `${what}: horizontal overflow`).toEqual([]);
}

async function inViewport(page: Page, testId: string): Promise<void> {
  const box = await page.getByTestId(testId).boundingBox();
  const vp = page.viewportSize()!;
  expect(box, `${testId} has a box`).not.toBeNull();
  expect(box!.x, `${testId} left`).toBeGreaterThanOrEqual(-0.5);
  expect(box!.y, `${testId} top`).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width, `${testId} right`).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box!.y + box!.height, `${testId} bottom`).toBeLessThanOrEqual(vp.height + 0.5);
}

test('layout of every screen fits the phone @portrait @small', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 'debug&seed=7');

  // the pinch-zoom guard
  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewportMeta).toContain('user-scalable=no');
  expect(viewportMeta).toContain('maximum-scale=1');
  await noHorizontalScroll(page, 'title');
  for (const id of ['btn-together', 'btn-solo', 'btn-howto', 'btn-settings']) await inViewport(page, id);

  await page.getByTestId('btn-howto').click();
  await expect(page.getByTestId('howto-screen')).toBeVisible();
  await noHorizontalScroll(page, 'howto');
  await inViewport(page, 'howto-next');
  await page.getByTestId('howto-close').click();

  await page.getByTestId('btn-settings').click();
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await noHorizontalScroll(page, 'settings');
  await page.getByTestId('btn-back').click();

  await page.getByTestId('btn-together').click();
  await expect(page.getByTestId('lobby-screen')).toBeVisible();
  await noHorizontalScroll(page, 'lobby');
  await inViewport(page, 'btn-create');
  await page.getByTestId('btn-back').click();

  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  if ((await dbg(page, (api) => api.state().game?.phase)) === 'willow') {
    await noHorizontalScroll(page, 'willow overlay');
    await dbg(page, (api) => api.playRound());
    await expect.poll(() => dbg(page, (api) => api.state().game?.phase), { timeout: 15_000 }).toBe('place');
  }
  await noHorizontalScroll(page, 'game');
  for (const id of ['board-own', 'board-opp-mini', 'die-0', 'die-1', 'die-2', 'die-3', 'btn-rotate', 'btn-mirror', 'btn-undo', 'btn-done', 'tray', 'round-label', 'score-own', 'score-opp']) {
    await inViewport(page, id);
  }
  const vp = page.viewportSize()!;
  const board = (await page.getByTestId('board-own').boundingBox())!;
  expect(board.width).toBeGreaterThan(Math.min(vp.width - 24, 280));
  // 8x8 board: cells stay at least 40 px wherever the screen is at least 360 wide and 560 tall (the board is square, width decides on a phone)
  if (vp.width >= 360 && vp.height >= 560) expect(board.width / 8, 'cell size').toBeGreaterThanOrEqual(40);
  expect(board.x + board.width).toBeLessThanOrEqual(vp.width + 0.5);

  await page.getByTestId('btn-menu').click();
  await noHorizontalScroll(page, 'game menu');
  await page.getByTestId('sheet-close').click();

  await dbg(page, (api) => api.fast(true));
  await dbg(page, (api) => api.playToEnd());
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 30_000 });
  await noHorizontalScroll(page, 'results');
  await inViewport(page, 'winner');
  // the results page scrolls vertically; the buttons must be reachable
  await page.getByTestId('btn-rematch').scrollIntoViewIfNeeded();
  await inViewport(page, 'btn-rematch');
});
