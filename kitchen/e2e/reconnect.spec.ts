// A dropped socket and a reload: the same seat, the same state, no replayed animation.
import { expect, test } from '@playwright/test';
import { dbg, seatTwo, seqOf, shownPurses, tapTurn, myTurn } from './helpers';

test('net.cut: banner on the cut phone, partner-away on the other, the same state after', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  try {
    // a few turns by taps so there is something to lose
    for (let i = 0; i < 3; i++) {
      const p = (await myTurn(a)) ? a : b;
      await tapTurn(p);
      await expect.poll(async () => `${await seqOf(a)}/${await seqOf(b)}`).toMatch(/^(\d+)\/\1$/);
    }
    const before = await dbg(a, (api) => api.view()!);
    await dbg(a, (api) => api.net.cut(3000));
    await expect(a.getByTestId('net-banner')).toBeVisible({ timeout: 6000 });
    await expect(a.getByTestId('net-banner')).toHaveAttribute('data-kind', 'reconnecting');
    await expect(b.getByTestId('net-banner')).toHaveAttribute('data-kind', 'partner-away', { timeout: 8000 });
    // sheets stay usable while the game waits
    await a.getByTestId('btn-market').click();
    await expect(a.getByTestId('market-sheet')).toBeVisible();
    await a.getByTestId('market-sheet-close').click();
    await expect(a.getByTestId('net-banner')).toHaveCount(0, { timeout: 15000 });
    await expect(b.getByTestId('net-banner')).toHaveCount(0, { timeout: 15000 });
    const after = await dbg(a, (api) => api.view()!);
    expect(after.you).toBe(before.you);
    expect(after.seq).toBe(before.seq);
    expect(after.coins).toEqual(before.coins);
    // and the game goes on
    const p = (await myTurn(a)) ? a : b;
    await tapTurn(p);
    await expect.poll(async () => `${await seqOf(a)}/${await seqOf(b)}`).toMatch(/^(\d+)\/\1$/);
  } finally { await close(); }
});

test('a reload keeps the seat and the state and replays nothing', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  try {
    for (let i = 0; i < 3; i++) {
      const p = (await myTurn(a)) ? a : b;
      await tapTurn(p);
      await expect.poll(async () => `${await seqOf(a)}/${await seqOf(b)}`).toMatch(/^(\d+)\/\1$/);
    }
    const before = await dbg(a, (api) => api.view()!);
    const dice = await a.getByTestId('board').getAttribute('data-dice');
    await a.reload();
    await a.waitForFunction(() => '__kitchen' in window);
    await expect(a.getByTestId('game-screen')).toBeVisible();
    const after = await dbg(a, (api) => api.view()!);
    expect(after.you).toBe(before.you);
    expect(after.seq).toBe(before.seq);
    expect(after.coins).toEqual(before.coins);
    // no animation: the queue is empty at once, the board shows the same throw, no coins in the air
    expect(await dbg(a, (api) => api.anim.shownSeq())).toBe(before.last!.seq);
    await expect(a.getByTestId('board')).toHaveAttribute('data-dice', dice ?? '');
    await expect(a.getByTestId('board')).toHaveAttribute('data-rolling', '0');
    expect(await a.locator('.flycoin').count()).toBe(0);
    expect(await shownPurses(a)).toEqual(after.coins);
  } finally { await close(); }
});
