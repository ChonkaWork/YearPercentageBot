import { expect, test } from '@playwright/test';
import { dbg2, open2, playByTaps2 } from './helpers2';

test('night switch: tapping «Нічний рейс» on a fresh profile persists across a reload', async ({ page }) => {
  await open2(page, 'debug', {}, null);
  await expect(page.getByTestId('rules-pax')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('rules-night').click();
  await expect(page.getByTestId('rules-night')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('rules-hint')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('rules-night')).toHaveAttribute('aria-pressed', 'true');
});

test('night solo: round 1 by taps with a special, no running total on screen, then to the end and the results match the engine', async ({ page }) => {
  test.setTimeout(120_000);
  await open2(page, 'debug&seed=11');
  await expect(page.getByTestId('rules-night')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toBeVisible();
  await expect(page.getByTestId('round2-label')).toContainText('1');
  expect((await dbg2(page, (api) => api.state().game?.seed))).toBe(11);
  expect(await dbg2(page, (api) => api.state().rules)).toBe('night');

  const drawn = await playByTaps2(page, { special: true });
  expect(drawn).toBeGreaterThan(1);
  expect(await dbg2(page, (api) => { const s = api.state(); return s.game?.players[s.seat].specialsUsed.length; })).toBe(1);
  await expect(page.getByTestId('done2-own')).toHaveAttribute('data-done', '1');

  // G3: no score ticket and no ledger total in the game screen (the notebook is the only place with numbers)
  for (const id of ['score-own', 'score-opp', 'ledger-total-own']) await expect(page.getByTestId('game2-screen').getByTestId(id)).toHaveCount(0);
  await expect(page.getByTestId('ledger')).toHaveCount(0);

  // the bot finishes its dice and round 2 starts
  await expect.poll(() => dbg2(page, (api) => api.state().game?.round), { timeout: 30_000 }).toBe(2);

  // fast: the bot's delays and the reveal collapse; stop once at the sealed overlay
  await dbg2(page, (api) => api.fast(true));
  await dbg2(page, (api) => api.playToSealed());
  await expect(page.getByTestId('sealed-overlay')).toBeVisible();
  expect(await dbg2(page, (api) => api.state().game?.phase)).toBe('sealed');
  for (const id of ['score-own', 'score-opp', 'ledger-total-own']) await expect(page.getByTestId('game2-screen').getByTestId(id)).toHaveCount(0);

  await dbg2(page, (api) => api.playToEnd());
  await expect(page.getByTestId('results2-screen')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('winner2')).toBeVisible();
  const final = await dbg2(page, (api) => api.state().game?.final);
  expect(final).toBeTruthy();
  await expect(page.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));
  await expect(page.getByTestId('ledger-total-opp')).toHaveAttribute('data-value', String(final![1].total));
  await expect(page.getByTestId('total2-own')).toHaveText(String(final![0].total));
  await expect(page.getByTestId('btn-rematch2')).toBeVisible();
});
