// Step 0 smoke (docs/PLAN.md 14): the shell, the hub and the debug API play whole games. WS-B adds the real specs next to this one.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { dbg, ID, openPhone, phase, playBoth, seatTwo } from './helpers';

test('two phones finish a game through auto()', async ({ browser }) => {
  const s = await seatTwo(browser);
  await playBoth(s.a, s.b);
  await expect(s.a.getByTestId(ID.result)).toBeVisible();
  await expect(s.b.getByTestId(ID.result)).toBeVisible();
  const [ra, rb] = await Promise.all([s.a, s.b].map((p) => dbg(p, (api) => api.view()!.result)));
  expect(ra).toEqual(rb);
  // «Ще один ярмарок» on both starts game 1
  await s.a.getByTestId(ID.again).click();
  await s.b.getByTestId(ID.again).click();
  await expect.poll(() => dbg(s.a, (api) => api.view()!.game)).toBe(1);
  await expect(s.a.getByTestId(ID.game)).toBeVisible();
  await s.close();
});

test('a game survives a hub restart and a page reload', async ({ browser }) => {
  const port = Number(process.env.E2E_PORT_RESTART ?? 4266);
  const data = mkdtempSync(join(tmpdir(), 'pysanky-e2e-'));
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
    let restarted = false;
    let reloaded = false;
    await playBoth(s.a, s.b, {
      every: 6,
      between: async (n) => {
        if (n >= 12 && !restarted) {
          restarted = true;
          await stop();
          await start();
          await expect.poll(() => dbg(s.a, (api) => api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
          await expect.poll(() => dbg(s.b, (api) => api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
        } else if (n >= 24 && !reloaded) {
          reloaded = true;
          const before = await dbg(s.b, (api) => ({ seat: api.state().seat, seq: api.view()!.seq }));
          await s.b.reload();
          await s.b.waitForFunction(() => '__pysanky' in window);
          await expect.poll(() => dbg(s.b, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
          expect(await dbg(s.b, (api) => api.state().seat)).toBe(before.seat);
          expect(await dbg(s.b, (api) => api.view()!.seq)).toBeGreaterThanOrEqual(before.seq);
        }
      },
    });
    expect(restarted && reloaded).toBe(true);
    expect(await phase(s.a)).toBe('done');
    expect(await phase(s.b)).toBe('done');
    await s.close();
  } finally {
    await stop();
    rmSync(data, { recursive: true, force: true });
  }
});

test('?bot=greedy, ?bot=strong and ?hotseat start local games that autoPlay() finishes', async ({ browser }) => {
  for (const q of ['debug&bot=greedy&botdelay=0', 'debug&bot=strong&botdelay=0', 'debug&hotseat']) {
    const { page, close } = await openPhone(browser, 'Оля', q);
    await expect(page.getByTestId(ID.game).or(page.getByTestId(ID.result))).toBeVisible();
    const n = await dbg(page, (api) => api.autoPlay());
    expect(n).toBeGreaterThan(10);
    await expect(page.getByTestId(ID.result)).toBeVisible();
    await close();
  }
});
