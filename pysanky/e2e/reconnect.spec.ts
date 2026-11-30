// The hub is the truth: a cut connection, a reloaded page and a restarted hub all come back to the same game.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { UK, fmt } from '../src/content/uk';
import { dbg, ID, myTurn, phase, playBoth, seatTwo, skipReveal } from './helpers';

/** Whoever has the turn draws a pysanka blind from stack 1; returns that page and the card. */
async function blindDraw(a: Page, b: Page): Promise<{ owner: Page; other: Page; card: string }> {
  const [owner, other] = (await myTurn(a)) ? [a, b] : [b, a];
  await dbg(owner, (api) => api.send({ t: 'draw', tier: 1 }));
  const card = await dbg(owner, (api) => {
    const v = api.view()!;
    return v.players[v.you].reserved[0].card!;
  });
  expect(card).toMatch(/^[a-z]-[a-z]+$/);
  return { owner, other, card };
}

const hiddenOnOther = (other: Page, card: string): Promise<{ hidden: boolean; blindSeen: boolean }> =>
  dbg(other, (api, c) => {
    const v = api.view()!;
    const theirs = v.players[v.you === 0 ? 1 : 0].reserved;
    return { hidden: !JSON.stringify(v).includes(`"${c}"`), blindSeen: theirs.length === 1 && theirs[0].card === null && theirs[0].blind };
  }, card);

test('net.cut: the banner shows, the partner is told, and the same state comes back', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { owner, other, card } = await blindDraw(s.a, s.b);
  const before = await dbg(owner, (api) => JSON.stringify(api.view()));
  await dbg(owner, (api) => api.net.cut(3000));
  await expect(owner.getByTestId(ID.banner)).toBeVisible();
  await expect(owner.getByTestId(ID.banner)).toHaveText(UK.reconnecting);
  // the other phone hears about it, and later that the master is back
  const ownerName = await dbg(owner, (api) => api.state().names[api.state().seat]);
  await expect(other.getByTestId('toast')).toHaveText(fmt(UK.partnerAway, { name: ownerName! }));
  await expect(other.getByTestId('toast')).toHaveText(fmt(UK.partnerBack, { name: ownerName! }), { timeout: 12_000 });
  await expect(owner.getByTestId(ID.banner)).toHaveCount(0, { timeout: 12_000 });
  expect(await dbg(owner, (api) => JSON.stringify(api.view()))).toBe(before);
  expect(await hiddenOnOther(other, card)).toEqual({ hidden: true, blindSeen: true });
  await s.close();
});

test('a reload keeps the seat and the state; a blind pysanka stays mine and stays hidden from the other page', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { owner, other, card } = await blindDraw(s.a, s.b);
  const before = await dbg(owner, (api) => ({ seat: api.state().seat, view: JSON.stringify(api.view()) }));
  await owner.reload();
  await owner.waitForFunction(() => '__pysanky' in window);
  await expect.poll(() => dbg(owner, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
  const after = await dbg(owner, (api) => ({ seat: api.state().seat, view: JSON.stringify(api.view()) }));
  expect(after).toEqual(before);
  await expect(owner.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(owner, (api) => { const v = api.view()!; return v.players[v.you].reserved.map((r) => r.card); })).toEqual([card]);
  expect(await hiddenOnOther(other, card)).toEqual({ hidden: true, blindSeen: true });
  // the game goes on from there to the end; the reveal is skippable; a reload at the result shows the table directly
  await playBoth(s.a, s.b);
  await skipReveal(s.a);
  await s.a.reload();
  await expect(s.a.getByTestId(ID.again)).toBeVisible();
  await expect(s.a.getByTestId('reveal')).toHaveCount(0);
  await s.close();
});

test('a hub restart in the middle: both phones rejoin, the room keeps its code 1111, the game finishes', async ({ browser }) => {
  const port = Number(process.env.E2E_PORT_RESTART ?? 4366);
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
    expect(s.code).toBe('1111');
    await expect(s.a.getByTestId(ID.game)).toBeVisible();
    let restarted = false;
    let reloaded = false;
    await playBoth(s.a, s.b, {
      every: 6,
      between: async (n) => {
        if (n >= 12 && !restarted) {
          restarted = true;
          const before = await dbg(s.a, (api) => JSON.stringify(api.view()));
          await stop();
          await expect(s.a.getByTestId(ID.banner)).toBeVisible({ timeout: 10_000 });
          await start();
          await expect.poll(() => dbg(s.a, (api) => api.state().connected.every(Boolean)), { timeout: 25_000 }).toBe(true);
          await expect.poll(() => dbg(s.b, (api) => api.state().connected.every(Boolean)), { timeout: 25_000 }).toBe(true);
          expect(await dbg(s.a, (api) => JSON.stringify(api.view()))).toBe(before);
          await expect(s.a.getByTestId(ID.banner)).toHaveCount(0);
        } else if (n >= 24 && !reloaded) {
          reloaded = true;
          const seat = await dbg(s.b, (api) => api.state().seat);
          await s.b.reload();
          await s.b.waitForFunction(() => '__pysanky' in window);
          await expect.poll(() => dbg(s.b, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
          expect(await dbg(s.b, (api) => api.state().seat)).toBe(seat);
        }
      },
    });
    expect(restarted && reloaded).toBe(true);
    expect(await phase(s.a)).toBe('done');
    expect(await phase(s.b)).toBe('done');
    await expect(s.a.getByTestId(ID.result)).toBeVisible();
    await expect(s.b.getByTestId(ID.result)).toBeVisible();
    await s.close();
  } finally {
    await stop();
    rmSync(data, { recursive: true, force: true });
  }
});
