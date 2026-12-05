// Layout on small phones (360x640 and a Pixel 7): no sideways scroll, 44 px targets, and at 360x560 the game screen fits without scrolling.
import { expect, test, type Page } from '@playwright/test';
import { bothPick, openSized, setupByTaps, whoHasTheTurn } from './flows';
import { dbg, ID, noSideScroll, playBoth, tapCell, tappables } from './helpers';

// the 25 `cell-<c>` buttons of the 3D board are a screen-reader overlay, clipped to a few pixels: not touch targets
const bigEnough = async (p: Page): Promise<void> => {
  const small = (await tappables(p)).filter((t) => !/^cell-\d+$/.test(t.name) && (t.w < 44 || t.h < 44));
  expect(small, `smaller than 44x44: ${JSON.stringify(small)}`).toEqual([]);
};
const ok = async (p: Page): Promise<void> => { await noSideScroll(p); await bigEnough(p); };

async function gameFits(p: Page, h: number): Promise<void> {
  const r = await p.evaluate(() => {
    const g = document.querySelector<HTMLElement>('[data-testid=game-screen]')!;
    const area = document.querySelector<HTMLElement>('[data-testid=board-area]')!.getBoundingClientRect();
    const c = document.querySelector<HTMLElement>('[data-testid=btn-confirm]')?.getBoundingClientRect();
    return { sh: g.scrollHeight, ch: g.clientHeight, doc: document.documentElement.scrollHeight, ih: innerHeight, w: area.width, h: area.height, c: c ? { top: c.top, bottom: c.bottom } : null };
  });
  expect(r.sh, 'game screen scrolls').toBeLessThanOrEqual(r.ch);
  expect(r.doc, 'page scrolls').toBeLessThanOrEqual(r.ih);
  expect(r.w).toBeGreaterThanOrEqual(h === 560 ? 360 : 359);
  expect(r.h, 'board height').toBeGreaterThanOrEqual(h === 560 ? 380 : 380);
  if (r.c) { expect(r.c.top).toBeGreaterThanOrEqual(0); expect(r.c.bottom).toBeLessThanOrEqual(r.ih); }
}

test('screens at the phone size: title, lobby, pick, game, every sheet, result @small @portrait', async ({ browser }, info) => {
  const pa = await openSized(browser, info, 'Оля');
  const pb = await openSized(browser, info, 'Андрій');
  const { page: a } = pa;
  const { page: b } = pb;
  try {
    await ok(a);                                                        // the title
    await a.getByTestId('btn-howto').click();
    await expect(a.getByTestId('howto-sheet')).toBeVisible();
    await ok(a);
    await a.getByTestId('howto-sheet-close').click();
    await a.getByTestId(ID.charms).click();
    await a.getByTestId(ID.create).click();
    await expect(a.getByTestId(ID.lobby)).toBeVisible();
    await ok(a);                                                        // the lobby
    await ok(b);                                                        // the title with an open room
    const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
    await expect(b.getByTestId(ID.room(code))).toBeVisible();
    await b.getByTestId(ID.room(code)).click();
    await expect(a.getByTestId(ID.pick)).toBeVisible();
    await ok(a); await ok(b);                                           // the pick screen, closed and open
    const first = (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
    const id = await dbg(first, (api) => api.view()!.offer[0]);
    await first.getByTestId(`card-${id}`).locator('button').first().click();
    await ok(first);
    await bothPick(a, b);
    await setupByTaps(a, b);
    // the game on both phones; the one with the turn composes
    const m = await whoHasTheTurn(a, b);
    const other = m === a ? b : a;
    await ok(m); await ok(other);                                       // idle and their turn
    await gameFits(m, info.project.use.viewport!.height);
    await dbg(m, (api) => { const v = api.view()!; const s = api.turn.options().next.find((x) => x.k === 'move' && !x.charm)!; api.turn.tap(v.witches[v.you][s.w]); api.turn.tap(s.c); });
    await ok(m);                                                        // composing
    await dbg(m, (api) => api.turn.undo());
    await dbg(m, (api) => api.turn.undo());
    for (const [btn, sheet, close] of [['btn-log', 'log-sheet', 'log-sheet-close'], ['chip-charm-0', 'charm-sheet', 'charm-sheet-close'], ['btn-menu', 'menu-sheet', 'menu-sheet-close']] as const) {
      await m.getByTestId(btn).click();
      await expect(m.getByTestId(sheet)).toBeVisible();
      await ok(m);
      await m.getByTestId(close).click();
      await expect(m.getByTestId(sheet)).toBeHidden();
    }
    await m.getByTestId('btn-view-top').click();
    await ok(m);
    // a short viewport: 360x560 (Chrome with the address bar); the game screen must fit
    await m.setViewportSize({ width: 360, height: 560 });
    await m.waitForTimeout(300);
    await ok(m);
    await gameFits(m, 560);
    await other.setViewportSize({ width: 360, height: 560 });
    await other.waitForTimeout(300);
    await gameFits(other, 560);
    await m.setViewportSize(info.project.use.viewport!);
    // the result sheet
    await playBoth(a, b);
    await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
    await ok(a); await ok(b);
    await a.getByTestId('btn-show-board').click();
    await ok(a);
  } finally { await pa.close(); await pb.close(); }
});

test('the game screen without charms at 360x560 fits (hot seat) @small', async ({ browser }, info) => {
  const { page, close } = await openSized(browser, info, 'Оля', 'debug&hotseat', '', { width: 360, height: 560 });
  try {
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await ok(page);
    await gameFits(page, 560);
    await tapCell(page, 6);
    await ok(page);
  } finally { await close(); }
});
