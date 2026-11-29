import { expect, type Page } from '@playwright/test';

/** Minimal view of `window.__chuh` for the specs (the real type lives in src/game/debugApi.ts). */
export interface Chuh {
  state(): {
    status: string; mode: string; link: string; seat: 0 | 1; code: string | null; names: [string, string];
    connected: [boolean, boolean]; rematch: [boolean, boolean];
    game: null | {
      round: number; phase: 'willow' | 'place' | 'over'; seed: number;
      players: { done: boolean; willowPick: number | null; pending: unknown[]; rounds: { total: number }[]; board: { pieces: { cell: number }[]; willows: number[] } }[];
      final: null | { total: number; looseEnds: number }[]; winner: number | null;
    };
  };
  startSolo(o?: { seed?: number; bot?: 'greedy' | 'strong' }): void;
  fast(on: boolean): void;
  legal(die: number): { t: 'piece' | 'floo'; die: number; kind?: string; cell: number; rot?: number }[];
  playRound(): Promise<void>;
  playToEnd(): Promise<void>;
  completions(): { seat: number; kind: string; played: 'run' | 'highlight' | 'pop' }[];
  trains(): { board: 'own' | 'opp'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  audioLog(): { name: string; t: number; far: boolean }[];
  net: { cut(ms: number): void };
}

/** Runs `fn(api, arg)` in the page, where `api` is `window.__chuh`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: Chuh, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __chuh: Chuh }).__chuh;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Seeds localStorage (once per page, before any script) so the how-to overlay does not block the title screen. */
export async function prime(page: Page, settings: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript((s) => {
    try {
      if (localStorage.getItem('chuh.settings') === null) {
        localStorage.setItem('chuh.settings', JSON.stringify({ saveVersion: 1, savedAt: Date.now(), data: { seenHowTo: true, ...(s as object) } }));
      }
    } catch { /* no storage */ }
  }, settings);
}

export async function open(page: Page, query = 'debug', settings: Record<string, unknown> = {}): Promise<void> {
  await prime(page, settings);
  await page.goto(`/?${query}`);
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.waitForFunction(() => '__chuh' in window);
}

const pendingCount = (page: Page): Promise<number> =>
  dbg(page, (api) => { const s = api.state(); return s.game ? s.game.players[s.seat].pending.length : 0; });

/** Taps through one legal action per usable die until nothing is left, then presses Done. Returns the number of pieces drawn. */
export async function playByTaps(page: Page, opts: { done?: boolean } = {}): Promise<number> {
  let drawn = 0;
  for (let pass = 0; pass < 8; pass++) {
    let any = false;
    for (const die of [0, 1, 2, 3]) {
      const legal = await dbg(page, (api, d) => api.legal(d as number), die);
      if (legal.length === 0) continue;
      const a = legal[0];
      const before = await pendingCount(page);
      const dieBtn = page.getByTestId(`die-${die}`);
      if ((await dieBtn.getAttribute('aria-pressed')) !== 'true') await dieBtn.click();
      if (a.kind) {
        const kind = page.getByTestId(`kind-${a.kind}`);
        if (await kind.count()) await kind.click();
      }
      await page.getByTestId(`cell-${a.cell}`).click();
      const confirm = page.getByTestId('btn-confirm');
      await expect(confirm).toBeEnabled();
      await confirm.click();
      await expect.poll(() => pendingCount(page)).toBe(before + 1);
      drawn++;
      any = true;
    }
    if (!any) break;
  }
  if (opts.done !== false) {
    await expect(page.getByTestId('btn-done')).toHaveAttribute('data-enabled', '1');
    await page.getByTestId('btn-done').click();
  }
  return drawn;
}

/** Willow phase through the UI: the opponent board opens on its own; tap the first dotted cell and plant. */
export async function pickWillowByTaps(page: Page): Promise<void> {
  const marks = page.locator('[data-testid="opp-overlay"] .mark');
  await expect(marks.first()).toBeVisible();
  const cell = await page.evaluate(() => {
    const m = document.querySelector('[data-testid="opp-overlay"] .mark') as SVGCircleElement;
    return Math.round((Number(m.getAttribute('cx')) - 50) / 100) + Math.round((Number(m.getAttribute('cy')) - 50) / 100) * 8; // GRID
  });
  await page.getByTestId(`opp-cell-${cell}`).click();
  await page.getByTestId('btn-confirm').click();
}

/** Whose move it is for my seat: 'my' (willow pick or dice to draw), 'wait' (the other side) or 'over'. */
export const turnOf = (page: Page): Promise<'my' | 'wait' | 'over'> => dbg(page, (api) => {
  const s = api.state(); const g = s.game;
  if (!g || g.phase === 'over') return 'over' as const;
  const me = g.players[s.seat];
  return g.phase === 'willow' ? (me.willowPick === null ? 'my' as const : 'wait' as const) : me.done ? 'wait' as const : 'my' as const;
});

/** Lets the strong bot play my seat (no `fast`) until my seat has a completion of `kind`. */
export async function playUntilCompletion(page: Page, kind: string): Promise<void> {
  const has = (): Promise<boolean> => dbg(page, (api, k) => api.completions().some((c) => c.seat === 0 && c.kind === k), kind);
  for (let i = 0; i < 40; i++) {
    if (await has()) return;
    await expect.poll(async () => (await has()) ? 'my' : turnOf(page), { timeout: 40_000 }).not.toBe('wait');
    if (await has()) return;
    if ((await turnOf(page)) === 'over') break;
    await dbg(page, (api) => api.playRound());
  }
  expect(await has()).toBe(true);
}

/** Both pages play their phases with the strong bot (`playRound`) until both have reached the end of the game. */
export async function playBoth(a: Page, b: Page): Promise<void> {
  let prev = '';
  for (let i = 0; i < 80; i++) {
    const [ta, tb] = await Promise.all([turnOf(a), turnOf(b)]);
    if (ta === 'over' && tb === 'over') return;
    const jobs: Promise<void>[] = [];
    if (ta === 'my') jobs.push(dbg(a, (api) => api.playRound()));
    if (tb === 'my') jobs.push(dbg(b, (api) => api.playRound()));
    if (jobs.length) { await Promise.all(jobs); prev = ''; continue; }
    const key = `${ta}/${tb}`;
    prev = key;
    await expect.poll(async () => { const r = await Promise.all([turnOf(a), turnOf(b)]); return r.join('/'); }, { timeout: 30_000 }).not.toBe(prev);
  }
  throw new Error('game did not finish');
}

/** If this game's round 1 opens with a willow phase, both pages pick (strong bot); returns when both are in the place phase. */
export async function settleWillow(a: Page, b: Page): Promise<void> {
  for (const p of [a, b]) {
    await expect.poll(async () => (await dbg(p, (api) => api.state().game?.phase)) === 'place' || (await turnOf(p)) === 'my').toBe(true);
    if ((await dbg(p, (api) => api.state().game?.phase)) === 'willow') await dbg(p, (api) => api.playRound());
  }
  for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.state().game?.phase)).toBe('place');
}

