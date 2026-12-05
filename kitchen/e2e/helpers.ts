// Shared helpers: two phones = two browser contexts against the real hub. The page side is `window.__kitchen` (?debug).
import { expect, type Browser, type Page } from '@playwright/test';
import type { KitchenDebug } from '../src/game/debugApi';

export const ID = {
  title: 'title-screen', lobby: 'lobby-screen', game: 'game-screen', result: 'result-screen',
  create: 'btn-create', join: 'btn-join', roomCode: 'room-code', codeInput: 'code-input',
  room: (code: string) => `room-${code}`, card: (id: string) => `card-${id}`,
  again: 'btn-again', banner: 'net-banner',
} as const;

/** Runs `fn(api, arg)` in the page, where `api` is `window.__kitchen`. `fn` must not close over anything. */
export function dbg<T, A = undefined>(page: Page, fn: (api: KitchenDebug, arg: A) => T | Promise<T>, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => {
      const api = (window as unknown as { __kitchen: KitchenDebug }).__kitchen;
      return new Function('api', 'arg', `return (${src as string})(api, arg);`)(api, a) as unknown;
    },
    [fn.toString(), arg] as const,
  ) as Promise<T>;
}

/** Presets the name and silences the first-run how-to sheet. */
export async function prime(page: Page, name = 'Оля'): Promise<void> {
  await page.addInitScript((n) => {
    try { if (localStorage.getItem('kitchen.name') === null) localStorage.setItem('kitchen.name', n); localStorage.setItem('kitchen.howto', '1'); } catch { /* no storage */ }
  }, name);
}

export async function openPhone(browser: Browser, name: string, query = 'debug', base = ''): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForFunction(() => '__kitchen' in window);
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

export const FIXTURES = ['roll', 'decide', 'buy', 'market', 'rich', 'lastchance', 'extra', 'done'] as const;

export const phase = (p: Page): Promise<string | undefined> => dbg(p, (api) => api.view()?.phase);
export const myTurn = (p: Page): Promise<boolean> => dbg(p, (api) => !!api.view()?.yourTurn);
export const seqOf = (p: Page): Promise<number | undefined> => dbg(p, (api) => api.view()?.last?.seq);
export const purses = (p: Page): Promise<[number, number]> => dbg(p, (api) => api.view()!.coins);

/** The purses as drawn on screen, by seat. */
export async function shownPurses(p: Page): Promise<[number, number]> {
  const t = async (s: number): Promise<number> => Number(((await p.getByTestId(`purse-${s}`).locator('b').textContent()) ?? '').replace(/\D/g, ''));
  return [await t(0), await t(1)];
}

/** One whole turn by real taps for whoever's turn it is on `page`: throw, wait for the payout, open the market, buy the first card that can be bought (else pass). */
export async function tapTurn(page: Page, opts: { pass?: boolean } = {}): Promise<'buy' | 'pass'> {
  await dbg(page, (api) => api.anim.idle());      // a tap during a running timeline only skips it
  const v = await dbg(page, (api) => api.view()!);
  expect(v.yourTurn).toBe(true);
  if (v.step === 'roll') {
    await page.getByTestId(v.marks[v.you].includes('stove') ? 'btn-roll-1' : 'btn-roll').click();
    await dbg(page, (api) => api.anim.idle());
  }
  if ((await dbg(page, (api) => api.view()!.step)) === 'decide') {
    await page.getByTestId('btn-keep').click();
    await dbg(page, (api) => api.anim.idle());
  }
  await expect.poll(() => dbg(page, (api) => api.view()!.step)).toBe('buy');
  await dbg(page, (api) => api.anim.idle());
  if (!opts.pass) {
    const card = await dbg(page, (api) => {
      const w = api.view()!;
      const price: Record<string, number> = { herbs: 2, hens: 3, cheese: 3, apiary: 4, bakery: 2, coffee: 4, varenyky: 5, borshch: 5, kiosk: 2, truck: 3, sweets: 3, blogger: 4, inspector: 3, banquet: 5 };
      const special = ['blogger', 'inspector', 'banquet'];
      const ids = Object.keys(price).filter((id) => (w.supply[id] ?? 0) > 0 && price[id] <= w.coins[w.you] && !(special.includes(id) && (w.cards[w.you][id] ?? 0) > 0));
      return ids.sort((x, y) => price[y] - price[x])[0] ?? null;
    });
    if (card) {
      await page.getByTestId('btn-market').click();
      await expect(page.getByTestId('market-sheet')).toBeVisible();
      await page.getByTestId(ID.card(card)).click();
      await expect(page.getByTestId('card-panel')).toBeVisible();
      await page.getByTestId('btn-buy').click();
      await expect(page.getByTestId('market-sheet')).toHaveCount(0);
      return 'buy';
    }
  }
  await page.getByTestId('btn-pass').click();
  const confirm = page.getByTestId('btn-pass');
  if ((await confirm.count()) > 0 && /Точно/.test((await confirm.textContent()) ?? '')) await confirm.click();
  return 'pass';
}

/** Plays both pages to `done`: the first `taps` turns of each page by real taps, the rest with `auto()`. */
export async function playBoth(a: Page, b: Page, taps = 0): Promise<void> {
  const left = [taps, taps];
  const pages = [a, b];
  for (let guard = 0; guard < 800; guard++) {
    const [pa, pb] = await Promise.all([phase(a), phase(b)]);
    if (pa === 'done' && pb === 'done') return;
    for (const i of [0, 1]) {
      const page = pages[i];
      if (!(await myTurn(page)) || (await phase(page)) !== 'play') continue;
      if (left[i] > 0) { left[i]--; await tapTurn(page, { pass: left[i] === 0 && taps > 1 }); } else await dbg(page, (api) => api.auto('greedy'));
      await new Promise((r) => setTimeout(r, 35));
    }
    await expect.poll(async () => `${await seqOf(a)}/${await seqOf(b)}`, { timeout: 15000 }).toMatch(/^(\d+)\/\1$/);
  }
  throw new Error('the game did not finish');
}
