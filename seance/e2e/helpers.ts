// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__seance` (?debug).
import { expect, type Browser, type Page } from '@playwright/test';
import type { SeanceDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input',
  room: (code: string) => `room-${code}`, memory: (i: number) => `memory-${i}`, dream: (n: number) => `dream-${n}`,
  again: 'btn-again', toTitle: 'btn-title', banner: 'net-banner', roleGo: 'btn-role-go', skip: 'btn-skip',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__seance`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: SeanceDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __seance: SeanceDebug }).__seance;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('seance.name') === null) localStorage.setItem('seance.name', n); localStorage.setItem('seance.howto', '1'); } catch { /* no storage */ }
  }, name);
}

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = ''): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game))).toBeVisible();
  await page.waitForFunction(() => '__seance' in window);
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

/** The two pages by role: `ghost` has `view().role === 'ghost'`. */
export async function roles(a: Page, b: Page): Promise<{ ghost: Page; medium: Page }> {
  const role = await dbg(a, (api) => api.view()?.role);
  return role === 'ghost' ? { ghost: a, medium: b } : { ghost: b, medium: a };
}

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const myTurn = (p: Page): Promise<boolean> => dbg(p, (api) => !!api.view()?.yourTurn);
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.seq);

/**
 * Plays both pages to `done` with `auto()`: whichever page has the turn makes one move. `between` runs after every
 * `every` moves (the reload and hub-restart tests hook in there). Resolves with the number of moves.
 */
export async function playBoth(a: Page, b: Page, opts: { every?: number; between?: (moves: number) => Promise<void> } = {}): Promise<number> {
  const pages = [a, b];
  let moves = 0;
  for (let guard = 0; guard < 800; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return moves;
    let moved = false;
    for (const page of pages) {
      if (!(await myTurn(page)) || (await phase(page)) === 'done') continue;
      const m = await dbg(page, (api) => api.auto());
      if (m) { moves++; moved = true; }
      if (opts.between && opts.every && moves % opts.every === 0) await opts.between(moves);
    }
    if (!moved) await a.waitForTimeout(40);
    await expect.poll(async () => `${await seq(a)}/${await seq(b)}`, { timeout: 15_000 }).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}

// ---------- WS-B additions go below ----------

/** Every visible tappable thing, as {testid or text, w, h} for the 44 px check. */
export async function tappables(page: Page): Promise<{ name: string; w: number; h: number }[]> {
  return page.evaluate(() => {
    const out: { name: string; w: number; h: number }[] = [];
    document.querySelectorAll<HTMLElement>('button, [role=button], input, a[href]').forEach((el) => {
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
