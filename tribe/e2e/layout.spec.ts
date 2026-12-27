// Layout on a 360x640 phone (@small) and a Pixel 7 (@portrait), and at 360x560: no side scroll, tap targets of 44 px, no
// scroll on the game screen, the buttons of the result and of the reveal on the screen (PLAN 14.3).
import { expect, test, type Page } from '@playwright/test';
import { roleOf } from '../src/content/cards';
import { autoUntil, dbg, ID, noSideScroll, ready, skipReveal, startFromTitle, tooSmall } from './helpers';

const LONG = 'Щебетунка-Довга1';
const sizes = (tag: string) => (tag === '@small' ? [{ width: 360, height: 640 }, { width: 360, height: 560 }] : [{ width: 412, height: 839 }]);

async function check(page: Page, where: string, root?: string): Promise<void> {
  await noSideScroll(page);
  expect(await tooSmall(page, root), `${where}: smaller than 44x44`).toEqual([]);
}
// polled: a sheet slides up, a screen may still be moving
const onScreen = async (page: Page, id: string, where: string): Promise<void> => {
  await expect.poll(async () => { const b = await page.getByTestId(id).boundingBox(); return b ? b.y + b.height - page.viewportSize()!.height : Infinity; }, { message: `${where}: ${id} below the screen` }).toBeLessThanOrEqual(0.5);
};
/** Other specs leave rooms on the shared hub: the Title here is the one with no open game. */
const noOtherRooms = (page: Page): Promise<void> => page.routeWebSocket(/\/ws/, (ws) => {
  const hub = ws.connectToServer();
  hub.onMessage((m) => { const f = JSON.parse(String(m)) as { t: string; open?: unknown[] }; if (f.t === 'rooms') f.open = []; ws.send(JSON.stringify(f)); });
});
const noVScroll = async (page: Page, where: string): Promise<void> => {
  // polled: the screen is measured again a frame after the phone was turned or resized
  await expect.poll(() => page.getByTestId(ID.game).evaluate((s) => [document.documentElement.scrollHeight - innerHeight, s.scrollHeight - s.clientHeight].map((d) => Math.max(0, d - 1))), { message: `${where}: vertical scroll`, timeout: 2000 }).toEqual([0, 0]);
  await onScreen(page, 'action-bar', where);
};

for (const tag of ['@small', '@portrait']) {
  test(`title, how-to, lobby ${tag}`, async ({ page }) => {
    await page.addInitScript((n) => { localStorage.setItem('tribe.howto', '1'); localStorage.setItem('tribe.name', n); }, LONG);
    await noOtherRooms(page);
    for (const size of sizes(tag)) {
      await page.setViewportSize(size);
      await page.goto('/?debug');
      await expect(page.getByTestId(ID.create)).toBeEnabled();
      await onScreen(page, ID.create, 'title');
      await onScreen(page, 'btn-solo', 'title');
      await check(page, 'title');
      await page.getByTestId('btn-howto').click();
      for (let i = 0; i < 5; i++) {
        await check(page, `how-to ${i}`, '[data-testid=howto-sheet]');
        await onScreen(page, 'howto-next', 'how-to');
        if (i < 4) await page.getByTestId('howto-next').click();
      }
      await page.getByTestId('howto-sheet-close').click();
      await expect(page.getByTestId('howto-sheet')).toHaveCount(0);
      await page.waitForTimeout(150);   // the sheet gives its history entry back: navigate after that
    }
    await page.getByTestId(ID.create).click();
    await expect(page.getByTestId(ID.lobby)).toBeVisible();
    for (const size of sizes(tag)) { await page.setViewportSize(size); await check(page, 'lobby'); }
    await page.getByTestId('btn-leave').click();
  });

  test(`reveal and result ${tag}`, async ({ page }) => {
    await page.addInitScript((n) => { localStorage.setItem('tribe.howto', '1'); localStorage.setItem('tribe.name', n); }, LONG);
    await startFromTitle(page, 'greedy');
    await dbg(page, (api) => api.autoPlay('greedy'));
    for (const size of sizes(tag)) {
      await page.setViewportSize(size);
      await expect(page.getByTestId('reveal-screen')).toBeVisible();
      await onScreen(page, ID.skip, 'reveal');
      await check(page, 'reveal');
    }
    await skipReveal(page);
    for (const size of sizes(tag)) {
      await page.setViewportSize(size);
      await onScreen(page, ID.toTitle, 'result');
      await check(page, 'result');
    }
  });

  test(`game, a pick, every sheet, the last round ${tag}`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tribe.howto', '1'));
    await startFromTitle(page, 'greedy', 'debug&botdelay=0&seed=5');
    await ready(page);
    await dbg(page, (api) => api.ui.motion(false));
    for (const size of sizes(tag)) {
      await page.setViewportSize(size);
      await check(page, 'game idle');
      await noVScroll(page, 'idle');
      const v = (await dbg(page, (api) => api.view()!))!;
      await page.getByTestId('row').getByTestId(`card-${v.row.find((c) => roleOf(c) !== null)!}`).click();
      await check(page, 'picked');
      await noVScroll(page, 'picked');
      await page.getByTestId('btn-undo').click();
      for (const [what, id] of [['opp', 'opp-sheet'], ['home', 'home-sheet'], ['log', 'log-sheet'], ['score', 'score-sheet'], ['howto', 'howto-sheet']] as const) {
        await dbg(page, (api, w) => api.ui.open(w), what);
        await expect(page.getByTestId(id)).toBeVisible();
        await check(page, id, `[data-testid=${id}]`);
        await dbg(page, (api) => api.ui.open(null));
      }
    }
    await autoUntil(page, (v) => v.lastRound);
    await check(page, 'last round');
    await noVScroll(page, 'last round');
  });
}
