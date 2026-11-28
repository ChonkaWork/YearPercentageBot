import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

/** Open the game with a clean profile in a given save slot. WS10 extends this file. */
export async function freshStart(page: Page, slot = ''): Promise<void> {
  const q = '/?debug' + (slot ? `&slot=${slot}` : '');
  await page.goto(q);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('title-screen')).toBeVisible();
}

/** Tap on touch devices, click otherwise. */
export async function tap(page: Page, testid: string): Promise<void> {
  const loc = page.getByTestId(testid).first();
  if (page.viewportSize()!.width < 760 || (await page.evaluate(() => navigator.maxTouchPoints > 0))) await loc.tap();
  else await loc.click();
}

/** Evaluate an expression string in the page with `agr` bound to window.__agr (needs ?debug). */
export async function agr<T>(page: Page, expr: string): Promise<T> {
  return page.evaluate(`(() => { const agr = window.__agr; return ${expr}; })()`) as Promise<T>;
}

export async function waitForRacePhase(page: Page, phase: string, timeout = 30_000): Promise<void> {
  await page.waitForFunction(
    (p) => {
      const a = (window as unknown as { __agr?: { state(): { race: { phase: string } | null } } }).__agr;
      return a?.state().race?.phase === p;
    },
    phase,
    { timeout },
  );
}

export async function waitForScreen(page: Page, testid: string, timeout = 30_000): Promise<void> {
  await expect(page.getByTestId(testid)).toBeVisible({ timeout });
}

/** From the title screen: Campaign -> (default track) -> Start race. */
export async function startFirstRace(page: Page): Promise<void> {
  await tap(page, 'btn-campaign');
  await waitForScreen(page, 'campaign-screen');
  await tap(page, 'btn-start-race');
  await waitForScreen(page, 'race-screen');
}

/** Console errors and unhandled rejections for the whole test. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

export interface Pair {
  a: Page;
  b: Page;
  close(): Promise<void>;
}

/** Two phones: two separate browser contexts (own storage, own socket), each with a fresh profile in its own slot. */
export async function openPair(browser: Browser, query = ''): Promise<Pair> {
  const make = async (slot: string): Promise<{ ctx: BrowserContext; page: Page }> => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    await freshStart(page, slot + query);
    return { ctx, page };
  };
  const A = await make('a');
  const B = await make('b');
  return {
    a: A.page,
    b: B.page,
    close: async () => {
      await A.ctx.close().catch(() => undefined);
      await B.ctx.close().catch(() => undefined);
    },
  };
}

/** A creates a game, B joins it from the open-games list (or by typing the code); both land in the room. Returns the code. */
export async function pairUp(a: Page, b: Page, how: 'list' | 'code' = 'list'): Promise<string> {
  await tap(a, 'btn-multiplayer');
  await tap(a, 'btn-create');
  await waitForScreen(a, 'room-screen');
  const code = (await a.getByTestId('room-code').getAttribute('data-code')) ?? '';
  expect(code).toHaveLength(4);
  await tap(b, 'btn-multiplayer');
  if (how === 'list') {
    await expect(b.getByTestId(`open-game-${code}`)).toBeVisible({ timeout: 10_000 });
    await tap(b, `btn-join-${code}`);
  } else {
    await b.getByTestId('code-input').fill(code);
    await tap(b, 'btn-join');
  }
  await waitForScreen(b, 'room-screen');
  await expect(a.getByTestId('player-partner').locator('.player-nick')).toBeVisible({ timeout: 10_000 });
  await expect(b.getByTestId('player-partner').locator('.player-nick')).toBeVisible({ timeout: 10_000 });
  return code;
}

/** Ready up B, start from A, wait for both to be racing. */
export async function startCoop(a: Page, b: Page): Promise<void> {
  await tap(b, 'btn-ready');
  await expect(a.getByTestId('btn-start-coop')).toBeEnabled({ timeout: 10_000 });
  await tap(a, 'btn-start-coop');
  await waitForRacePhase(a, 'racing', 30_000);
  await waitForRacePhase(b, 'racing', 30_000);
}
