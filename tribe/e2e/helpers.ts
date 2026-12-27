// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__tribe` (?debug).
import { spawn, type ChildProcess } from 'node:child_process';
import { expect, type Browser, type Page } from '@playwright/test';
import type { TribeDebug } from '../src/game/debugApi';
import type { GameView } from '../src/shared/types';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input', resume: 'btn-resume',
  room: (code: string) => `room-${code}`,
  again: 'btn-again', toTitle: 'btn-title', banner: 'net-banner', skip: 'btn-skip',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__tribe`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: TribeDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __tribe: TribeDebug }).__tribe;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('tribe.name') === null) localStorage.setItem('tribe.name', n); localStorage.setItem('tribe.howto', '1'); } catch { /* no storage */ }
  }, name);
}

export const ready = async (page: Page): Promise<void> => { await page.waitForFunction(() => '__tribe' in window); };

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = '', viewport = { width: 412, height: 839 }): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game))).toBeVisible();
  await ready(page);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room, `b` joins it through the open-rooms list. Both end in the game. */
export async function seatTwo(browser: Browser, opts: { names?: [string, string]; base?: string; viewport?: { width: number; height: number } } = {}): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const names = opts.names ?? ['Оля', 'Андрій'];
  const pa = await openPhone(browser, names[0], 'debug', opts.base ?? '', opts.viewport);
  const pb = await openPhone(browser, names[1], 'debug', opts.base ?? '', opts.viewport);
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

export const view = (p: Page) => dbg(p, (api) => api.view());
export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.seq);
export const mustAct = (p: Page): Promise<boolean> =>
  dbg(p, (api) => { const v = api.view(); return !!v && v.phase === 'play' && v.yourTurn; });

/** Both seats online and seen by each other. The phone that is back first hears about the other a moment later. */
export async function bothBack(a: Page, b: Page): Promise<void> {
  for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.state().link === 'online' && api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
}

/**
 * Plays both pages to `done` with `auto()`: whichever page is on turn makes one bot decision (a look counts as one).
 * `between` runs after every decision (the reload and hub-restart tests hook in there). Resolves with their number.
 */
export async function playBoth(a: Page, b: Page, opts: { between?: (moves: number) => Promise<void>; level?: 'greedy' | 'strong' } = {}): Promise<number> {
  let moves = 0;
  for (let guard = 0; guard < 1200; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return moves;
    let moved = false;
    for (const page of [a, b]) {
      if (!(await mustAct(page))) continue;
      const m = await dbg(page, (api, level) => api.auto(level), opts.level ?? 'greedy');
      if (!m) continue;
      moves++;
      moved = true;
      await expect.poll(async () => `${await seq(a)}/${await seq(b)}`, { timeout: 15_000 }).toMatch(/^(\d+)\/\1$/);
      await opts.between?.(moves);
    }
    if (!moved) await a.waitForTimeout(40);
  }
  throw new Error('the game did not finish');
}

/** A hub of the test's own, so that it can be stopped and started again on the same data dir (reconnect tests). */
export interface OwnHub { base: string; port: number; stop(): Promise<void> }
export async function startOwnHub(o: { port: number; data: string; seed?: number }): Promise<OwnHub> {
  const args = ['--import', 'tsx', 'server/hub.ts', '--port', String(o.port), '--host', '127.0.0.1', '--no-qr', '--data', o.data, '--dist', 'dist'];
  if (o.seed !== undefined) args.push('--seed', String(o.seed));
  // node itself, no npx in between: the one process is the hub
  const child: ChildProcess = spawn(process.execPath, args, { stdio: 'ignore' });
  const base = `http://127.0.0.1:${o.port}`;
  const gone = new Promise<void>((done) => child.once('exit', () => done()));
  const stop = async (): Promise<void> => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await gone;
  };
  for (let i = 0; i < 200; i++) {
    if (child.exitCode !== null) throw new Error(`the hub on ${o.port} exited with ${child.exitCode}`);
    try { if ((await fetch(`${base}/healthz`)).ok) return { base, port: o.port, stop }; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  await stop();
  throw new Error(`no hub on ${o.port}`);
}

/** The reveal plays once per game and device; jump to the table of the result (`btn-again` is on it). */
export async function skipReveal(page: Page): Promise<void> {
  await expect(page.getByTestId(ID.result)).toBeVisible();
  const again = page.getByTestId(ID.again);
  if (!(await again.isVisible())) await page.getByTestId(ID.skip).click();
  await expect(again).toBeVisible();
}

/** A phone of its own size with touch, on any address. */
export async function touchPage(browser: Browser, viewport = { width: 360, height: 640 }, opts: { name?: string; howto?: boolean; reducedMotion?: 'reduce' } = {}): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, reducedMotion: opts.reducedMotion });
  const page = await context.newPage();
  if (!opts.howto) await prime(page, opts.name ?? 'Оля');
  return { page, close: () => context.close() };
}

/** A local game started from the Title by tap, so that it is saved and the Title can resume it. */
export async function startFromTitle(page: Page, kind: 'greedy' | 'strong' | 'hotseat', query = 'debug&botdelay=0&seed=5'): Promise<void> {
  await page.goto(`/?${query}`);
  await ready(page);
  await page.getByTestId(kind === 'hotseat' ? 'btn-hotseat' : `btn-bot-${kind}`).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
}

/** One bot move at a time until `stop` holds for the view (checked on my turn only); fails after `max` moves. */
export async function autoUntil(page: Page, stop: (v: GameView) => boolean, max = 300): Promise<GameView> {
  for (let i = 0; i < max; i++) {
    const v = await view(page);
    if (v?.phase === 'done') break;
    if (v?.phase === 'play' && v.yourTurn) {
      if (stop(v)) return v;
      await dbg(page, (api) => api.auto('greedy'));
    } else await page.waitForTimeout(40);
  }
  throw new Error('the situation did not come up');
}

/** Every visible tappable thing with its size, for the 44 px check. */
export async function tooSmall(page: Page, root = 'body'): Promise<{ name: string; w: number; h: number }[]> {
  return page.evaluate((sel) => {
    const out: { name: string; w: number; h: number }[] = [];
    document.querySelectorAll<HTMLElement>(`${sel} button, ${sel} [role=button], ${sel} input`).forEach((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.visibility === 'hidden' || r.width === 0 || r.height === 0) return;
      // half a pixel of rounding is not a small button
      if (r.width < 43.5 || r.height < 43.5) out.push({ name: el.getAttribute('data-testid') ?? el.textContent?.trim().slice(0, 24) ?? el.tagName, w: r.width, h: r.height });
    });
    return out;
  }, root);
}

export async function noSideScroll(page: Page): Promise<void> {
  const [sw, iw] = await page.evaluate(() => [Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, ...Array.from(document.querySelectorAll('.screen, .sheet-body, .howto-scroll'), (e) => e.scrollWidth - e.clientWidth + innerWidth)), innerWidth]);
  expect(sw, `scrollWidth ${sw} > ${iw}`).toBeLessThanOrEqual(iw!);
}
