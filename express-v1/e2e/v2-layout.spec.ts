import { expect, test, type Page } from '@playwright/test';
import { dbg2, open2, playByTaps2 } from './helpers2';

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
  const vp = page.viewportSize()!;
  // polled: sheets and overlays slide in
  await expect.poll(async () => {
    const box = await page.getByTestId(testId).boundingBox();
    if (!box) return `${testId} has no box`;
    if (box.x < -0.5) return `${testId} left ${box.x}`;
    if (box.y < -0.5) return `${testId} top ${box.y}`;
    if (box.x + box.width > vp.width + 0.5) return `${testId} right ${box.x + box.width}`;
    if (box.y + box.height > vp.height + 0.5) return `${testId} bottom ${box.y + box.height}`;
    return 'ok';
  }, { timeout: 4000 }).toBe('ok');
}

test('night layout of every screen fits the phone @portrait @small', async ({ page }) => {
  test.setTimeout(150_000);
  await open2(page, 'debug&seed=11');
  await noHorizontalScroll(page, 'title');
  for (const id of ['btn-together', 'btn-solo', 'btn-howto', 'btn-settings', 'rules-pax', 'rules-night']) await inViewport(page, id);

  await page.getByTestId('btn-howto').click();
  await expect(page.getByTestId('howto2-screen')).toBeVisible();
  await noHorizontalScroll(page, 'how-to 2');
  await inViewport(page, 'howto2-next');
  await inViewport(page, 'howto2-close');
  await page.getByTestId('howto2-close').click();

  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toBeVisible();
  await noHorizontalScroll(page, 'game 2');
  for (const id of ['board2-own', 'board2-opp-mini', 'die2-0', 'die2-1', 'die2-2', 'die2-3', 'btn2-rotate', 'btn2-flip', 'btn2-undo', 'btn2-done', 'tray2', 'specials-row', 'round2-label', 'btn-notebook', 'quest-strip']) {
    await inViewport(page, id);
  }
  const vp = page.viewportSize()!;
  const board = (await page.getByTestId('board2-own').boundingBox())!;
  expect(board.width).toBeGreaterThan(Math.min(vp.width - 24, 280));

  // a ghost on the board brings the confirm button; it fits too
  await playByTaps2(page, { done: false, special: true });
  await noHorizontalScroll(page, 'game 2 with pieces');
  await inViewport(page, 'btn2-done');

  await page.getByTestId('btn-notebook').click();
  await expect(page.getByTestId('notebook')).toBeVisible();
  await noHorizontalScroll(page, 'notebook');
  await inViewport(page, 'notebook');
  await page.getByTestId('sheet-close').click();
  await expect(page.getByTestId('notebook')).toHaveCount(0);

  await page.getByTestId('btn2-done').click();
  await dbg2(page, (api) => api.fast(true));
  await dbg2(page, (api) => api.playToSealed());
  await expect(page.getByTestId('sealed-overlay')).toBeVisible();
  await noHorizontalScroll(page, 'sealed overlay');
  await inViewport(page, 'btn-ready');
  await inViewport(page, 'sealed-overlay');

  // the reveal for real (not fast), then the results
  await dbg2(page, (api) => api.fast(false));
  await page.getByTestId('btn-ready').click();
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'reveal', { timeout: 20_000 });
  for (let i = 0; i < 3; i++) {
    await noHorizontalScroll(page, 'reveal');
    for (const id of ['reveal-stage', 'reveal-board', 'ledger', 'btn-reveal-skip']) await inViewport(page, id);
    await page.getByTestId('reveal-stage').click({ position: { x: 10, y: 10 } });
    await page.waitForTimeout(400);
  }
  await page.getByTestId('btn-reveal-skip').click();
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'results');
  await noHorizontalScroll(page, 'results 2');
  // the results screen may scroll vertically (the ledger and the buttons sit below the boards), but the verdict, the boards and the rematch button are on the first screen
  for (const id of ['winner2', 'final2-own', 'final2-opp', 'btn-rematch2']) await inViewport(page, id);
});
