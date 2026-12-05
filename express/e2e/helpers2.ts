// Helpers of the «Нічний рейс» e2e specs. v1's helpers.ts is not touched.
import { expect, type Browser, type Page } from '@playwright/test';

/** Minimal view of `window.__chuh.v2` (the real type is `Debug2` in src/game2/debugApi2.ts). */
export interface Chuh2 {
  state(): {
    status: string; mode: string; link: string; seat: 0 | 1; code: string | null; names: [string, string];
    connected: [boolean, boolean]; rematch: [boolean, boolean]; rules: string;
    game: null | {
      round: number; phase: 'place' | 'sealed' | 'over'; seed: number; winner: number | 'tie' | null;
      layout: { exits: { slot: number; cell: number; net: string; place: string }[] };
      expansions: { rivers: boolean; lakes: boolean };
      dice: { routes: string[]; special: string; rivers?: string[]; lakes?: string[] };
      players: { done: boolean; ready: boolean; pendingCount: number; pending: unknown[]; pieces: { cell: number; round: number; kind: string }[]; specialsUsed: string[] }[];
      final: null | { total: number; netPoints: number; errors: unknown[]; river?: { points: number; cells: number[] }; lake?: { points: number; cells: number[] } }[];
    };
  };
  startSolo(o?: { seed?: number; bot?: 'greedy' | 'strong'; expansions?: { rivers: boolean; lakes: boolean } }): void;
  fast(on: boolean): void;
  legal(die: number): { t: 'die'; die: number; kind: string; cell: number; rot: number; flip: boolean }[];
  legalSpecials(): { t: 'special'; kind: string; cell: number; rot: number; flip: boolean }[];
  playRound(): Promise<void>;
  playToEnd(): Promise<void>;
  playToSealed(): Promise<void>;
  score(): { total?: number } & Record<string, unknown>;
  links(): { slots: [number, number]; played: 'run' | 'highlight' | 'pop' }[];
  vehicles(): { board: 'own' | 'stage'; net: 'rail' | 'road'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  reveal(): { step: number; total: number; done: boolean; cat: string | null; running: [number, number] };
  revealSkip(): void;
  audioLog(): { name: string; t: number; far: boolean }[];
  net: { cut(ms: number): void };
}

/** Runs `fn(api, arg)` in the page, where `api` is `window.__chuh.v2`. `fn` must not close over anything. */
export function dbg2<T, A = undefined>(page: Page, fn: (api: Chuh2, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __chuh: { v2: Chuh2 } }).__chuh.v2;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Seeds the settings (once per page) so no how-to overlay blocks the title screen. */
export async function prime2(page: Page, settings: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript((s) => {
    try {
      if (localStorage.getItem('chuh.settings') === null) {
        localStorage.setItem('chuh.settings', JSON.stringify({ saveVersion: 1, savedAt: Date.now(), data: { seenHowTo: true, seenHowTo2: true, ...(s as object) } }));
      }
    } catch { /* no storage */ }
  }, settings);
}

/** Opens the title screen; `rules` sets the ruleset through `?rules=` (stored like a click on the switch). */
export async function open2(page: Page, query = 'debug', settings: Record<string, unknown> = {}, rules: 'night' | 'pax' | null = 'night'): Promise<void> {
  await prime2(page, settings);
  const q = rules ? `${query}&rules=${rules}` : query;
  await page.goto(`/?${q}`);
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.waitForFunction(() => '__chuh' in window && 'v2' in (window as unknown as { __chuh: object }).__chuh);
}

/** Two browser contexts with a named player each, both on the title screen. */
export async function twoPlayers2(browser: Browser, o: { viewport?: { width: number; height: number }; query?: string; rulesB?: 'night' | 'pax' | null } = {}): Promise<{ a: Page; b: Page; close(): Promise<void> }> {
  const viewport = o.viewport ?? { width: 1280, height: 800 };
  const ca = await browser.newContext({ viewport });
  const cb = await browser.newContext({ viewport });
  const a = await ca.newPage();
  const b = await cb.newPage();
  await open2(a, o.query ?? 'debug', { name: 'Аня' });
  await open2(b, o.query ?? 'debug', { name: 'Борис' }, o.rulesB === undefined ? 'night' : o.rulesB);
  return { a, b, close: async () => { await ca.close(); await cb.close(); } };
}

/** A creates a night room from the lobby and returns its code. */
export async function createNightRoom(a: Page): Promise<string> {
  await a.getByTestId('btn-together').click();
  await expect(a.getByTestId('lobby-screen')).toBeVisible();
  await a.getByTestId('rules-night').click();
  await a.getByTestId('btn-create').click();
  await expect(a.getByTestId('room-code')).toBeVisible();
  const code = (await a.getByTestId('room-code').textContent())?.trim() ?? '';
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  return code;
}

/** B opens the lobby and joins `code` from the list of open rooms. */
export async function joinFromList(b: Page, code: string): Promise<void> {
  await b.getByTestId('btn-together').click();
  await expect(b.getByTestId('lobby-screen')).toBeVisible();
  await b.getByTestId(`room-item-${code}`).click();
}

const pendingCount = (page: Page): Promise<number> => dbg2(page, (api) => { const s = api.state(); return s.game ? s.game.players[s.seat].pendingCount : 0; });

/** Confirms the ghost on the board: the first orientation that is legal (rotate, then flip, as the UI cycles them). */
async function confirmGhost(page: Page): Promise<void> {
  const confirm = page.getByTestId('btn2-confirm');
  await expect(confirm).toBeVisible();
  for (let i = 0; i < 12 && !(await confirm.isEnabled()); i++) {
    if (i === 4 && (await page.getByTestId('btn2-flip').isEnabled())) await page.getByTestId('btn2-flip').click();
    else await page.getByTestId('btn2-rotate').click();
  }
  await expect(confirm).toBeEnabled();
  await confirm.click();
}

/** Draws the first legal action of `die` by taps (die, kind, cell, confirm). Returns false when the die has no legal action. */
export async function tapDie2(page: Page, die: number): Promise<boolean> {
  const legal = await dbg2(page, (api, d) => api.legal(d as number), die);
  if (legal.length === 0) return false;
  const a = legal[0];
  const before = await pendingCount(page);
  const dieBtn = page.getByTestId(`die2-${die}`);
  if ((await dieBtn.getAttribute('aria-pressed')) !== 'true') await dieBtn.click();
  await page.getByTestId(`c2-${a.cell}`).click();
  await confirmGhost(page);
  await expect.poll(() => pendingCount(page)).toBe(before + 1);
  return true;
}

/**
 * Taps through one legal action per usable die (and one special when `special` is set), then presses Done.
 * Cells come from `__chuh.v2.legal`. Returns the number of pieces drawn.
 */
export async function playByTaps2(page: Page, opts: { done?: boolean; special?: boolean } = {}): Promise<number> {
  let drawn = 0;
  if (opts.special) {
    const specials = await dbg2(page, (api) => api.legalSpecials());
    if (specials.length > 0) {
      const a = specials[0];
      const before = await pendingCount(page);
      await page.getByTestId(`special-${a.kind}`).click();
      await page.getByTestId(`c2-${a.cell}`).click();
      await confirmGhost(page);
      await expect.poll(() => pendingCount(page)).toBe(before + 1);
      drawn++;
    }
  }
  for (let pass = 0; pass < 8; pass++) {
    let any = false;
    for (const die of [0, 1, 2, 3]) {
      if (await tapDie2(page, die)) { drawn++; any = true; }
    }
    if (!any) break;
  }
  if (opts.done !== false) {
    await expect(page.getByTestId('btn2-done')).toHaveAttribute('data-enabled', '1');
    await page.getByTestId('btn2-done').click();
  }
  return drawn;
}

/** What my seat is waiting on: 'my' (dice to draw or Ready to tap), 'wait' or 'over'. */
export const turnOf2 = (page: Page): Promise<'my' | 'wait' | 'over'> => dbg2(page, (api) => {
  const s = api.state(); const g = s.game;
  if (!g || g.phase === 'over') return 'over' as const;
  const me = g.players[s.seat];
  return g.phase === 'place' ? (me.done ? 'wait' as const : 'my' as const) : (me.ready ? 'wait' as const : 'my' as const);
});

/** Both pages play with the strong bot (`playRound`, which also sends `ready`) until both are in `over`. Not `fast`. */
export async function playBoth2(a: Page, b: Page, o: { stopAtSealed?: boolean } = {}): Promise<void> {
  for (let i = 0; i < 120; i++) {
    const [ta, tb] = await Promise.all([turnOf2(a), turnOf2(b)]);
    if (ta === 'over' && tb === 'over') return;
    if (o.stopAtSealed && (await dbg2(a, (api) => api.state().game?.phase)) === 'sealed') return;
    const jobs: Promise<void>[] = [];
    if (ta === 'my') jobs.push(dbg2(a, (api) => api.playRound()));
    if (tb === 'my') jobs.push(dbg2(b, (api) => api.playRound()));
    if (jobs.length) { await Promise.all(jobs); continue; }
    const key = `${ta}/${tb}`;
    await expect.poll(async () => (await Promise.all([turnOf2(a), turnOf2(b)])).join('/'), { timeout: 30_000 }).not.toBe(key);
  }
  throw new Error('game did not finish');
}

/** Both pages play seven rounds (strong bot) and stop with the phase `sealed`, nobody ready yet. */
export async function playBothToSealed(a: Page, b: Page): Promise<void> {
  await Promise.all([dbg2(a, (api) => api.playToSealed()), dbg2(b, (api) => api.playToSealed())]);
  for (const p of [a, b]) await expect.poll(() => dbg2(p, (api) => api.state().game?.phase), { timeout: 30_000 }).toBe('sealed');
}
