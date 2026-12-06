// A dropped connection, a reload and a hub restart: the night goes on from where it was, and the medium still never sees the target.
import { expect, test } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MANNER_UK, MOTIF_UK, PALETTE_UK } from '../src/content/uk';
import { dbg, dismissRole, ID, phase, playBoth, roles, seatTwo, tapSend, toResult, watchSecrets, closeZoom } from './helpers';

const NAMES = [...Object.values(MOTIF_UK), ...Object.values(PALETTE_UK), ...Object.values(MANNER_UK).map((m) => m.name)];

test('net.cut: the banner shows, the same state comes back; a reload on the medium keeps seat and dreams and no target; a reload on the ghost keeps hand and target', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await dismissRole(a); await dismissRole(b);
  const { ghost, medium } = await roles(a, b);
  const leaks = await watchSecrets(medium, NAMES);
  await tapSend(ghost);
  await closeZoom(medium);
  await expect(medium.getByTestId(ID.dream(1))).toBeVisible();

  // the medium's connection drops for three seconds
  const before = await dbg(medium, (api) => JSON.stringify(api.view()));
  await dbg(medium, (api) => api.net.cut(3000));
  await expect(medium.getByTestId(ID.banner)).toBeVisible();
  await expect(medium.getByTestId(ID.banner)).toHaveCount(0, { timeout: 15_000 });
  expect(await dbg(medium, (api) => JSON.stringify(api.view()))).toBe(before);

  // reload on the medium
  const seat = await dbg(medium, (api) => api.state().seat);
  await medium.reload();
  await medium.waitForFunction(() => '__seance' in window);
  await expect.poll(() => dbg(medium, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
  expect(await dbg(medium, (api) => api.state().seat)).toBe(seat);
  expect(await dbg(medium, (api) => JSON.stringify(api.view()))).toBe(before);
  await expect(medium.getByTestId(ID.game)).toHaveAttribute('data-role', 'medium');
  await expect(medium.getByTestId(ID.dream(1))).toBeVisible();
  await expect(medium.locator('[data-target]')).toHaveCount(0);
  expect(await dbg(medium, (api) => api.target())).toBeNull();
  const again = await watchSecrets(medium, NAMES);

  // reload on the ghost: the same hand, the same target
  const gv = await dbg(ghost, (api) => ({ hand: api.view()!.hand, target: api.target(), seq: api.view()!.seq }));
  await ghost.reload();
  await ghost.waitForFunction(() => '__seance' in window);
  await expect.poll(() => dbg(ghost, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
  expect(await dbg(ghost, (api) => ({ hand: api.view()!.hand, target: api.target(), seq: api.view()!.seq }))).toEqual(gv);
  await expect(ghost.locator('[data-target=true]')).toHaveCount(1);
  expect(await leaks()).toEqual([]);
  expect(await again()).toEqual([]);
  await s.close();
});

test('a hub restart in the middle: both phones rejoin, the room keeps its code 1111, the game finishes', async ({ browser }) => {
  const port = Number(process.env.E2E_PORT_RESTART ?? 4386);
  const data = mkdtempSync(join(tmpdir(), 'seance-e2e-'));
  let hub: ChildProcess | null = null;
  const start = async (): Promise<void> => {
    hub = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/hub.ts', '--port', String(port), '--host', '127.0.0.1', '--no-qr', '--data', data, '--seed', '11'], { stdio: 'ignore' });
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) return; } catch { /* not yet */ }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('the hub did not start');
  };
  const stop = async (): Promise<void> => {
    const h = hub;
    if (!h) return;
    hub = null;
    await new Promise<void>((ok) => { h.once('exit', () => ok()); h.kill('SIGTERM'); });
  };
  await start();
  try {
    const base = `http://127.0.0.1:${port}`;
    const s = await seatTwo(browser, ['Оля', 'Андрій'], base);
    expect(s.code).toBe('1111');
    let restarted = false;
    let reloaded = false;
    await playBoth(s.a, s.b, {
      every: 3,
      between: async (n) => {
        if (n >= 6 && !restarted) {
          restarted = true;
          const before = await dbg(s.a, (api) => JSON.stringify(api.view()));
          await stop();
          await expect(s.a.getByTestId(ID.banner)).toBeVisible({ timeout: 10_000 });
          await start();
          await expect.poll(() => dbg(s.a, (api) => api.state().connected.every(Boolean)), { timeout: 25_000 }).toBe(true);
          await expect.poll(() => dbg(s.b, (api) => api.state().connected.every(Boolean)), { timeout: 25_000 }).toBe(true);
          expect(await dbg(s.a, (api) => JSON.stringify(api.view()))).toBe(before);
          await expect(s.a.getByTestId(ID.banner)).toHaveCount(0);
        } else if (n >= 9 && !reloaded) {
          reloaded = true;
          const seat = await dbg(s.b, (api) => api.state().seat);
          await s.b.reload();
          await s.b.waitForFunction(() => '__seance' in window);
          await expect.poll(() => dbg(s.b, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
          expect(await dbg(s.b, (api) => api.state().seat)).toBe(seat);
        }
      },
    });
    expect(restarted && reloaded).toBe(true);
    expect(await phase(s.a)).toBe('done');
    expect(await phase(s.b)).toBe('done');
    await toResult(s.a);
    await toResult(s.b);
    await expect(s.a.getByTestId(ID.result)).toBeVisible();
    await s.close();
  } finally {
    await stop();
    rmSync(data, { recursive: true, force: true });
  }
});
