import { expect, test } from '@playwright/test';
import { startHub } from '../server/hub';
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

test('reconnect: a hub restart mid-game restores the room with the same views', async ({ browser }) => {
  test.setTimeout(120_000);
  // an own hub (so that the test can stop it) that serves the same build as the shared one
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const data = mkdtempSync(join(tmpdir(), 'office-e2e-restart-'));
  const opts = { host: '127.0.0.1', dataDir: data, homeCode: '1111', seed: 7, log: () => {} };
  let hub = await startHub({ ...opts, port: 0 });
  const port = hub.port;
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
    hub = await startHub({ ...opts, port });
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
