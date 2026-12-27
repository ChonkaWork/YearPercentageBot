// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__museum` (?debug).
import { spawn, type ChildProcess } from 'node:child_process';
import { expect, type Browser, type Page } from '@playwright/test';
import type { MuseumDebug } from '../src/game/debugApi';
import type { Level } from '../src/shared/types';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', setup: 'setup-screen', intro: 'intro-screen', table: 'table-screen', result: 'result-screen',
  create: 'btn-create', roomCode: 'room-code', resume: 'btn-resume', room: (code: string) => `room-${code}`,
  ready: 'btn-ready', start: 'btn-start', again: 'btn-again', banner: 'net-banner',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__museum`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: MuseumDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __museum: MuseumDebug }).__museum;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('museum.name') === null) localStorage.setItem('museum.name', n); } catch { /* no storage */ }
  }, name);
}
export const ready = async (page: Page): Promise<void> => { await page.waitForFunction(() => '__museum' in window); };

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = '', viewport = { width: 390, height: 780 }): Promise<{ page: Page; errors: string[]; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await ready(page);
  return { page, errors, close: () => context.close() };
}

/** Two phones; `a` creates the room, `b` joins it through the open-rooms list. Both end in the setup. */
export async function seatTwo(browser: Browser, opts: { names?: [string, string]; base?: string; viewport?: { width: number; height: number } } = {}) {
  const names = opts.names ?? ['Оля', 'Андрій'];
  const pa = await openPhone(browser, names[0], 'debug', opts.base ?? '', opts.viewport);
  const pb = await openPhone(browser, names[1], 'debug', opts.base ?? '', opts.viewport);
  const a = pa.page;
  const b = pb.page;
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await b.getByTestId(ID.room(code)).click();
  for (const p of [a, b]) await expect(p.getByTestId(ID.setup)).toBeVisible();
  return { a, b, code, errors: [pa.errors, pb.errors], close: async () => { await pa.close(); await pb.close(); } };
}

export const view = (p: Page) => dbg(p, (api) => api.view());
export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const seq = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.seq);

/** Setup → intro by real taps (`level` is tapped first). Both stand on the intro. */
export async function intoIntro(a: Page, b: Page, level?: Level): Promise<void> {
  if (level) {
    await a.getByTestId(`level-${level}`).click();
    for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.view()?.setup.level)).toBe(level);
  }
  await a.getByTestId(ID.ready).click();
  await b.getByTestId(ID.ready).click();
  for (const p of [a, b]) await expect(p.getByTestId(ID.intro)).toBeVisible();
}

/** Both seats online and seen by each other. The phone that is back first hears about the other a moment later. */
export async function bothBack(a: Page, b: Page): Promise<void> {
  for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.state().link === 'online' && api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
}

/** `n` decisions, one at a time, by whichever page is on turn; both pages show each one before the next. */
export async function playBoth(a: Page, b: Page, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    const before = await seq(a);
    const onTurn = (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
    expect(await dbg(onTurn, (api) => api.auto())).not.toBeNull();
    await expect.poll(async () => { const [x, y] = [await seq(a), await seq(b)]; return x === y && x !== before; }).toBe(true);
  }
}

/** A hub of the test's own, so that it can be stopped and started again on the same data dir. */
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
