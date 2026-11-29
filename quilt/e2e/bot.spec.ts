// Solo and one-device games, start to result.
import { expect, test } from '@playwright/test';
import { dbg, prime } from './helpers';

test('against the greedy bot from the title, autoPlay to the result, skip the reveal, rematch', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&seed=3&botdelay=0');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.getByTestId('btn-bot-greedy').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await dbg(page, (api) => api.autoPlay('greedy'));
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await expect(page.getByTestId('reveal')).toBeVisible();
  await page.getByTestId('btn-skip').click();
  await expect(page.getByTestId('final-table')).toBeVisible();
  const totals = await dbg(page, (api) => api.view()!.result!.scores.map((s) => s.total));
  await expect(page.getByTestId('total-0')).toHaveText(String(totals[0]));
  await expect(page.getByTestId('total-1')).toHaveText(String(totals[1]));
  await page.getByTestId('btn-again').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  expect(await dbg(page, (api) => api.view()!.game)).toBe(1);
});

test('against the strong bot, a few real moves by debug.auto, then back to the title', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&seed=11&botdelay=0');
  await page.getByTestId('btn-bot-strong').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  for (let i = 0; i < 4; i++) await dbg(page, (api) => api.auto('strong'));
  await page.getByTestId('btn-howto').click();
  await page.getByTestId('btn-leave').click();
  await page.getByTestId('btn-leave-yes').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('btn-resume')).toBeVisible();
});

test('one device, two seats, to the result and a rematch', async ({ page }) => {
  await prime(page);
  await page.goto('/?hotseat&debug&seed=5');
  await expect(page.getByTestId('hotseat-banner')).toBeVisible();
  const seats = new Set<number>();
  for (let i = 0; i < 6; i++) { seats.add(await dbg(page, (api) => api.state().seat)); await dbg(page, (api) => api.auto('greedy')); }
  expect(seats.size).toBe(2);
  await dbg(page, (api) => api.autoPlay('greedy'));
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await dbg(page, (api) => api.reveal.skip());
  await expect(page.getByTestId('winner-banner')).toBeVisible();
  await page.getByTestId('btn-again').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
});
