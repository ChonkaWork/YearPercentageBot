// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__kahli` (?debug).
import { spawn, type ChildProcess } from 'node:child_process';
import { expect, type Browser, type Page } from '@playwright/test';
import type { KahliDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input',
  room: (code: string) => `room-${code}`,
  tray: (i: number) => `tray-${i}`, trayGroup: (i: number, kind: string) => `tray-${i}-${kind}`, centerGroup: (kind: string) => `center-${kind}`,
  shelf: (i: number) => `shelf-${i}`, cell: (r: number, c: number) => `cell-${r}-${c}`,
  confirm: 'btn-confirm', undo: 'btn-undo', again: 'btn-again', toTitle: 'btn-title', banner: 'net-banner', skip: 'btn-skip',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__kahli`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: KahliDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __kahli: KahliDebug }).__kahli;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('kahli.name') === null) localStorage.setItem('kahli.name', n); localStorage.setItem('kahli.howto', '1'); } catch { /* no storage */ }
  }, name);
}

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = '', viewport = { width: 412, height: 915 }): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game))).toBeVisible();
  await page.waitForFunction(() => '__kahli' in window);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room (on the free stove when `free`), `b` joins it through the open-rooms list. Both end in the game. */
export async function seatTwo(browser: Browser, opts: { names?: [string, string]; base?: string; free?: boolean; viewport?: { width: number; height: number } } = {}): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const names = opts.names ?? ['Оля', 'Андрій'];
  const base = opts.base ?? '';
  const pa = await openPhone(browser, names[0], 'debug', base, opts.viewport);
  const pb = await openPhone(browser, names[1], 'debug', base, opts.viewport);
  const { page: a } = pa;
  const { page: b } = pb;
  await expect(a.getByTestId(ID.create)).toBeEnabled();
  if (opts.free) await a.getByTestId('setup-free').click(); else await a.getByTestId('setup-painted').click();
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
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.seq);
/** A pick on my turn, or a column to choose (free stove, wall phase). */
export const mustAct = (p: Page): Promise<boolean> =>
  dbg(p, (api) => { const v = api.view(); return !!v && ((v.phase === 'draft' && v.yourTurn) || (v.phase === 'wall' && v.toPlace[v.you] !== null)); });

/**
 * Plays both pages to `done` with `auto()`: whichever page must act makes one bot move. `between` runs after every
 * `every` moves (the reload and hub-restart tests hook in there). Resolves with the number of moves.
 */
export async function playBoth(a: Page, b: Page, opts: { every?: number; between?: (moves: number) => Promise<void>; level?: 'greedy' | 'strong' } = {}): Promise<number> {
  const pages = [a, b];
  let moves = 0;
  for (let guard = 0; guard < 1200; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return moves;
    let moved = false;
    for (const page of pages) {
      if (!(await mustAct(page))) continue;
      const m = await dbg(page, (api, level) => api.auto(level), opts.level ?? 'greedy');
      if (m) { moves++; moved = true; if (opts.between && opts.every && moves % opts.every === 0) await opts.between(moves); }
    }
    if (!moved) await a.waitForTimeout(40);
    await expect.poll(async () => `${await seq(a)}/${await seq(b)}`, { timeout: 15_000 }).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}

/** The reveal plays once per game and device; jump to the final table (`btn-again` is on it). WS-B owns `btn-skip`. */
export async function skipReveal(page: Page): Promise<void> {
  await expect(page.getByTestId(ID.result)).toBeVisible();
  const again = page.getByTestId(ID.again);
  if (!(await again.isVisible())) await page.getByTestId(ID.skip).click();
  await expect(again).toBeVisible();
}

/** Both players tap «Ще одну партію» (after `skipReveal`) and the next game starts. */
export async function rematch(a: Page, b: Page): Promise<void> {
  await skipReveal(a);
  await skipReveal(b);
  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toBeDisabled();
  await b.getByTestId(ID.again).click();
}

/** A hub of the test's own, so that it can be stopped and started again on the same data dir (reconnect tests). */
export interface OwnHub { base: string; port: number; stop(): Promise<void> }
export async function startOwnHub(o: { port: number; data: string; seed?: number }): Promise<OwnHub> {
  const args = ['tsx', 'server/hub.ts', '--port', String(o.port), '--host', '127.0.0.1', '--no-qr', '--data', o.data, '--dist', 'dist'];
  if (o.seed !== undefined) args.push('--seed', String(o.seed));
  const child: ChildProcess = spawn('npx', args, { stdio: 'ignore', shell: process.platform === 'win32', detached: process.platform !== 'win32' });
  const base = `http://127.0.0.1:${o.port}`;
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/healthz`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  return {
    base, port: o.port,
    stop: () => new Promise<void>((done) => {
      child.once('exit', () => done());
      // tsx runs the hub as a child of npx: ask the process group to stop where there is one
      try { if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGTERM'); else child.kill(); } catch { done(); }
      setTimeout(done, 3000);
    }),
  };
}

/** Every visible tappable thing, as {testid or text, w, h} for the 44 px check. Tray groups are the one exception (32 px, docs/PLAN.md 3.3). */
export async function tappables(page: Page): Promise<{ name: string; w: number; h: number }[]> {
  return page.evaluate(() => {
    const out: { name: string; w: number; h: number }[] = [];
    document.querySelectorAll<HTMLElement>('button, [role=button], input, a[href]').forEach((el) => {
      const id = el.getAttribute('data-testid') ?? '';
      if (/^tray-\d+-/.test(id)) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.bottom < 0 || r.top > innerHeight) return;
      out.push({ name: id || el.textContent?.trim().slice(0, 24) || el.tagName, w: Math.round(r.width), h: Math.round(r.height) });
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

/** A single local game started from the Title by tap (so that it is saved and the Title can resume it). */
export async function startLocalFromTitle(page: Page, kind: 'greedy' | 'strong' | 'hotseat', o: { free?: boolean; query?: string } = {}): Promise<void> {
  await prime(page);
  await page.goto(`/?${o.query ?? 'debug&botdelay=0&seed=5'}`);
  await page.waitForFunction(() => '__kahli' in window);
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.getByTestId(o.free ? 'setup-free' : 'setup-painted').click();
  await page.getByTestId(kind === 'hotseat' ? 'btn-hotseat' : `btn-bot-${kind}`).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
}

/** Makes one bot move with `auto()` until `stop(view)` is true; fails after `max` moves. */
export async function autoUntil(page: Page, stop: string, max = 600): Promise<void> {
  for (let i = 0; i < max; i++) {
    const hit = await dbg(page, (api, src) => { const v = api.view(); return !!v && (new Function('v', `return (${src})(v)`)(v) as boolean); }, stop);
    if (hit) return;
    const m = await dbg(page, (api) => api.auto('greedy'));
    if (!m) await page.waitForTimeout(40);
  }
  throw new Error('condition not reached: ' + stop);
}

/** Real taps for the first legal pick of this page: a tray group, then its shelf (or the floor). Returns the intent. */
export async function tapPick(page: Page, want: (i: { from: number | 'center'; color: string; to: number | 'floor' }) => boolean = () => true): Promise<{ from: number | 'center'; color: string; to: number | 'floor' } | null> {
  const legal = await dbg(page, (api) => api.legal());
  const m = legal.find((i) => i.t === 'pick' && want(i as never)) as { from: number | 'center'; color: string; to: number | 'floor' } | undefined;
  if (!m) return null;
  await page.getByTestId(m.from === 'center' ? ID.centerGroup(m.color) : ID.trayGroup(m.from, m.color)).tap();
  await page.getByTestId(m.to === 'floor' ? 'floor' : ID.shelf(m.to)).tap();
  return m;
}
