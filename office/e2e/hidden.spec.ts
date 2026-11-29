import { expect, test } from '@playwright/test';
import { dbg, ID, seatBoth } from './helpers';

test('hidden: while A hires and reorders, B sees nothing but the ready tick; after both are ready both see the same battle', async ({ browser }) => {
  test.setTimeout(120_000);
  const { a, b, close } = await seatBoth(browser);
  try {
    const dom = (): Promise<string> => b.getByTestId(ID.game).innerHTML();
    const viewB = (): Promise<string> => dbg(b, (api) => JSON.stringify(api.view()));
    const domBefore = await dom();
    const viewBefore = await viewB();
    const rendersBefore = await dbg(b, (api) => JSON.stringify(api.state()));

    // A plays a recruit: hires, buys, floors, reorders (every intent but ready)
    const sent: string[] = [];
    for (let i = 0; i < 30; i++) {
      const it = await dbg(a, (api) => api.bot.next('manager'));
      if (it.t === 'ready') break;                       // stop before the bot readies: that tick is checked below
      await dbg(a, (api, x) => api.send(x), it);
      sent.push(it.t);
    }
    expect(sent.length).toBeGreaterThan(0);              // round 1 money buys one or two hires
    expect(await dbg(a, (api) => api.view()!.me.board.length)).toBeGreaterThan(0);
    await dbg(a, (api) => api.send({ t: 'freeze', on: true }));
    // B's page and view are untouched
    await a.waitForTimeout(300);
    expect(await viewB()).toBe(viewBefore);
    expect(await dom()).toBe(domBefore);
    expect(await dbg(b, (api) => JSON.stringify(api.state()))).toBe(rendersBefore);

    // A is ready: the only change B sees is the tick
    await dbg(a, (api) => api.send({ t: 'ready', on: true }));
    await expect(b.getByTestId(ID.opponentChip)).toHaveAttribute('data-ready', 'true');
    const after = JSON.parse(await viewB()) as { opp: { ready: boolean } };
    expect(after.opp.ready).toBe(true);
    after.opp.ready = false;
    expect(JSON.stringify(after)).toBe(viewBefore);

    // B plays and is ready: both get the same battle
    await dbg(b, (api) => api.bot.turn('manager'));
    for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.view()!.battle !== null)).toBe(true);
    const ba = await dbg(a, (api) => JSON.stringify(api.view()!.battle));
    const bb = await dbg(b, (api) => JSON.stringify(api.view()!.battle));
    expect(bb).toBe(ba);
    for (const p of [a, b]) await expect(p.getByTestId(ID.battle)).toBeVisible();
    expect(await dbg(b, (api) => api.battle.beats())).toBe(await dbg(a, (api) => api.battle.beats()));
    expect(await dbg(a, (api) => api.battle.beats())).toBeGreaterThan(3);
    // the battle is the reveal: each phone now sees the other office as it fielded it
    const oppA = await dbg(a, (api) => api.view()!.opp.board.length);
    expect(oppA).toBe(await dbg(b, (api) => api.view()!.me.board.length));
  } finally {
    await close();
  }
});
