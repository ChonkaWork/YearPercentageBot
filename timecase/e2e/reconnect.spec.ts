// Reconnecting (docs/PLAN.md 3.7, 8): net.cut on one phone, a page reload, and a hub restart in the middle of the case.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { fmt, UK } from '../src/content/uk';
import { dbg, ID, ownHub, phase, playBoth, readyBoth, seatTwo, stepUntil } from './helpers';

test('net.cut: the banner shows on both phones, the game goes on, the partner is welcomed back', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  await dbg(a, (api) => api.send({ t: 'hands', h: 2, m: 15 }));
  await dbg(a, (api) => { api.net.cut(3000); });
  await expect(a.getByTestId(ID.banner)).toContainText(UK.reconnecting);
  await expect(b.getByTestId(ID.banner)).toContainText(fmt(UK.partnerAway, { name: 'Оля' }));
  // the partner can still act meanwhile, and the game is usable on both
  await expect(b.getByTestId(ID.game)).toBeVisible();
  await dbg(b, (api) => api.send({ t: 'mark', suspect: api.view()!.suspects[0].id, mark: 1 }));
  await expect(a.getByTestId(ID.banner)).toHaveCount(0, { timeout: 15_000 });
  await expect(b.getByTestId(ID.banner)).toHaveCount(0, { timeout: 15_000 });
  await expect(b.getByTestId('toast')).toContainText(fmt(UK.partnerBack, { name: 'Оля' }));
  expect(await dbg(a, (api) => api.view()!.suspects[0].mark)).toBe(1);   // the change made while away arrived
  const n = await playBoth(a, b);
  expect(n).toBeGreaterThan(30);
  await expect(a.getByTestId(ID.result)).toBeVisible();
  await s.close();
});

test('a reload rejoins by itself, in the brief and in the game', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  const brief = await dbg(a, (api) => JSON.stringify(api.view()));
  await a.reload();
  await expect(a.getByTestId(ID.brief)).toBeVisible({ timeout: 15_000 });
  expect(await dbg(a, (api) => JSON.stringify(api.view()))).toBe(brief);
  await readyBoth(a, b);
  await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.mine.opened)) >= 4);
  const play = await dbg(a, (api) => JSON.stringify(api.view()));
  await b.reload();
  await a.reload();
  await expect(a.getByTestId(ID.game)).toBeVisible({ timeout: 15_000 });
  await expect(b.getByTestId(ID.game)).toBeVisible({ timeout: 15_000 });
  expect(await dbg(a, (api) => JSON.stringify(api.view()))).toBe(play);
  await expect(a.getByTestId('side-chip')).toContainText('Ніч');
  await s.close();
});

test('a hub restart in the middle: both phones come back with the same hands, drawers and stash', async ({ browser }) => {
  const port = Number(process.env.E2E_PORT_RESTART2 ?? 4379);
  const data = mkdtempSync(join(tmpdir(), 'timecase-e2e-wsa-'));
  const hub = ownHub(port, data);
  await hub.start();
  try {
    const s = await seatTwo(browser, ['Оля', 'Андрій'], `http://127.0.0.1:${port}`);
    const { a, b } = s;
    await readyBoth(a, b);
    await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.canStash)) && (await dbg(a, (api) => api.view()!.available.length)) === 0);
    await dbg(a, (api) => api.send({ t: 'stash', item: 'heart' }));
    await dbg(a, (api) => api.send({ t: 'hands', h: 7, m: 20 }));
    const wants = await Promise.all([a, b].map((p) => dbg(p, (api) => JSON.stringify(api.view()))));
    await hub.stop();
    await expect(a.getByTestId(ID.banner)).toBeVisible({ timeout: 15_000 });
    await expect(b.getByTestId(ID.banner)).toBeVisible({ timeout: 15_000 });
    await hub.start();
    for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.state().link === 'online' && api.state().connected.every(Boolean)), { timeout: 25_000 }).toBe(true);
    await expect(a.getByTestId(ID.banner)).toHaveCount(0);
    expect(await Promise.all([a, b].map((p) => dbg(p, (api) => JSON.stringify(api.view()))))).toEqual(wants);
    expect(await dbg(b, (api) => api.view()!.clock.drawerItem?.id)).toBe('heart');
    expect(await dbg(b, (api) => api.view()!.clock.hands)).toEqual({ h: 7, m: 20 });
    await playBoth(a, b);
    expect(await phase(a)).toBe('done');
    await s.close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});
