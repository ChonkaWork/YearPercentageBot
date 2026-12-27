// Connection: a cut shows the banner and comes back to the same state; a reload keeps the seat; the hub restarts; a reload in the wall phase
// of a free-stove game reopens the chooser. Own hubs on E2E_PORT + 3 and + 4.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { dbg, ID, mustAct, phase, playBoth, seatTwo, startOwnHub } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4295);

test('a cut, a reload and a hub restart keep the game', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'kahli-e2e-rc-'));
  let hub = await startOwnHub({ port: PORT + 3, data, seed: 21 });
  try {
    const { a, b, close } = await seatTwo(browser, { base: hub.base });
    for (let i = 0; i < 6; i++) for (const p of [a, b]) if (await mustAct(p)) await dbg(p, (api) => api.auto('greedy'));
    const snap = async (p: typeof a): Promise<string> => JSON.stringify(await dbg(p, (api) => { const v = api.view()!; return [v.seq, v.you, v.round, v.trays, v.players]; }));
    const before = await snap(a);
    await dbg(a, (api) => api.net.cut(3000));
    await expect(a.getByTestId(ID.banner)).toBeVisible();
    await expect(a.getByTestId(ID.banner)).toHaveCount(0, { timeout: 15_000 });
    await expect.poll(() => snap(a)).toBe(before);
    // reload: the same seat and state
    const seat = await dbg(a, (api) => api.view()!.you);
    await a.reload();
    await a.waitForFunction(() => '__kahli' in window);
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect.poll(() => dbg(a, (api) => api.view()?.you)).toBe(seat);
    await expect.poll(() => snap(a)).toBe(before);
    // the hub restarts
    await hub.stop();
    await expect(a.getByTestId(ID.banner)).toBeVisible({ timeout: 15_000 });
    hub = await startOwnHub({ port: PORT + 3, data });
    await expect(a.getByTestId(ID.banner)).toHaveCount(0, { timeout: 20_000 });
    await expect.poll(() => snap(a), { timeout: 20_000 }).toBe(before);
    await expect.poll(() => dbg(b, (api) => api.state().link === 'online' && api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
    await close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});

test('free stove: a reload in the wall phase reopens the chooser', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'kahli-e2e-rf-'));
  const hub = await startOwnHub({ port: PORT + 4, data, seed: 31 });
  try {
    const { a, b, close } = await seatTwo(browser, { base: hub.base, free: true });
    let asked: typeof a | null = null;
    for (let g = 0; g < 600 && !asked; g++) {
      for (const p of [a, b]) {
        const wall = await dbg(p, (api) => { const v = api.view()!; return v.phase === 'wall' && v.toPlace[v.you] !== null; });
        if (wall) { asked = p; break; }
        if (await mustAct(p)) await dbg(p, (api) => api.auto('greedy'));
      }
      if (!asked) await a.waitForTimeout(20);
    }
    expect(asked).not.toBeNull();
    const page = asked!;
    await page.reload();
    await page.waitForFunction(() => '__kahli' in window);
    await expect(page.getByTestId('place-chooser')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('place-chooser').getByTestId(ID.confirm).count();
    await playBoth(a, b);
    expect(await phase(a)).toBe('done');
    await close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});
