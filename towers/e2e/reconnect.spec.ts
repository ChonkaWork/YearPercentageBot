// Reconnect: a cut of the socket, a page reload, and a hub restart in the middle of a game; a half-composed turn survives a cut.
import { expect, test, type Page } from '@playwright/test';
import { bothPick, setupByTaps, whoHasTheTurn } from './flows';
import { ownHub } from './flows';
import { dbg, ID, playBoth, seatTwo } from './helpers';

const sig = (p: Page) => dbg(p, (api) => { const v = api.view()!; return { seat: v.you, seq: v.seq, board: v.board, witches: v.witches, phase: v.phase }; });

test('a cut mid-game: the banner shows, the state is the same afterwards, a half-composed turn survives', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { charms: true });
  try {
    await bothPick(a, b);
    await setupByTaps(a, b);
    const m = await whoHasTheTurn(a, b);
    const other = m === a ? b : a;
    // a half-composed turn: the witch and a step
    const first = await dbg(m, (api) => { const v = api.view()!; const s = api.turn.options().next.find((x) => x.k === 'move' && !x.charm)!; api.turn.tap(v.witches[v.you][s.w]); api.turn.tap(s.c); return s; });
    const before = await sig(m);
    await dbg(m, (api) => api.net.cut(2500));
    await expect(m.getByTestId(ID.banner)).toBeVisible();
    await expect(m.getByTestId(ID.banner)).toBeHidden({ timeout: 15_000 });
    expect(await sig(m)).toEqual(before);
    const c = await dbg(m, (api) => api.turn.state()!);
    expect(c.steps).toHaveLength(1);
    expect(c.steps[0].c).toBe(first.c);
    await expect(other.getByTestId(ID.game)).toBeVisible();
    await expect(m.getByTestId(ID.confirm)).toBeDisabled();       // the build is still to come
    await playBoth(a, b);
    await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
  } finally { await close(); }
});

test('a reload mid-game keeps the seat and the state', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  try {
    await setupByTaps(a, b);
    await playBoth(a, b, { every: 6, between: async (n) => { if (n === 12) throw new Error('stop'); } }).catch(() => {});
    await expect.poll(async () => (await sig(a)).seq === (await sig(b)).seq).toBe(true);
    const sa = await sig(a);
    const sb = await sig(b);
    await b.reload();
    await b.waitForFunction(() => '__towers' in window);
    await expect(b.getByTestId(ID.game)).toBeVisible({ timeout: 15_000 });
    expect(await sig(b)).toEqual(sb);
    expect((await sig(a)).seq).toBe(sa.seq);
    await playBoth(a, b);
    await expect(b.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
  } finally { await close(); }
});

test('the hub restarts mid-game and the same game goes on with its charms', async ({ browser }) => {
  const hub = ownHub(4446, '.rooms-e2e-restart');
  await hub.start();
  try {
    const { a, b, close } = await seatTwo(browser, { charms: true, base: hub.base });
    try {
      await bothPick(a, b);
      await setupByTaps(a, b);
      await playBoth(a, b, { every: 4, between: async (n) => { if (n >= 8) throw new Error('stop'); } }).catch(() => {});
      await expect.poll(async () => (await sig(a)).seq === (await sig(b)).seq).toBe(true);
      const before = await sig(a);
      await hub.stop();
      await expect(a.getByTestId(ID.banner)).toBeVisible({ timeout: 15_000 });
      await hub.start();
      await expect(a.getByTestId(ID.banner)).toBeHidden({ timeout: 30_000 });
      await expect(b.getByTestId(ID.banner)).toBeHidden({ timeout: 30_000 });
      expect(await sig(a)).toEqual(before);
      expect((await sig(b)).seq).toBe(before.seq);
      await playBoth(a, b);
      await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
      expect(await dbg(a, (api) => api.view()!.opts.powers)).toBe(true);
    } finally { await close(); }
  } finally {
    await hub.stop();
  }
});
