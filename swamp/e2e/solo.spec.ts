// Local modes: against the bot and on one phone, start to result (PLAN 10.3).
import { expect, test } from '@playwright/test';
import { dbg } from './helpers';

test('against the toad, with autoAll, to the result', async ({ page }) => {
  await page.goto('/?bot=toad&debug&seed=3&botdelay=0');
  await expect(page.getByTestId('setup-screen')).toBeVisible();
  await page.getByTestId('btn-ready').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await dbg(page, (api) => api.autoAll('toad'));
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await dbg(page, (api) => api.reveal.skip());
  await expect(page.getByTestId('final-table')).toBeVisible();
  const totals = await dbg(page, (api) => api.view()!.result!.totals);
  await expect(page.getByTestId('total-0')).toHaveText(String(totals[0]));
  await expect(page.getByTestId('total-1')).toHaveText(String(totals[1]));
});

test('one phone, two seats, to the result', async ({ page }) => {
  await page.goto('/?hotseat&debug&seed=5');
  await page.getByTestId('btn-ready').click();
  await expect(page.getByTestId('hotseat-banner')).toBeVisible();
  const seats = new Set<number>();
  for (let i = 0; i < 4; i++) { seats.add(await dbg(page, (api) => api.state().seat)); await dbg(page, (api) => api.auto('toad')); }
  expect(seats.size).toBeGreaterThan(0);
  await dbg(page, (api) => api.autoAll('toad'));
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await dbg(page, (api) => api.reveal.skip());
  await expect(page.getByTestId('winner-banner')).toBeVisible();
  await page.getByTestId('btn-again').click();
  await expect(page.getByTestId('setup-screen')).toBeVisible();
});

test('the bot mode can also be started from the title by touch', async ({ page }) => {
  await page.goto('/?debug&botdelay=0');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.getByTestId('btn-bot-crone').click();
  await expect(page.getByTestId('setup-screen')).toBeVisible();
});
