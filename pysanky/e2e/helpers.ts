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
