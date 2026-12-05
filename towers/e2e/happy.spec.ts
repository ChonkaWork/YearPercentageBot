// Two phones over the hub on the 3D board, with and without charms: lobby, draft, setup by taps, the first two turns by taps on the
// canvas, then autoplay to the result; both phones agree; the log; the rematch starts with the loser.
import { expect, test, type Page } from '@playwright/test';
import { bothPick, setupByTaps, turnByTaps, waitIdle, whoHasTheTurn } from './flows';
import { dbg, ID, playBoth, seatTwo } from './helpers';

async function finishAndRematch(a: Page, b: Page): Promise<void> {
  await playBoth(a, b);
  await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
  await expect(b.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
  const [ra, rb] = await Promise.all([a, b].map((p) => dbg(p, (api) => api.view()!.result)));
  expect(ra).toEqual(rb);
  const winnerPage = ra!.winner === (await dbg(a, (api) => api.view()!.you)) ? a : b;
  await expect(winnerPage.getByTestId('result-title')).toHaveText('Перемога!');
  await expect(winnerPage === a ? b.getByTestId('result-title') : a.getByTestId('result-title')).toHaveText('Цього разу пішки');
  // the log sheet has one line per record of the final view
  const n = await dbg(a, (api) => api.view()!.log.length);
  await a.getByTestId('btn-show-board').click();
  await a.getByTestId('btn-log').click();
  await expect(a.getByTestId('log-line')).toHaveCount(n);
  await a.getByTestId('log-sheet-close').click();
  await a.getByTestId('btn-show-result').click();
  // the rematch: both tap «Ще раз на гору»; the loser moves first
  const loser = ra!.winner === 0 ? 1 : 0;
  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toBeDisabled();
  await expect(b.getByTestId('again-partner')).toBeVisible();
  await b.getByTestId(ID.again).click();
  await expect.poll(async () => dbg(a, (api) => api.view()!.game)).toBe(1);
  expect(await dbg(a, (api) => api.view()!.first)).toBe(loser);
  await expect(a.getByTestId(ID.result)).toBeHidden();
  await expect(b.getByTestId(ID.result)).toBeHidden();
}

test('two phones, base game on the 3D board: setup and two turns by taps, autoplay, the same winner, rematch', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  try {
    await expect(a.getByTestId(ID.board)).toHaveAttribute('data-board-kind', '3d');
    await expect(a.getByTestId('chip-charm-0')).toHaveCount(0);
    await setupByTaps(a, b);
    for (let i = 0; i < 2; i++) await turnByTaps(await whoHasTheTurn(a, b));
    expect(await dbg(a, (api) => api.view()!.turnNo)).toBe(2);
    await finishAndRematch(a, b);
  } finally { await close(); }
});

test('two phones with charms on the 3D board: the draft by taps, chips, setup and turns by taps, autoplay, rematch', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { charms: true });
  try {
    await expect(a.getByTestId(ID.pick)).toBeVisible();
    await bothPick(a, b);
    await expect(a.getByTestId(ID.board)).toHaveAttribute('data-board-kind', '3d');
    for (const p of [a, b]) {
      await expect(p.getByTestId('chip-charm-0')).toHaveAttribute('data-state', 'ready');
      await expect(p.getByTestId('chip-charm-1')).toHaveAttribute('data-state', 'ready');
    }
    await setupByTaps(a, b);
    for (let i = 0; i < 2; i++) await turnByTaps(await whoHasTheTurn(a, b));
    await waitIdle(a);
    await finishAndRematch(a, b);
  } finally { await close(); }
});
