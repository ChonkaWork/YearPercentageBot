// Layout on a 360x640 phone (@small) and a Pixel 7 (@portrait): no side scroll, big enough tap targets, no clipped action bar, no scroll
// on the game screen at 360x560. Every screen and sheet.
import { expect, test, type Page } from '@playwright/test';
import { autoUntil, dbg, ID, noSideScroll, skipReveal, startLocalFromTitle, tappables } from './helpers';

/** 44x44 for everything but the stated exceptions: tray groups (not checked here), the middle and the rooster (40), the stove cells (33 wide). */
async function sized(page: Page, where: string, root?: string): Promise<void> {
  // under an overlay the screen below is still in the DOM but cannot be touched: look only inside `root`
  const all = root
    ? await page.evaluate((r) => Array.from(document.querySelectorAll<HTMLElement>(`${r} button, ${r} [role=button], ${r} input`)).map((el) => { const b = el.getBoundingClientRect(); return { name: el.getAttribute('data-testid') ?? el.textContent?.trim().slice(0, 24) ?? '', w: Math.round(b.width), h: Math.round(b.height) }; }).filter((t) => t.w > 0 && t.h > 0), root)
    : await tappables(page);
  const bad = all.filter((t) => {
    if (t.name.startsWith('tray-')) return false;
    if (t.name.startsWith('center-') || t.name === 'rooster') return t.w < 40 || t.h < 44;
    if (t.name.startsWith('cell-')) return t.w < 30 || t.h < 44;
    return t.w < 44 || t.h < 44;
  });
  expect(bad, `${where}: too small ${JSON.stringify(bad)}`).toEqual([]);
}
async function check(page: Page, where: string): Promise<void> {
  await noSideScroll(page);
  await sized(page, where);
  const clipped = await page.evaluate(() => { const el = document.querySelector('[data-testid="action-bar"]'); return el ? el.scrollHeight > el.clientHeight + 1 : false; });
  expect(clipped, `${where}: action bar clipped`).toBe(false);
}
const noVScroll = (page: Page, where: string): Promise<void> => page.evaluate(() => {
  const s = document.querySelector('[data-testid="game-screen"]')!;
  const ab = document.querySelector('[data-testid="action-bar"]')!.getBoundingClientRect();
  return [document.documentElement.scrollHeight <= innerHeight + 1, s.scrollHeight <= s.clientHeight + 1, ab.bottom <= innerHeight + 1] as boolean[];
}).then((r) => expect(r, `${where}: vertical scroll or action bar off screen`).toEqual([true, true, true]));

for (const tag of ['@small', '@portrait']) {
  test(`title, lobby, how-to ${tag}`, async ({ page, browser }) => {
    await page.addInitScript(() => { try { localStorage.setItem('kahli.howto', '1'); } catch { /* none */ } });
    await page.goto('/?debug');
    await expect(page.getByTestId(ID.title)).toBeVisible();
    await check(page, 'title');
    await page.getByTestId('btn-howto').tap();
    for (let i = 0; i < 6; i++) { await check(page, `how-to ${i}`); if (i < 5) await page.getByTestId('howto-next').tap(); }
    await page.getByTestId('howto-sheet-close').tap();
    await page.reload();
    await page.getByTestId(ID.create).tap();
    await expect(page.getByTestId(ID.lobby)).toBeVisible();
    await check(page, 'lobby');
    void browser;
  });

  test(`game, sheets, overlay, result ${tag}`, async ({ page }) => {
    await startLocalFromTitle(page, 'greedy', { query: 'debug&botdelay=0&seed=9' });
    await check(page, 'game idle');
    await noVScroll(page, 'idle');
    const v = (await dbg(page, (api) => api.view()!))!;
    const tray = v.trays.findIndex((t) => t.length > 0);
    await page.getByTestId(ID.trayGroup(tray, v.trays[tray][0])).tap();
    await check(page, 'group selected');
    await page.getByTestId('floor').tap();
    await check(page, 'target chosen');
    await noVScroll(page, 'target chosen');
    await page.getByTestId(ID.undo).tap();
    for (const what of ['opp', 'log', 'bag'] as const) {
      await dbg(page, (api, w) => api.ui.open(w), what);
      await expect(page.getByTestId(`${what}-sheet`)).toBeVisible();
      await check(page, `${what} sheet`);
      await dbg(page, (api) => api.ui.open(null));
    }
    await dbg(page, (api) => api.ui.open('howto'));
    await check(page, 'how-to in game');
    await dbg(page, (api) => api.ui.open(null));
    // at 360x560 the table still fits
    if (tag === '@small') {
      await page.setViewportSize({ width: 360, height: 560 });
      await page.waitForTimeout(300);
      await check(page, 'game 360x560');
      await noVScroll(page, '360x560');
      await page.setViewportSize({ width: 360, height: 640 });
    }
    // the tiling overlay
    for (let i = 0; i < 200 && !(await page.getByTestId('tiling-overlay').isVisible()); i++) { await dbg(page, (api) => api.auto('greedy')); await page.waitForTimeout(30); }
    await expect(page.getByTestId('tiling-overlay')).toBeVisible();
    await page.waitForTimeout(800);
    await noSideScroll(page);
    await sized(page, 'tiling overlay');
    await page.getByTestId(ID.skip).tap();
    // the result
    await dbg(page, (api) => api.autoPlay('greedy'));
    await expect(page.getByTestId(ID.result)).toBeVisible();
    await skipReveal(page);
    await check(page, 'result');
  });

  test(`free-stove chooser ${tag}`, async ({ page }) => {
    await startLocalFromTitle(page, 'greedy', { free: true, query: 'debug&botdelay=0&seed=11' });
    await autoUntil(page, "(v) => v.phase === 'wall' && v.toPlace[v.you] !== null");
    await expect(page.getByTestId('place-chooser')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(600);
    await noSideScroll(page);
    await sized(page, 'chooser', '[data-testid="place-chooser"]');
    if (tag === '@small') {
      await page.setViewportSize({ width: 360, height: 560 });
      await page.waitForTimeout(400);
      await noSideScroll(page);
      await sized(page, 'chooser 360x560', '[data-testid="place-chooser"]');
      const bottom = await page.evaluate(() => document.querySelector('[data-testid="tiling-score"]')!.getBoundingClientRect().bottom);
      expect(bottom, 'the score line must stay on screen at 360x560').toBeLessThanOrEqual(560);
    }
  });
}
