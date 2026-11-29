import { expect, test } from '@playwright/test';
import { createNightRoom, dbg2, joinFromList, tapDie2, twoPlayers2 } from './helpers2';

test('hidden information: B sees none of A\'s pieces of the current round until both are done', async ({ browser }) => {
  test.setTimeout(120_000);
  const { a, b, close } = await twoPlayers2(browser);
  try {
    const code = await createNightRoom(a);
    await joinFromList(b, code);
    await expect(a.getByTestId('game2-screen')).toBeVisible();
    await expect(b.getByTestId('game2-screen')).toBeVisible();

    const mini = b.getByTestId('board2-opp-mini').locator('[data-piece]');
    await expect(mini).toHaveCount(0);

    expect(await tapDie2(a, 0)).toBe(true);
    expect(await tapDie2(a, 1)).toBe(true);
    await expect(a.getByTestId('done2-own')).toContainText('2/4');
    // B learns the count only
    await expect(b.getByTestId('done2-opp')).toContainText('2/4');
    expect(await dbg2(b, (api) => api.state().game?.players[0].pending.length)).toBe(0);
    expect(await dbg2(b, (api) => api.state().game?.players[0].pieces.length)).toBe(0);
    await expect(mini).toHaveCount(0);

    // A finishes and presses Done, B plays its round; the round ends and B's mini board shows A's pieces
    await dbg2(a, (api) => api.playRound());
    await expect(a.getByTestId('done2-own')).toHaveAttribute('data-done', '1');
    await expect(b.getByTestId('done2-opp')).toHaveAttribute('data-done', '1');
    await expect(mini).toHaveCount(0);   // still hidden: B has not pressed Done
    await dbg2(b, (api) => api.playRound());
    const mine = await dbg2(a, (api) => api.state().game?.players[0].pieces.length);
    expect(mine).toBeGreaterThanOrEqual(3);
    await expect.poll(() => dbg2(b, (api) => api.state().game?.round), { timeout: 20_000 }).toBe(2);
    await expect(mini).toHaveCount(mine!);
  } finally { await close(); }
});
