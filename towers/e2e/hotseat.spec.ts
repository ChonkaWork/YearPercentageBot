// One phone for two on the 3D board: setup, turns, the menu (how to play, resign with its confirmation), the result, one tap restarts.
import { expect, test } from '@playwright/test';
import { turnByTaps, waitIdle } from './flows';
import { dbg, ID, prime, tapCell } from './helpers';

test('hot seat: setup and turns by taps, the log, resign through the menu, one tap on «Ще раз» restarts', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug');
  await page.getByTestId(ID.hotseat).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await expect(page.getByTestId('player-0')).toContainText('Золота відьма');
  for (const c of [6, 8, 16, 18]) {
    await waitIdle(page);
    await tapCell(page, c);
    await page.getByTestId(ID.confirm).click();
    await expect.poll(async () => dbg(page, (api, x) => api.view()!.witches.flat().includes(x), c)).toBe(true);
  }
  await expect.poll(async () => dbg(page, (api) => api.view()!.phase)).toBe('play');
  for (let i = 0; i < 2; i++) await turnByTaps(page);
  await expect(page.getByTestId('ticker')).toContainText('6.');
  // how to play from the menu
  await page.getByTestId('btn-menu').click();
  await expect(page.getByTestId('menu-sheet')).toBeVisible();
  await page.getByTestId('btn-menu-howto').click();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await page.getByTestId('howto-sheet-close').click();
  // resign: asked first, «Ні» keeps the game
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('btn-resign').click();
  await expect(page.getByTestId('resign-sheet')).toContainText('Перемогу дістане');
  await page.getByTestId('resign-sheet-no').click();
  expect(await dbg(page, (api) => api.view()!.phase)).toBe('play');
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('btn-resign').click();
  await page.getByTestId('resign-sheet-yes').click();
  await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('result-title')).toContainText('Перемагає');
  expect(await dbg(page, (api) => api.view()!.result!.reason)).toBe('resign');
  await page.getByTestId(ID.again).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.game)).toBe(1);
  await expect(page.getByTestId(ID.result)).toBeHidden();
  // leaving asks too, and goes to the Title
  await page.getByTestId('btn-menu').click();
  await page.getByTestId(ID.leave).click();
  await page.getByTestId('leave-sheet-yes').click();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('btn-resume')).toBeVisible();
});
