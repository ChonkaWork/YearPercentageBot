// Helpers of the solo specs (WS3). The page side is `window.__office` as in helpers.ts.
import { expect, type Page } from '@playwright/test';
import { dbg } from './helpers';

export type Level = 'intern' | 'assistant' | 'manager';

/** Opens the game with ?debug (and a fixed seed, the bot ready at once), taps the level button and «Почати». Ends on the recruit screen of round 1. */
export async function startSolo(page: Page, level: Level = 'intern', seed = 3): Promise<void> {
  await page.goto(`/?debug&seed=${seed}&readyms=0`);
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.waitForFunction(() => '__office' in window);
  await page.getByTestId(`btn-bot-${level}`).click();
  await expect(page.getByTestId('setup-screen')).toBeVisible();
  await page.getByTestId('btn-start').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
}

export const view = <T>(page: Page, fn: (v: NonNullable<ReturnType<import('./helpers').OfficeDebug['view']>>) => T): Promise<T> =>
  dbg(page, (api, src) => (new Function('v', `return (${src as string})(v);`)(api.view()) as T), fn.toString());
