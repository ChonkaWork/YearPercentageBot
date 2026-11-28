import { expect, test } from '@playwright/test';
import { dbg, open, pickWillowByTaps, playByTaps } from './helpers';

test('solo: round 1 by taps, then to the end and the results match the engine', async ({ page }) => {
  await open(page, 'debug&seed=7');
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await expect(page.getByTestId('round-label')).toContainText('1');

  const g0 = await dbg(page, (api) => api.state().game);
  expect(g0?.seed).toBe(7);
  if (g0?.phase === 'willow') await pickWillowByTaps(page);
  await expect.poll(() => dbg(page, (api) => api.state().game?.phase)).toBe('place');
  const drawn = await playByTaps(page);
  expect(drawn).toBeGreaterThan(0);
  expect(await dbg(page, (api) => api.state().game?.players[0].done)).toBe(true);
  await expect(page.getByTestId('done-own')).toHaveAttribute('data-done', '1');
  // the bot finishes its dice and the next round starts
  await expect.poll(() => dbg(page, (api) => api.state().game?.round), { timeout: 30_000 }).toBe(2);

  await dbg(page, (api) => api.fast(true));
  await dbg(page, (api) => api.playToEnd());
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('winner')).toBeVisible();
  const final = await dbg(page, (api) => api.state().game?.final);
  expect(final).toBeTruthy();
  await expect(page.getByTestId('total-own')).toHaveText(String(final![0].total));
  await expect(page.getByTestId('total-opp')).toHaveText(String(final![1].total));
  await expect(page.getByTestId('btn-rematch')).toBeVisible();
});
