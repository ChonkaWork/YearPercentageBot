// Shared helpers of the online specs: two phones = two browser contexts against the real hub (PLAN 10.3).
// The page side is `window.__swamp` (PLAN 8.1, `?debug`); the typed slice below is all the specs rely on.
import { expect, type Browser, type Page } from '@playwright/test';
import type { BotKind, GameView, Intent, Placement, TileId } from '../src/shared/types';
import type { Snapshot } from '../src/shared/session';

export interface Swamp {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  legal(tile: TileId): Placement[];
  auto(kind?: BotKind): Promise<Intent | null>;
  autoAll(kind?: BotKind): Promise<number>;
  reveal: { skip(): void; replay(): void; step(): number };
  net: { cut(ms: number): void };
}

/** The test ids the online specs tap. One place, so a rename on the UI side is a one-line fix here. */
export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', setup: 'setup-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', roomCode: 'room-code', codeInput: 'code-input', join: 'btn-join', ready: 'btn-ready',
  room: (code: string) => `room-item-${code}`,
  tile: (id: TileId) => `tile-${id}`,
  cell: (x: number, y: number) => `cell-${x}-${y}`,
  rotate: 'btn-rotate', confirm: 'btn-confirm', again: 'btn-again', banner: 'net-banner',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__swamp`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: Swamp, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __swamp: Swamp }).__swamp;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** A phone: its own context (own localStorage, own socket), the player name preset, the game open with `?debug`. */
export async function openPhone(browser: Browser, name: string, query = 'debug'): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.addInitScript((n) => {
    try {
      if (localStorage.getItem('swamp.name') === null) localStorage.setItem('swamp.name', n);
    } catch { /* no storage */ }
  }, name);
  await page.goto(`/?${query}`);
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForFunction(() => '__swamp' in window);
  return { page, close: () => context.close() };
}

/** Two phones; `a` creates the room (home code 1111 on a fresh hub), `b` joins it through the open-rooms list. Both end in Setup. */
export async function seatTwo(browser: Browser, names: [string, string] = ['Оля', 'Андрій']): Promise<{ a: Page; b: Page; code: string; close(): Promise<void> }> {
  const pa = await openPhone(browser, names[0]);
  const pb = await openPhone(browser, names[1]);
  const { page: a } = pa;
  const { page: b } = pb;
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await b.getByTestId(ID.room(code)).click();
  await expect(a.getByTestId(ID.setup)).toBeVisible();
  await expect(b.getByTestId(ID.setup)).toBeVisible();
  return { a, b, code, close: async () => { await pa.close(); await pb.close(); } };
}

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const turn = (p: Page): Promise<number | null | undefined> => dbg(p, (api) => api.view()?.turn);

/** Both players press «На болото!» and both pages show the game. */
export async function startGame(a: Page, b: Page): Promise<void> {
  await a.getByTestId(ID.ready).click();
  await b.getByTestId(ID.ready).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
}

/** One pick by real taps: first free tile of the row, its first legal spot (half `a` cell, rotate to the direction), Confirm. */
export async function tapOnePick(page: Page): Promise<void> {
  const pick = await dbg(page, (api) => {
    const v = api.view()!;
    for (const slot of v.row) {
      if (slot.by !== null) continue;
      const spots = api.legal(slot.tile);
      if (spots.length > 0) return { tile: slot.tile, spots };
    }
    return null;
  });
  expect(pick, 'a free tile with a legal spot').not.toBeNull();
  const spot = pick!.spots[0];
  // options for an anchor are the legal spots with half `a` on it by direction, so the rotation count is the number of smaller directions
  const rotations = pick!.spots.filter((s) => s.x === spot.x && s.y === spot.y && s.dir < spot.dir).length;
  const before = await dbg(page, (api) => api.view()!.lands[api.view()!.seat].length);
  await page.getByTestId(ID.tile(pick!.tile)).click();
  await page.getByTestId(ID.cell(spot.x, spot.y)).click();
  for (let i = 0; i < rotations; i++) await page.getByTestId(ID.rotate).click();
  await expect(page.getByTestId(ID.confirm)).toBeEnabled();
  await page.getByTestId(ID.confirm).click();
  await expect.poll(() => dbg(page, (api) => api.view()!.lands[api.view()!.seat].length)).toBe(before + 1);
}

/** Plays both pages to `done`. The first `taps[seat]` picks of a seat are real taps, every other pick is `auto()`. */
export async function playBoth(a: Page, b: Page, taps: [number, number] = [0, 0]): Promise<void> {
  const left = [taps[0], taps[1]];
  const pages = [a, b];
  for (let guard = 0; guard < 400; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return;
    const seat = await turn(a);
    if (seat === 0 || seat === 1) {
      const page = pages[seat];
      if (left[seat] > 0) {
        left[seat] -= 1;
        await tapOnePick(page);
      } else {
        expect(await dbg(page, (api) => api.auto('toad'))).not.toBeNull();
      }
    }
    await expect.poll(async () => `${await dbg(a, (api) => api.view()?.last?.seq)}/${await dbg(b, (api) => api.view()?.last?.seq)}`).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}
