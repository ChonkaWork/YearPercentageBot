// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__towers` (?debug).
import { expect, type Browser, type Page } from '@playwright/test';
import type { TowersDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', pick: 'pick-screen', result: 'result-sheet', board: 'board',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'input-code', nameInput: 'input-name', charms: 'switch-charms',
  room: (code: string) => `room-${code}`, cell: (c: number) => `cell-${c}`, pick1: (id: string) => `btn-pick-${id}`,
  undo: 'btn-undo', charm: 'btn-charm', confirm: 'btn-confirm', again: 'btn-again', toTitle: 'btn-title', leave: 'btn-leave',
  botGreedy: 'btn-bot-greedy', botStrong: 'btn-bot-strong', hotseat: 'btn-hotseat', banner: 'net-banner',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__towers`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: TowersDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __towers: TowersDebug }).__towers;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('towers.name') === null) localStorage.setItem('towers.name', n); localStorage.setItem('towers.howto', '1'); } catch { /* no storage */ }
  }, name);
}

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = ''): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game))).toBeVisible();
  await page.waitForFunction(() => '__towers' in window);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room (optionally with charms), `b` joins it through the open-rooms list. Both end past the lobby. */
export async function seatTwo(browser: Browser, o: { names?: [string, string]; charms?: boolean; query?: string; base?: string } = {}): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const names = o.names ?? ['Оля', 'Андрій'];
  const query = o.query ?? 'debug';
  const pa = await openPhone(browser, names[0], query, o.base);
  const pb = await openPhone(browser, names[1], query, o.base);
  const { page: a } = pa;
  const { page: b } = pb;
  await expect(a.getByTestId(ID.create)).toBeEnabled();
  if (o.charms) await a.getByTestId(ID.charms).click();
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await b.getByTestId(ID.room(code)).click();
  await expect(a.getByTestId(o.charms ? ID.pick : ID.game)).toBeVisible();
  await expect(b.getByTestId(o.charms ? ID.pick : ID.game)).toBeVisible();
  return { a, b, code, close: async () => { await pa.close(); await pb.close(); } };
}

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const myTurn = (p: Page): Promise<boolean> => dbg(p, (api) => !!api.view()?.yourTurn);
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.seq);

/** A real tap on a cell: the page's own `cellPoint` gives the screen point, then a touch tap (or a mouse click on a non-touch page). */
export async function tapCell(page: Page, cell: number): Promise<void> {
  const pt = await dbg(page, (api, c) => api.scene.cellPoint(c), cell);
  expect(pt, `cell ${cell} is not on screen`).not.toBeNull();
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (touch) await page.touchscreen.tap(pt!.x, pt!.y);
  else await page.mouse.click(pt!.x, pt!.y);
}

/**
 * Plays both pages to `done` with `auto()`: whichever page has the turn makes one bot intent (pick and setup included).
 * `between` runs after every `every` intents (the reload and hub-restart tests hook in there). Resolves with the number of intents.
 */
export async function playBoth(a: Page, b: Page, opts: { every?: number; between?: (moves: number) => Promise<void>; level?: 'greedy' | 'strong' } = {}): Promise<number> {
  const pages = [a, b];
  let moves = 0;
  for (let guard = 0; guard < 800; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return moves;
    let moved = false;
    for (const page of pages) {
      if (!(await myTurn(page)) || (await phase(page)) === 'done') continue;
      const m = await dbg(page, (api, level) => api.auto(level), opts.level ?? 'greedy');
      if (m) { moves++; moved = true; }
      if (opts.between && opts.every && moves % opts.every === 0) await opts.between(moves);
    }
    if (!moved) await a.waitForTimeout(40);
    await expect.poll(async () => `${await seq(a)}/${await seq(b)}`, { timeout: 15_000 }).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}

/** Every visible tappable thing, as {testid or text, w, h} for the 44 px check. */
export async function tappables(page: Page): Promise<{ name: string; w: number; h: number }[]> {
  return page.evaluate(() => {
    const out: { name: string; w: number; h: number }[] = [];
    document.querySelectorAll<HTMLElement>('button, [role=button], input, a[href]').forEach((el) => {
      if (el.closest('.board2d')) return; // the flat board is sized by its grid
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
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
