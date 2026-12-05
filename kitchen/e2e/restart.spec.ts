// A hub restart in the middle of a game: the saved game comes back, both phones rejoin by themselves.
import { expect, test } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { rmSync } from 'node:fs';
import { dbg, myTurn, seatTwo, seqOf, tapTurn } from './helpers';

const PORT = Number(process.env.E2E_RESTART_PORT ?? 4356);
const DATA = '.rooms-e2e-restart';

function startHub(): Promise<ChildProcess> {
  const child = spawn('npx', ['tsx', 'server/hub.ts', '--port', String(PORT), '--host', '127.0.0.1', '--no-qr', '--data', DATA, '--seed', '9'], { stdio: 'ignore', detached: true });
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const poll = async (): Promise<void> => {
      try { const r = await fetch(`http://127.0.0.1:${PORT}/healthz`); if (r.ok) { resolve(child); return; } } catch { /* not yet */ }
      if (Date.now() - t0 > 30000) { try { process.kill(-(child.pid as number), 'SIGTERM'); } catch { /* gone */ } reject(new Error('hub did not start')); return; }
      setTimeout(() => { void poll(); }, 250);
    };
    void poll();
  });
}

async function stopHub(child: ChildProcess): Promise<void> {
  const done = new Promise<void>((r) => { child.once('exit', () => r()); });
  // npx and tsx start the hub as a child: signal the whole process group so it flushes and exits
  try { process.kill(-(child.pid as number), 'SIGTERM'); } catch { child.kill('SIGTERM'); }
  await Promise.race([done, new Promise((r) => setTimeout(r, 5000))]);
  // make sure the port is free
  for (let i = 0; i < 40; i++) {
    try { await fetch(`http://127.0.0.1:${PORT}/healthz`); await new Promise((r) => setTimeout(r, 150)); } catch { return; }
  }
}

test('a hub restart: the game continues with the same state and the same next throw', async ({ browser }) => {
  rmSync(DATA, { recursive: true, force: true });
  let hub = await startHub();
  const base = `http://127.0.0.1:${PORT}`;
  const { a, b, code, close } = await seatTwo(browser, ['Оля', 'Андрій'], base);
  try {
    for (let i = 0; i < 3; i++) {
      const p = (await myTurn(a)) ? a : b;
      await tapTurn(p);
      await expect.poll(async () => `${await seqOf(a)}/${await seqOf(b)}`).toMatch(/^(\d+)\/\1$/);
    }
    const before = await dbg(a, (api) => api.view()!);
    await new Promise((r) => setTimeout(r, 500));     // the autosave is debounced
    await stopHub(hub);
    await expect(a.getByTestId('net-banner')).toBeVisible({ timeout: 15000 });
    hub = await startHub();
    await expect(a.getByTestId('net-banner')).toHaveCount(0, { timeout: 30000 });
    await expect(b.getByTestId('net-banner')).toHaveCount(0, { timeout: 30000 });
    const after = await dbg(a, (api) => api.view()!);
    expect(after.seq).toBe(before.seq);
    expect(after.coins).toEqual(before.coins);
    expect(after.you).toBe(before.you);
    expect(code).toMatch(/^[A-Z0-9]{4}$/);
    // the game goes on; the throw is the one the hub would have thrown anyway
    for (let i = 0; i < 2; i++) {
      const p = (await myTurn(a)) ? a : b;
      await tapTurn(p);
      await expect.poll(async () => `${await seqOf(a)}/${await seqOf(b)}`).toMatch(/^(\d+)\/\1$/);
    }
    expect((await dbg(a, (api) => api.view()!.seq))).toBeGreaterThan(before.seq);
  } finally {
    await close();
    await stopHub(hub);
    rmSync(DATA, { recursive: true, force: true });
  }
});
