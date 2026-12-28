// onlineSession (the real client code) against a real hub: create/join by room list, debug cut, a hub restart from disk,
// each phone sees the other again, leave.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { FakeStorage } from '../src/session/fakeSocket.ts';
import { createOnlineSession, type OnlineSession, type WebSocketCtor } from '../src/session/onlineSession.ts';
import type { Snapshot } from '../src/shared/session.ts';
import { startHub, type HubHandle } from './hub.ts';
import { botIntent, sleep } from './testkit.ts';

const hubs: HubHandle[] = [];
const sessions: OnlineSession[] = [];
afterEach(async () => {
  for (const s of sessions.splice(0)) s.dispose();
  for (const h of hubs.splice(0)) await h.close();
});

async function until(s: OnlineSession, pred: (x: Snapshot) => boolean, ms = 8000): Promise<Snapshot> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (pred(s.get())) return s.get();
    await sleep(5);
  }
  throw new Error(`timeout; last snapshot ${JSON.stringify({ ...s.get(), view: s.get().view?.phase })}`);
}
const mk = (port: number): OnlineSession => {
  const s = createOnlineSession({ url: `ws://127.0.0.1:${port}/ws`, storage: new FakeStorage(), WebSocket: WebSocket as unknown as WebSocketCtor });
  sessions.push(s);
  return s;
};
/** Whoever has something to do does one thing; waits until both show it. */
async function step(A: OnlineSession, B: OnlineSession): Promise<void> {
  const who = botIntent(A.get().view!) ? A : B;
  const other = who === A ? B : A;
  const before = JSON.stringify(other.get().view);
  who.send(botIntent(who.get().view!)!);
  await until(other, (x) => JSON.stringify(x.view) !== before);
  expect(who.get().lastError).toBeNull();
}
const bothSee = (A: OnlineSession, B: OnlineSession) => Promise.all([A, B].map((s) => until(s, (x) => x.link === 'online' && x.status === 'game' && x.connected.every(Boolean))));

async function table(data: string | null): Promise<{ hub: HubHandle; A: OnlineSession; B: OnlineSession }> {
  const hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', log: () => {} });
  hubs.push(hub);
  const A = mk(hub.port);
  const B = mk(hub.port);
  await until(A, (x) => x.link === 'online');
  A.create('Аня');
  await until(A, (x) => x.status === 'lobby');
  const listed = await until(B, (x) => x.rooms.length === 1);
  expect(listed.rooms).toEqual([{ code: '1111', name: 'Аня', live: true }]);
  B.join('1111', 'Богдан');
  await bothSee(A, B);
  return { hub, A, B };
}

describe('onlineSession over a real hub', () => {
  it('create, list, join, a cut and rejoin, leave', async () => {
    const { A, B } = await table(null);
    expect(B.get().seat).toBe(1);
    expect([A.get().view!.you, B.get().view!.you]).toEqual([0, 1]);
    for (let n = 0; n < 8; n++) await step(A, B);
    A.debugCut(300);
    expect(A.get().connected[0]).toBe(false);
    await until(B, (x) => x.connected[0] === false);
    await bothSee(A, B);
    await step(A, B);
    B.leave();
    await until(A, (x) => x.names[1] === null);
    expect(B.get()).toMatchObject({ status: 'idle', code: null });
  }, 30000);

  it('after a hub restart each phone rejoins by itself and sees the other one as connected again', async () => {
    const data = mkdtempSync(join(tmpdir(), 'museum-online-'));
    try {
      const { hub, A, B } = await table(data);
      for (let n = 0; n < 10; n++) await step(A, B);
      const want = [A.get().view, B.get().view];
      await hub.close();
      hubs.length = 0;
      await until(A, (x) => !x.connected[0]);
      await until(B, (x) => !x.connected[1]);
      const hub2 = await startHub({ port: hub.port, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', log: () => {} });
      hubs.push(hub2);
      await bothSee(A, B);
      expect([A.get().view, B.get().view]).toEqual(want);
      await step(A, B);
    } finally {
      rmSync(data, { recursive: true, force: true });
    }
  }, 30000);
});
