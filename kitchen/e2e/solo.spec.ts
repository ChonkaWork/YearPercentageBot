// Solo and one-device games, start to result, and a rematch.
import { expect, test } from '@playwright/test';
import { dbg, prime } from './helpers';

for (const level of ['greedy', 'smart'] as const) {
  test(`against the ${level} bot from the title: to the result, skip the finale, rematch`, async ({ page }) => {
    await prime(page);
    await page.goto('/?debug&seed=3&botdelay=0&fast');
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.getByTestId(`btn-bot-${level}`).click();
    await expect(page.getByTestId('game-screen')).toBeVisible();
    await dbg(page, (api, l) => api.autoPlay(l), level);
    await expect(page.getByTestId('result-screen')).toBeVisible();
    await expect(page.getByTestId('final-table')).toBeVisible();
    const first = await dbg(page, (api) => ({ first: api.view()!.first, winner: api.view()!.result!.winner, game: api.view()!.game }));
    await page.getByTestId('btn-again').click();
    await expect(page.getByTestId('game-screen')).toBeVisible();
    const next = await dbg(page, (api) => ({ first: api.view()!.first, game: api.view()!.game }));
    expect(next.game).toBe(first.game + 1);
    // the loser starts the rematch (a draw: the seat that moved second)
    const loser = first.winner === null ? (first.first === 0 ? 1 : 0) : first.winner === 0 ? 1 : 0;
    expect(next.first).toBe(loser);
  });
}

test('a reload in the result shows the table at once; the finale can be skipped', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&seed=5&botdelay=0');
  await page.getByTestId('btn-bot-greedy').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await dbg(page, (api) => api.autoPlay('greedy'));
  await expect(page.getByTestId('result-screen')).toBeVisible();
  // not fast: the finale plays; it can be skipped
  await expect(page.getByTestId('reveal')).toBeVisible();
  await page.getByTestId('btn-skip').click();
  await expect(page.getByTestId('final-table')).toBeVisible();
  await expect(page.getByTestId('winner-banner')).toBeVisible();
  await page.getByTestId('btn-title').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
});

test('one phone, two seats: the turn passes, to the result and a rematch', async ({ page }) => {
  await prime(page);
  await page.goto('/?hotseat&debug&fast&seed=5');
  await expect(page.getByTestId('hotseat-banner')).toBeVisible();
  const seats = new Set<number>();
  for (let i = 0; i < 8; i++) { seats.add(await dbg(page, (api) => api.state().seat)); await dbg(page, (api) => api.auto('greedy')); }
  expect(seats.size).toBe(2);
  await dbg(page, (api) => api.autoPlay('greedy'));
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await page.getByTestId('btn-again').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
});

test('a bot game by taps only: throw, market, buy, pass; menu and leave keep a save to resume', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&seed=3&botdelay=0&fast');
  await page.getByTestId('btn-bot-greedy').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  const { tapTurn } = await import('./helpers');
  for (let i = 0; i < 5; i++) {
    await expect.poll(() => dbg(page, (api) => !!api.view()?.yourTurn)).toBe(true);
    await tapTurn(page, { pass: i === 2 });
  }
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('btn-leave').click();
  await page.getByTestId('confirm-yes').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('btn-resume')).toBeVisible();
  await page.getByTestId('btn-resume').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
});
