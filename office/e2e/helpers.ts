// Shared helpers of the online specs: two phones = two browser contexts against the real hub (docs/PLAN.md 11.3).
// The page side is `window.__office` (PLAN 8.1, `?debug`); the typed slice below is all these specs rely on.
// WS3 (the UI): the test ids in `ID` are the contract of the online specs. Rename them here if the UI chose other names.
import { expect, type Browser, type Page } from '@playwright/test';
import type { BotLevel } from '../src/ai/bots';
import type { Snapshot } from '../src/shared/session';
import type { GameView, Intent } from '../src/shared/types';

export interface OfficeDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  bot: { next(level?: BotLevel): Promise<Intent>; step(level?: BotLevel): Promise<Intent>; turn(level?: BotLevel): Promise<void> };
  battle: { skip(): void; speed(n: 1 | 2 | 4): void; beat(): number; beats(): number };
  play(rounds?: number): Promise<void>;
  net: { cut(ms: number): void };
}

/** Every test id the online specs use, in one place. Screen ids come from docs/PLAN.md 3; the rest are what these specs need from the UI. */
export const ID = {
  // screens (PLAN 3)
  title: 'title-screen', lobby: 'lobby-screen', setup: 'setup-screen', game: 'game-screen', battle: 'battle-screen', result: 'result-screen',
  // title and lobby
  homeRoom: 'btn-home-room',          // «Кімната 1111»: joins the home room, creates it when it is free
  create: 'btn-create',               // «Нова кімната»
  join: 'btn-join', codeInput: 'code-input',
  room: (code: string) => `room-item-${code}`,   // a row of the open-rooms list
  roomCode: 'room-code',              // the code shown in the lobby
  // setup
  branch: (id: string) => `branch-${id}`,
  start: 'btn-start',                 // «Почати»
  // game
  opponentChip: 'opp-chip',           // the opponent chip of the top bar (the ready tick is inside it: `data-ready="true"`)
  ready: 'btn-ready',                 // «На планірку!»
  banner: 'net-banner',               // the thin reconnecting banner / partner-away banner
  battleNext: 'btn-battle-next',      // «Далі» on the battle result card
  // result
  again: 'btn-again',                 // «Ще партію»
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__office`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: OfficeDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __office: OfficeDebug }).__office;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** A phone: its own context (own localStorage, own socket), the player name preset in `office.name`, the game open with `?debug`. */
export async function openPhone(browser: Browser, name: string, baseURL?: string, query = 'debug'): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, ...(baseURL ? { baseURL } : {}) });
  const page = await context.newPage();
  await page.addInitScript((n) => {
    try {
      if (localStorage.getItem('office.name') === null) localStorage.setItem('office.name', n);
    } catch { /* no storage */ }
  }, name);
  await page.goto(`/?${query}`);
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForFunction(() => '__office' in window);
  return { page, close: () => context.close() };
}

/** Two phones on the title screen. */
export async function openTwo(browser: Browser, names: [string, string] = ['Оля', 'Андрій'], baseURL?: string): Promise<{ a: Page; b: Page; close(): Promise<void> }> {
  const pa = await openPhone(browser, names[0], baseURL);
  const pb = await openPhone(browser, names[1], baseURL);
  return { a: pa.page, b: pb.page, close: async () => { await pa.close(); await pb.close(); } };
}

/** Both phones into room 1111 (the first creates it, the second joins) and through setup: both end on the game screen in round 1. */
export async function seatBoth(browser: Browser, names: [string, string] = ['Оля', 'Андрій'], baseURL?: string): Promise<{ a: Page; b: Page; close(): Promise<void> }> {
  const two = await openTwo(browser, names, baseURL);
  const { a, b } = two;
  await a.getByTestId(ID.homeRoom).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  await b.getByTestId(ID.homeRoom).click();
  await expect(a.getByTestId(ID.setup)).toBeVisible();
  await expect(b.getByTestId(ID.setup)).toBeVisible();
  await a.getByTestId(ID.start).click();
  await b.getByTestId(ID.start).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  return two;
}

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const round = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.round);

/**
 * One whole round on both phones with the bot's brain: both recruit and press ready, both watch the battle (skipped) and send `seen`.
 * Resolves when both views are in the next round's recruit or in `done`.
 */
export async function finishRound(a: Page, b: Page): Promise<void> {
  const r = (await round(a)) ?? 1;
  await Promise.all([a, b].map((p) => dbg(p, (api) => api.bot.turn('manager'))));
  await Promise.all([a, b].map((p) => expect.poll(() => dbg(p, (api) => api.view()?.battle !== null)).toBe(true)));
  await Promise.all([a, b].map(async (p) => {
    await dbg(p, (api) => api.battle.skip());
    await dbg(p, (api) => api.send({ t: 'seen' }));
  }));
  await Promise.all([a, b].map((p) => expect.poll(() => dbg(p, (api, from) => {
    const v = api.view();
    return !!v && !v.battle && (v.phase === 'done' || v.round > from);
  }, r)).toBe(true)));
}
