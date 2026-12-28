// Shared by the specs of the table: a night on this phone, taps on what glows, and the way to the result.
import { expect, type Browser, type Page } from '@playwright/test';
import type { Scene } from '../src/engine/testkit';
import type { Keeper, NightNo } from '../src/shared/types';
import { dbg, ID, openPhone } from './helpers';

export interface LocalNight {
  mode?: 'bot' | 'hotseat';
  night?: NightNo;
  who?: [Keeper, Keeper];
  seed?: number;
  /** Extra query, e.g. `botdelay=0`. */
  query?: string;
  viewport?: { width: number; height: number };
  name?: string;
  /** false: no playback, the table changes at once. */
  motion?: boolean;
  scene?: Scene;
}

/** A phone at the table of a night played on it: setup and intro by real taps. */
export async function localNight(browser: Browser, o: LocalNight = {}): Promise<{ page: Page; errors: string[]; close(): Promise<void> }> {
  const phone = await openPhone(browser, o.name ?? 'Оля', o.query ? `debug&${o.query}` : 'debug', '', o.viewport);
  const { page } = phone;
  const night = o.scene?.night ?? o.night ?? 1;
  await dbg(page, (api, s) => api.local.start(s.mode, { night: s.night, open: true, seed: s.seed, who: s.who }), { mode: o.mode ?? 'bot', night, seed: o.seed ?? 2, who: o.who });
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.start).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();
  if (o.motion === false) await dbg(page, (api) => api.ui.motion(false));
  if (o.scene) await setScene(page, o.scene);
  return phone;
}

export const setScene = (page: Page, scene: Scene): Promise<void> => dbg(page, (api, o) => api.scene(o), scene);

/** The uid of a card of a kind in a hand. */
export const uid = (page: Page, c: string, seat = 0): Promise<number> =>
  dbg(page, (api, o) => api.view()!.players[o.seat].hand.find((x) => x.c === o.c)!.u, { c, seat });

/** Nothing is being shown any more. */
export async function still(page: Page): Promise<void> {
  await expect(page.getByTestId(ID.table)).toHaveAttribute('data-playing', '', { timeout: 30_000 });
}

/** To the result, also when the table holds a lost night until «Далі». */
export async function toResult(page: Page): Promise<void> {
  await expect(async () => {
    const see = page.getByTestId('btn-see');
    if (await see.isVisible()) await see.click();
    await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 30_000 });
}

/** What a finger can go on with: the pass cover, a tip's «Зрозуміло», a lost night's «Далі», or what glows. */
const NEXT = '[data-testid=btn-pass], [data-testid=btn-tip-ok], .t-glow:not(.faint)';

/**
 * One real tap on what glows; `null` once the night is over. Says what was tapped (the test id, or the classes). A tap must
 * never be refused: the hint line is checked after it.
 */
export async function tapGlow(page: Page): Promise<string | null> {
  const next = page.locator(NEXT).first();
  const result = page.getByTestId(ID.result);
  await expect(next.or(result).first()).toBeVisible({ timeout: 40_000 });
  if (await result.isVisible()) return null;
  // the cover lies over the table, a note over what it talks about: they come first
  let target = next;
  for (const id of ['btn-pass', 'btn-tip-ok']) if (await page.getByTestId(id).isVisible()) { target = page.getByTestId(id); break; }
  const what = (await target.getAttribute('data-testid')) ?? (await target.getAttribute('class')) ?? '?';
  await target.click();
  await expect(page.locator('.hint.why'), `the tap on ${what} was refused`).toHaveCount(0);
  return what;
}
