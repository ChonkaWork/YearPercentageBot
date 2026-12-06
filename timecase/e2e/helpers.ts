// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__timecase` (?debug).
// Run with a system Chrome when Playwright's own browsers are not installed: `E2E_CHROME=/usr/bin/google-chrome npm run test:e2e`.
import { expect, type Browser, type Page } from '@playwright/test';
import type { TimecaseDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', brief: 'brief-screen', game: 'game-screen', final: 'final-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input', room: (code: string) => `room-${code}`,
  swap: 'btn-swap', ready: 'btn-ready', lock: 'btn-lock', again: 'btn-again', toTitle: 'btn-to-title', banner: 'net-banner',
  tab: (t: 'scene' | 'clock' | 'papers' | 'notebook') => `tab-${t}`, part: (p: string) => `part-${p}`, clockTime: 'clock-time',
  soloStrip: 'solo-strip', soloSwitch: 'btn-solo-switch',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__timecase`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: TimecaseDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __timecase: TimecaseDebug }).__timecase;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and the first-run hints. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('timecase.name') === null) localStorage.setItem('timecase.name', n); localStorage.setItem('timecase.docHint', '1'); } catch { /* no storage */ }
  }, name);
}

/** `base` is an absolute origin for a hub of the test's own (default: the one Playwright starts). `query` e.g. 'debug&flat'. */
export async function openPhone(browser: Browser, name: string, query = 'debug', base = '', size: { width: number; height: number } = { width: 412, height: 915 }): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game)).or(page.getByTestId(ID.lobby)).or(page.getByTestId(ID.brief))).toBeVisible();
  await page.waitForFunction(() => '__timecase' in window);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room, `b` joins it through the open-rooms list. Both end in the brief (seat 0 = Ніч, seat 1 = Архів). */
export async function seatTwo(browser: Browser, names: [string, string] = ['Оля', 'Андрій'], base = '', query = 'debug', size?: { width: number; height: number }): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const pa = await openPhone(browser, names[0], query, base, size);
  const pb = await openPhone(browser, names[1], query, base, size);
  const { page: a } = pa;
  const { page: b } = pb;
  await expect(a.getByTestId(ID.create)).toBeEnabled();
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await b.getByTestId(ID.room(code)).click();
  await expect(a.getByTestId(ID.brief)).toBeVisible();
  await expect(b.getByTestId(ID.brief)).toBeVisible();
  return { a, b, code, close: async () => { await pa.close(); await pb.close(); } };
}

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const side = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.side);

/**
 * Plays both pages to `done` with `__timecase.step()`, in turns: each page does one scripted step if it has one. `between` runs after every
 * `every` steps (the reload and hub-restart tests hook in there). Resolves with the number of steps.
 */
export async function playBoth(a: Page, b: Page, opts: { every?: number; between?: (steps: number) => Promise<void> } = {}): Promise<number> {
  let steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    let moved = false;
    for (const page of [a, b]) {
      const intent = await dbg(page, (api) => api.step());
      if (intent) {
        steps++;
        moved = true;
        if (opts.between && opts.every && steps % opts.every === 0) await opts.between(steps);
      }
    }
    if (!moved) {
      if ((await phase(a)) === 'done' && (await phase(b)) === 'done') return steps;
      await a.waitForTimeout(60);
    }
  }
  throw new Error('the game did not finish');
}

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
  // the parts of the clock are drawn art with a pick assist (3D: 1 px proxies; flat: shapes of the drawing), not buttons: see DEVIATIONS WS-A
  const small = (await tappables(page)).filter((t) => (t.w < 44 || t.h < 44) && !t.name.startsWith('part-'));
  expect(small, `smaller than 44x44: ${JSON.stringify(small)}`).toEqual([]);
}

/** Both phones do one scripted step each, in turns, until `done()` holds (or nothing is left to do). Resolves with the number of steps. */
export async function stepUntil(a: Page, b: Page, done: () => Promise<boolean>, max = 400): Promise<number> {
  let steps = 0;
  for (let guard = 0; guard < max; guard++) {
    if (await done()) return steps;
    let moved = false;
    for (const page of [a, b]) {
      if (await dbg(page, (api) => api.step())) { steps++; moved = true; }
      if (await done()) return steps;
    }
    if (!moved) await a.waitForTimeout(60);
  }
  throw new Error('the condition was not reached');
}

/** Both phones ready (the sides stay as dealt: seat 0 = Ніч), the game starts. */
export async function readyBoth(a: Page, b: Page): Promise<void> {
  await a.getByTestId(ID.ready).click();
  await b.getByTestId(ID.ready).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
}

/** Starts a hub of the test's own on `port` (data dir given); returns start/stop. Used by the restart tests. */
export function ownHub(port: number, data: string): { start(): Promise<void>; stop(): Promise<void> } {
  let hub: import('node:child_process').ChildProcess | null = null;
  return {
    async start() {
      const { spawn } = await import('node:child_process');
      hub = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/hub.ts', '--port', String(port), '--host', '127.0.0.1', '--no-qr', '--data', data], { stdio: 'ignore' });
      for (let i = 0; i < 100; i++) {
        try { if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) return; } catch { /* not yet */ }
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error('the hub did not start');
    },
    async stop() {
      const h = hub;
      if (!h) return;
      hub = null;
      await new Promise<void>((ok) => { h.once('exit', () => ok()); h.kill('SIGTERM'); });
    },
  };
}
