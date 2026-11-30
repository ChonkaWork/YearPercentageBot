// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__pysanky` (?debug).
import { expect, type Browser, type Page } from '@playwright/test';
import type { PysankyDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input',
  room: (code: string) => `room-${code}`, card: (id: string) => `card-${id}`, slot: (tier: number, i: number) => `slot-${tier}-${i}`,
  bank: (colour: string) => `bank-${colour}`, deck: (tier: number) => `deck-${tier}`,
  take: 'btn-take', clear: 'btn-clear', pass: 'btn-pass', buy: 'btn-buy', reserve: 'btn-reserve', draw: 'btn-draw', discard: 'btn-discard',
  again: 'btn-again', toTitle: 'btn-title', banner: 'net-banner',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__pysanky`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: PysankyDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __pysanky: PysankyDebug }).__pysanky;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('pysanky.name') === null) localStorage.setItem('pysanky.name', n); localStorage.setItem('pysanky.howto', '1'); localStorage.setItem('pysanky.peek', '1'); } catch { /* no storage */ }
  }, name);
}

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = ''): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game))).toBeVisible();
  await page.waitForFunction(() => '__pysanky' in window);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room, `b` joins it through the open-rooms list. Both end in the game. */
export async function seatTwo(browser: Browser, names: [string, string] = ['Оля', 'Андрій'], base = ''): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const pa = await openPhone(browser, names[0], 'debug', base);
  const pb = await openPhone(browser, names[1], 'debug', base);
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
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.seq);

/**
 * Plays both pages to `done` with `auto()`: whichever page has the turn makes one bot move. `between` runs after every
 * `every` moves (the reload and hub-restart tests hook in there). Resolves with the number of moves.
 */
export async function playBoth(a: Page, b: Page, opts: { every?: number; between?: (moves: number) => Promise<void>; level?: 'greedy' | 'strong' } = {}): Promise<number> {
  const pages = [a, b];
  let moves = 0;
  for (let guard = 0; guard < 800; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return moves;
    let moved = false;
    for (const page of pages) {
      if (!(await myTurn(page)) || (await phase(page)) !== 'play') continue;
      const m = await dbg(page, (api, level) => api.auto(level), opts.level ?? 'greedy');
      if (m) { moves++; moved = true; }
      if (opts.between && opts.every && moves % opts.every === 0) await opts.between(moves);
    }
    if (!moved) await a.waitForTimeout(40);
    await expect.poll(async () => `${await seq(a)}/${await seq(b)}`, { timeout: 15_000 }).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}

// ---------- WS-B additions ----------

/** The reveal plays once per game and device; jump to the final table (`btn-again` is on it). */
export async function skipReveal(page: Page): Promise<void> {
  await expect(page.getByTestId(ID.result)).toBeVisible();
  const again = page.getByTestId(ID.again);
  if (!(await again.isVisible())) {
    await page.getByTestId('btn-skip').click();
  }
  await expect(again).toBeVisible();
}

/** Both players tap «Ще один ярмарок» (after `skipReveal`) and the next game starts. */
export async function rematch(a: Page, b: Page): Promise<void> {
  await skipReveal(a);
  await skipReveal(b);
  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toBeDisabled();
  await b.getByTestId(ID.again).click();
}

/** Taps the dye jars of a take (twice the same colour is a pair) and the «Взяти» button. */
export async function tapTake(page: Page, colors: string[]): Promise<void> {
  for (const c of colors) await page.getByTestId(ID.bank(c)).click();
  await page.getByTestId(ID.take).click();
}

/** A card on the table: taps it, reads the sheet, the button decides (`buy` or `reserve`). */
export async function tapCardAction(page: Page, card: string, action: 'buy' | 'reserve'): Promise<void> {
  await page.getByTestId(ID.card(card)).first().click();
  await expect(page.getByTestId('card-sheet')).toBeVisible();
  await page.getByTestId(action === 'buy' ? ID.buy : ID.reserve).click();
  await expect(page.getByTestId('card-sheet')).toBeHidden();
}

/** Every visible tappable thing, as {testid or text, w, h} for the 44 px check. */
export async function tappables(page: Page): Promise<{ name: string; w: number; h: number }[]> {
  return page.evaluate(() => {
    const out: { name: string; w: number; h: number }[] = [];
    document.querySelectorAll<HTMLElement>('button, [role=button], input, a[href]').forEach((el) => {
      if (el.closest('.card, .deck')) return; // cards and stacks are sized by the table's grid, not by the 44 px rule (docs/PLAN.md 3.3)
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      // hidden behind a scrolled container: the visible part is what counts, so only measure what is on screen at all
      if (r.bottom < 0 || r.top > innerHeight) return;
      out.push({ name: el.getAttribute('data-testid') || el.textContent?.trim().slice(0, 24) || el.tagName, w: Math.round(r.width), h: Math.round(r.height) });
    });
    return out;
  });
}

export async function noSideScroll(page: Page): Promise<void> {
  const [sw, iw] = await page.evaluate(() => [Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), innerWidth]);
  expect(sw, `scrollWidth ${sw} > innerWidth ${iw}`).toBeLessThanOrEqual(iw);
}

export async function bigEnough(page: Page): Promise<void> {
  const small = (await tappables(page)).filter((t) => t.w < 44 || t.h < 44);
  expect(small, `smaller than 44x44: ${JSON.stringify(small)}`).toEqual([]);
}
