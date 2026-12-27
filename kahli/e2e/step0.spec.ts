// Step 0 smoke (docs/PLAN.md 15): the hub, the sessions and the shell, through the stub screens and the debug API.
// Own hubs run on E2E_PORT + 1 and + 2 (4296, 4297 by default) so that they can be stopped and started again.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { dbg, ID, playBoth, seatTwo, startOwnHub } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4295);

for (const [free, port] of [[false, PORT + 1], [true, PORT + 2]] as const) {
  test(`two phones play a whole game through a hub restart and a reload (${free ? 'free' : 'painted'} stove)`, async ({ browser }) => {
    const data = mkdtempSync(join(tmpdir(), 'kahli-e2e-'));
    let hub = await startOwnHub({ port, data, seed: 11 });
    try {
      const { a, b, close } = await seatTwo(browser, { base: hub.base, free });
      expect(await dbg(a, (api) => api.view()?.free)).toBe(free);
      expect(await dbg(b, (api) => api.view()?.free)).toBe(free);
      let restarted = false;
      let reloaded = false;
      const moves = await playBoth(a, b, {
        every: 4,
        between: async (n) => {
          if (n >= 12 && !restarted) {
            restarted = true;
            await hub.stop();
            hub = await startOwnHub({ port, data });   // no seed: nothing may depend on it after a restore
            for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.state().link === 'online' && api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
          }
          if (n >= 24 && !reloaded) {
            reloaded = true;
            await b.reload();
            await b.waitForFunction(() => '__kahli' in window);
            await expect(b.getByTestId(ID.game)).toBeVisible();
            await expect.poll(() => dbg(b, (api) => api.state().connected.every(Boolean)), { timeout: 15_000 }).toBe(true);
          }
        },
      });
      expect(restarted && reloaded).toBe(true);
      expect(moves).toBeGreaterThan(30);
      await expect(a.getByTestId(ID.result)).toBeVisible();
      await expect(b.getByTestId(ID.result)).toBeVisible();
      const ra = await dbg(a, (api) => api.view()!.result);
      const rb = await dbg(b, (api) => api.view()!.result);
      expect(ra).toEqual(rb);
      await close();
    } finally {
      await hub.stop();
      rmSync(data, { recursive: true, force: true });
    }
  });
}

for (const free of [false, true]) {
  for (const q of ['bot=greedy', 'bot=strong', 'hotseat']) {
    test(`?${q}${free ? '&free' : ''} starts a local game that autoPlay() finishes`, async ({ page }) => {
      await page.addInitScript(() => { try { localStorage.setItem('kahli.howto', '1'); } catch { /* none */ } });
      await page.goto(`/?debug&${q}${free ? '&free' : ''}&botdelay=0&seed=5`);
      await expect(page.getByTestId(ID.game)).toBeVisible();
      expect(await dbg(page, (api) => api.view()!.free)).toBe(free);
      const n = await dbg(page, (api) => api.autoPlay('greedy'));
      expect(n).toBeGreaterThan(20);
      expect(await dbg(page, (api) => api.view()!.phase)).toBe('done');
      await expect(page.getByTestId(ID.result)).toBeVisible();
    });
  }
}
