import { expect, type Page } from '@playwright/test';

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
