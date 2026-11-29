import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { RULES } from '../src/shared/constants';
import { dbg, finishRound, ID, seatBoth } from './helpers';

test('reconnect: net.cut mid-recruit keeps coins, board and market; the banner shows and heals; a reloaded page keeps its seat', async ({ browser }) => {
  test.setTimeout(120_000);
  const { a, b, close } = await seatBoth(browser);
  try {
    await finishRound(a, b);
    for (let i = 0; i < 6; i++) await dbg(a, (api) => api.bot.step('manager'));
    const keep = await dbg(a, (api) => JSON.stringify(api.view()));
    const before = await dbg(a, (api) => api.view()!.me);
    expect(before.coins).toBeGreaterThanOrEqual(0);

    await dbg(a, (api) => api.net.cut(3000));
    await expect(a.getByTestId(ID.banner)).toBeVisible({ timeout: 8_000 });
    await expect(b.getByTestId(ID.banner)).toBeVisible({ timeout: 8_000 });      // the partner is away
    await expect(a.getByTestId(ID.banner)).toBeHidden({ timeout: 20_000 });
    await expect(b.getByTestId(ID.banner)).toBeHidden({ timeout: 20_000 });
    expect(await dbg(a, (api) => api.state().link)).toBe('online');
    expect(await dbg(a, (api) => JSON.stringify(api.view()))).toBe(keep);

    // reload B: the saved seat rejoins on its own and gets its recruit back
    const mineB = await dbg(b, (api) => JSON.stringify(api.view()!.me));
    await b.reload();
    await expect(b.getByTestId(ID.game)).toBeVisible({ timeout: 15_000 });
    await b.waitForFunction(() => '__office' in window);
    expect(await dbg(b, (api) => api.state().seat)).toBe(1);
    expect(await dbg(b, (api) => JSON.stringify(api.view()!.me))).toBe(mineB);
  } finally {
    await close();
  }
});

/** A hub of its own as a child process (the Playwright loader cannot import the server code: it reads `cards.json`). */
async function spawnHub(port: number, data: string): Promise<{ close(): Promise<void> }> {
  const child: ChildProcess = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/hub.ts', '--port', String(port), '--host', '127.0.0.1',
    '--no-qr', '--data', data, '--seed', '7'], { cwd: process.cwd(), stdio: 'ignore' });
  const deadline = Date.now() + 20_000;
  for (;;) {
    try { if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) break; } catch { /* not up yet */ }
    if (Date.now() > deadline) { child.kill(); throw new Error('hub did not start'); }
    await new Promise((r) => setTimeout(r, 150));
  }
  return {
    close: () => new Promise<void>((done) => {
      if (child.exitCode !== null) { done(); return; }
      child.once('exit', () => done());
      child.kill('SIGTERM');
    }),
  };
}

test('reconnect: a hub restart mid-game restores the room with the same views', async ({ browser }) => {
  test.setTimeout(120_000);
  // an own hub (so that the test can stop it) that serves the same build as the shared one
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const data = mkdtempSync(join(tmpdir(), 'office-e2e-restart-'));
  const port = Number(process.env.E2E_PORT ?? 4225) + 10;
  let hub = await spawnHub(port, data);
  const baseURL = `http://127.0.0.1:${port}`;
  const { a, b, close } = await seatBoth(browser, ['Оля', 'Андрій'], baseURL);
  try {
    await finishRound(a, b);
    for (let i = 0; i < 5; i++) await dbg(b, (api) => api.bot.step('manager'));
    const wantA = await dbg(a, (api) => JSON.stringify(api.view()));
    const wantB = await dbg(b, (api) => JSON.stringify(api.view()));
    expect(JSON.parse(wantA).round).toBe(2);
    expect(JSON.parse(wantB).me.health).toBeLessThanOrEqual(RULES.health);

    await hub.close();
    await expect(a.getByTestId(ID.banner)).toBeVisible({ timeout: 20_000 });
    hub = await spawnHub(port, data);
    for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.state().link), { timeout: 30_000 }).toBe('online');
    await expect(a.getByTestId(ID.banner)).toBeHidden({ timeout: 20_000 });
    await expect.poll(() => dbg(a, (api) => JSON.stringify(api.view()))).toBe(wantA);
    await expect.poll(() => dbg(b, (api) => JSON.stringify(api.view()))).toBe(wantB);

    // and the game goes on
    await finishRound(a, b);
    expect(await dbg(a, (api) => api.view()!.round)).toBeGreaterThanOrEqual(3);
  } finally {
    await close();
    await hub.close();
    rmSync(data, { recursive: true, force: true });
  }
});
