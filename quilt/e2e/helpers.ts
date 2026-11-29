// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__quilt` (?debug).
import { expect, type Browser, type Page } from '@playwright/test';
import type { QuiltDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input',
  room: (code: string) => `room-${code}`, card: (id: string) => `card-${id}`, cell: (x: number, y: number) => `cell-${x}-${y}`,
  pass: 'btn-pass', rotate: 'btn-rotate', flip: 'btn-flip', cancel: 'btn-cancel', sew: 'btn-sew', again: 'btn-again', banner: 'net-banner',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__quilt`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: QuiltDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __quilt: QuiltDebug }).__quilt;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('quilt.name') === null) localStorage.setItem('quilt.name', n); localStorage.setItem('quilt.howto', '1'); } catch { /* no storage */ }
  }, name);
}

export async function openPhone(browser: Browser, name: string, query = 'debug'): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`/?${query}`);
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForFunction(() => '__quilt' in window);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room, `b` joins it through the open-rooms list. Both end in the game. */
export async function seatTwo(browser: Browser, names: [string, string] = ['Оля', 'Андрій']): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const pa = await openPhone(browser, names[0]);
  const pb = await openPhone(browser, names[1]);
  const { page: a } = pa;
  const { page: b } = pb;
  await expect(a.getByTestId(ID.create)).toBeEnabled();
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await b.getByTestId(ID.room(code)).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  return { a, b, code, close: async () => { await pa.close(); await pb.close(); } };
}

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const myTurn = (p: Page): Promise<boolean> => dbg(p, (api) => !!api.view()?.yourTurn);
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.last?.seq);

/** Taps a cell of my quilt (the transparent cell rects of the game screen). */
export async function tapCell(page: Page, x: number, y: number): Promise<void> {
  await page.getByTestId(ID.cell(x, y)).click();
}

/** One buy by real taps: the first takeable card, a tap on a cell, a rotation, «Пришити». Returns the piece id. */
export async function tapOneBuy(page: Page): Promise<string> {
  const piece = await dbg(page, (api) => api.view()!.offers.find((o) => o.affordable && o.fits)?.piece ?? null);
  expect(piece, 'a card that can be taken').not.toBeNull();
  const before = await dbg(page, (api) => api.view()!.players[api.view()!.you].placed.length);
  await page.getByTestId(ID.card(piece!)).click();
  await expect(page.getByTestId('preview')).toBeVisible();
  await tapCell(page, 4, 4);
  await page.getByTestId(ID.rotate).click();
  if (await page.getByTestId(ID.sew).isDisabled()) {
    // the spot is illegal: back to the circle and take the first legal spot
    await page.getByTestId(ID.cancel).click();
    await page.getByTestId(ID.card(piece!)).click();
  }
  await page.getByTestId(ID.sew).click();
  await expect.poll(() => dbg(page, (api) => api.view()!.players[api.view()!.you].placed.length)).toBe(before + 1);
  return piece!;
}

/** Plays both pages to `done`: the first `taps` buys of each page by real taps, the rest with `auto()`. */
export async function playBoth(a: Page, b: Page, taps = 0): Promise<void> {
  const left = [taps, taps];
  const pages = [a, b];
  for (let guard = 0; guard < 400; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return;
    for (const i of [0, 1]) {
      const page = pages[i];
      if (!(await myTurn(page)) || (await phase(page)) !== 'play') continue;
      const pend = await dbg(page, (api) => api.view()!.pending);
      const canBuy = await dbg(page, (api) => api.view()!.offers.some((o) => o.affordable && o.fits));
      if (left[i] > 0 && pend === 0 && canBuy) { left[i]--; await tapOneBuy(page); } else await dbg(page, (api) => api.auto('greedy'));
    }
    await expect.poll(async () => `${await seq(a)}/${await seq(b)}`).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}
