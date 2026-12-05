// WS1: the three ways to play on the flat board: two phones over the hub (with and without charms), one phone against the bot
// (worker), and the rematch. WS3 adds the 3D versions (happy, bot, reconnect, layout).
import { expect, test } from '@playwright/test';
import { dbg, ID, playBoth, prime, seatTwo, tapCell } from './helpers';

test('two phones over the hub, base game: lobby, setup by taps, play to the result, rematch with the loser first', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { query: 'debug&flat' });
  try {
    await expect(a.getByTestId(ID.board)).toHaveAttribute('data-board-kind', 'flat');
    // the four setup placements by real taps, on whichever phone has the turn
    for (const c of [6, 8, 16, 18]) {
      const mover = (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
      await expect(mover.getByTestId(ID.confirm)).toBeVisible();
      await tapCell(mover, c);
      await mover.getByTestId(ID.confirm).click();
      await expect.poll(async () => dbg(mover, (api) => api.view()!.yourTurn)).toBe(false);
    }
    expect(await dbg(a, (api) => api.view()!.phase)).toBe('play');
    // one full turn by taps on the phone that has it, then autoplay
    const mover = (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
    const opts = await dbg(mover, (api) => { const v = api.view()!; api.turn.tap(v.witches[v.you][0]); api.turn.undo(); api.turn.undo(); return api.turn.options(); });
    expect(opts.next.length).toBeGreaterThan(0);
    await playBoth(a, b);
    await expect(a.getByTestId(ID.result)).toBeVisible();
    await expect(b.getByTestId(ID.result)).toBeVisible();
    const [ra, rb] = await Promise.all([a, b].map((p) => dbg(p, (api) => api.view()!.result)));
    expect(ra).toEqual(rb);
    const loser = ra!.winner === 0 ? 1 : 0;
    await a.getByTestId(ID.again).click();
    await expect(a.getByTestId(ID.again)).toBeDisabled();
    await b.getByTestId(ID.again).click();
    await expect.poll(async () => dbg(a, (api) => api.view()!.game)).toBe(1);
    expect(await dbg(a, (api) => api.view()!.first)).toBe(loser);
    await expect(a.getByTestId(ID.result)).toBeHidden();
  } finally {
    await close();
  }
});

test('two phones over the hub with charms: the room list shows them, both pick by taps, then the game is played out', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { charms: true, query: 'debug&flat' });
  try {
    // the second player picks first
    const pickers = (await dbg(a, (api) => api.view()!.yourTurn)) ? [a, b] : [b, a];
    for (const p of pickers) {
      const id = await dbg(p, (api) => api.view()!.offer[0]);
      await expect(p.getByTestId(ID.pick1(id))).toBeVisible();
      await p.getByTestId(ID.pick1(id)).click();
    }
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect(b.getByTestId(ID.game)).toBeVisible();
    const powers = await dbg(a, (api) => api.view()!.powers);
    expect(powers.every((x) => x !== null)).toBe(true);
    await playBoth(a, b);
    await expect(a.getByTestId(ID.result)).toBeVisible();
    expect(await dbg(a, (api) => api.view()!.opts.powers)).toBe(true);
  } finally {
    await close();
  }
});

test('the charm button spends the charm by taps (Black cat on a loaded position)', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&flat&hotseat&charms=1');
  await expect(page.getByTestId(ID.pick)).toBeVisible();
  // hot seat: the seat to move picks; whoever picks, then set the position by hand
  const { position } = await import('../src/game/fixtures');
  const g = position({ powers: ['kit', null], witches: [[12, 0], [24, 4]] });
  await dbg(page, (api, s) => api.local.load(s), g);
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await expect(page.getByTestId(ID.charm)).toBeVisible();
  await expect(page.getByTestId(ID.charm)).toBeDisabled();        // nothing to spend it on before the first step
  await tapCell(page, 12);
  await tapCell(page, 13);
  await expect(page.getByTestId(ID.charm)).toBeEnabled();
  await page.getByTestId(ID.charm).click();
  await expect(page.getByTestId(ID.charm)).toHaveText('Без чарів');
  await tapCell(page, 14);
  expect((await dbg(page, (api) => api.turn.state()!.steps)).map((s) => s.k)).toEqual(['move', 'move']);
  await expect(page.getByTestId(ID.confirm)).toBeEnabled();
  await page.getByTestId(ID.confirm).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.log.at(-1)?.charm)).toBe(true);
});

test('a bot game: the bot thinks in a worker, the human plays by taps, autoPlay reaches the result', async ({ page }) => {
  await prime(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __workers: number; Worker: typeof Worker };
    w.__workers = 0;
    const Orig = w.Worker;
    w.Worker = class extends Orig { constructor(...args: ConstructorParameters<typeof Worker>) { super(...args); w.__workers++; } };
  });
  await page.goto('/?debug&flat&seed=3');
  await page.getByTestId(ID.botStrong).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  // the bot may place first; the human places by taps
  for (let i = 0; i < 2; i++) {
    await expect.poll(async () => dbg(page, (api) => api.view()!.yourTurn), { timeout: 5000 }).toBe(true);
    const free = await dbg(page, (api) => { const v = api.view()!; return [...Array(25).keys()].filter((c) => !v.witches.flat().includes(c)).slice(10, 12); });
    await tapCell(page, free[i % free.length]);
    await page.getByTestId(ID.confirm).click();
  }
  // while the bot answers the page stays interactive and says so
  await expect.poll(async () => dbg(page, (api) => api.state().botThinking), { timeout: 3000 }).toBe(true);
  await expect(page.getByTestId('turn-chip')).toContainText('Баба Явдоха');
  expect(await page.evaluate(() => (window as unknown as { __workers: number }).__workers)).toBeGreaterThan(0);
  await dbg(page, (api) => api.autoPlay('greedy'));
  await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 60_000 });
  await page.getByTestId(ID.again).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.game)).toBe(1);
});
