// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__seance` (?debug).
import { expect, test, type Browser, type Page } from '@playwright/test';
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
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game)).or(page.getByTestId('curtain')).or(page.getByTestId('gallery-screen'))).toBeVisible();
  if (query.includes('debug')) await page.waitForFunction(() => '__seance' in window);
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

/** The role card covers the screen at the start of a game: tap it away (nothing happens if it is not there). */
export async function dismissRole(page: Page): Promise<void> {
  const card = page.getByTestId('role-card');
  try { await card.waitFor({ state: 'visible', timeout: 1500 }); } catch { return; }
  await page.getByTestId(ID.roleGo).click();
  await expect(card).toBeHidden();
}

/** The pick reveal (and the finale) end at once. */
export const skipReveal = (page: Page): Promise<void> => dbg(page, (api) => api.reveal.skip());

/** Closes the zoom with its button if it is open. */
export async function closeZoom(page: Page): Promise<void> {
  const z = page.getByTestId('zoom');
  if (await z.isVisible()) { await page.getByTestId('zoom-close').click(); await expect(z).toBeHidden(); }
}

/** Waits until the result screen is up, skipping the pick reveal and the finale on the way. */
export async function toResult(page: Page): Promise<void> {
  await expect.poll(async () => {
    if (await page.getByTestId(ID.result).isVisible()) return true;
    if (await page.getByTestId('finale').isVisible()) { await page.getByTestId(ID.skip).click(); return false; }
    await skipReveal(page);
    return false;
  }, { timeout: 30_000, intervals: [150] }).toBe(true);
}

/** The ghost's real taps: the first tile of every row, the preview, «Наслати сон», the confirmation. */
export async function tapSend(ghost: Page): Promise<void> {
  const hand = await dbg(ghost, (api) => api.view()!.hand!);
  await ghost.getByTestId('row-motif').getByTestId(`tile-${hand.motifs[0]}`).click();
  await ghost.getByTestId('row-palette').getByTestId(`tile-${hand.palettes[0]}`).click();
  await expect(ghost.getByTestId('btn-send')).toBeDisabled();
  await ghost.getByTestId('row-manner').getByTestId(`tile-${hand.manners[0]}`).click();
  await expect(ghost.getByTestId('preview').locator('svg').first()).toBeVisible();
  await expect(ghost.getByTestId('btn-send')).toBeEnabled();
  await ghost.getByTestId('btn-send').click();
  await ghost.getByTestId('send-confirm-yes').click();
}

/**
 * Watches a page for what the medium must never have: an element with `data-target`, or a fragment name in the game screen,
 * while the game is on. Returns a function that reads the violations collected so far.
 */
export async function watchSecrets(page: Page, names: string[]): Promise<() => Promise<string[]>> {
  await page.evaluate((words) => {
    const w = window as unknown as { __leaks: string[] };
    w.__leaks = [];
    const set = new Set(words);
    const look = (): void => {
      const g = document.querySelector('[data-testid=game-screen]');
      if (!g) return;
      if (document.querySelector('[data-target]')) w.__leaks.push('data-target');
      const text = (g as HTMLElement).innerText + ' ' + Array.from(g.querySelectorAll('[aria-label],[title]')).map((e) => (e.getAttribute('aria-label') ?? '') + ' ' + (e.getAttribute('title') ?? '')).join(' ');
      for (const tok of text.toLowerCase().split(/[^\p{L}]+/u)) if (set.has(tok)) w.__leaks.push('word:' + tok);
    };
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    setInterval(look, 100);
  }, names.map((n) => n.toLowerCase()));
  return () => page.evaluate(() => Array.from(new Set((window as unknown as { __leaks: string[] }).__leaks)));
}

/** A fresh phone with the project's device settings (not the 412x915 default of `openPhone`). */
export async function openFresh(browser: Browser, query = 'debug', name = 'Оля', extra: Parameters<Browser['newContext']>[0] = {}): Promise<{ page: Page; close(): Promise<void> }> {
  const info = test.info().project.use;
  const ctx = await browser.newContext({ ...info, viewport: info.viewport ?? undefined, ...extra });
  const page = await ctx.newPage();
  await prime(page, name);
  await page.goto(`/?${query}`);
  if (query.includes('debug')) await page.waitForFunction(() => '__seance' in window);
  return { page, close: () => ctx.close() };
}

/** A wrong pick, played as the medium (hot seat only: the ghost's seat knows the target). */
export async function wrongPickHot(page: Page): Promise<void> {
  await dbg(page, async (api) => {
    const v = api.view()!;
    const ghost = v.ghost;
    api.local.seat(ghost);
    const t = api.target()!;
    const r = api.view()!.rounds[v.round];
    api.local.seat((1 - ghost) as 0 | 1);
    const wrong = r.cards.findIndex((_, i) => i !== t && !r.out.includes(i));
    await api.send({ t: 'pick', card: wrong >= 0 ? wrong : t });
  });
}
