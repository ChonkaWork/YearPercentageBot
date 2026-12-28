// onlineSession (the real client code) against a real hub: create/join by room list, play to done with bot moves,
// debug cut, a hub restart from disk, leave.
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createOnlineSession, type OnlineSession, type WebSocketCtor } from '../src/session/onlineSession.ts';
import { FakeStorage } from '../src/session/fakeSocket.ts';
import { botIntent, sleep } from './testkit.ts';
import { startHub, type HubHandle } from './hub.ts';
import type { Snapshot } from '../src/shared/session.ts';

const hubs: HubHandle[] = [];
const sessions: OnlineSession[] = [];
afterEach(async () => {
  for (const s of sessions.splice(0)) s.dispose();
  for (const h of hubs.splice(0)) await h.close();
});

async function until(s: OnlineSession, pred: (x: Snapshot) => boolean, ms = 4000): Promise<Snapshot> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (pred(s.get())) return s.get();
    await sleep(5);
  }
  throw new Error(`timeout; last snapshot ${JSON.stringify({ ...s.get(), view: s.get().view?.phase })}`);
}

const mk = (h: HubHandle, storage = new FakeStorage()): { s: OnlineSession; storage: FakeStorage } => {
  const s = createOnlineSession({ url: `ws://127.0.0.1:${h.port}/ws`, storage, WebSocket: WebSocket as unknown as WebSocketCtor });
  sessions.push(s);
  return { s, storage };
};

/** Whoever has the turn plays one bot move; waits until the other side shows the new `seq`-mark (the `last` action). */
async function step(A: OnlineSession, B: OnlineSession): Promise<void> {
  const who = botIntent(A.get().view!) ? A : B;
  const other = who === A ? B : A;
  const before = other.get().view!;
  const intent = botIntent(who.get().view!);
  expect(intent).not.toBeNull();
  who.send(intent!);
  await until(who, (x) => x.view!.seq !== before.seq);
  await until(other, (x) => x.view!.seq !== before.seq);
  expect(who.get().lastError).toBeNull();
}

describe('onlineSession over a real hub', () => {
  for (const free of [false, true]) it(`create, list, join, play to done with a cut and rejoin in the middle, leave (${free ? 'free' : 'painted'} stove)`, async () => {
    const hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: null, homeCode: '1111', log: () => {} });
    hubs.push(hub);
    const A = mk(hub).s;
    const B = mk(hub).s;
    await until(A, (x) => x.link === 'online');
    A.create('Аня', free);
    await until(A, (x) => x.status === 'lobby');
    expect(A.get()).toMatchObject({ code: '1111', seat: 0, mode: 'online', names: ['Аня', null], free });
    const listed = await until(B, (x) => x.rooms.length === 1);
    expect(listed.rooms).toEqual([{ code: '1111', name: 'Аня', free, live: true }]);
    B.join('1111', 'Богдан');
    await until(A, (x) => x.status === 'game');
    await until(B, (x) => x.status === 'game');
    expect(B.get().free).toBe(free);
    expect(A.get().view!.free).toBe(free);
    expect(B.get().seat).toBe(1);
    expect(A.get().view!.you).toBe(0);
    expect(B.get().view!.you).toBe(1);

    let n = 0;
    while (A.get().view!.phase !== 'done') {
      await step(A, B);
      n += 1;
      if (n === 10) {
        A.debugCut(300);
        expect(A.get().connected[0]).toBe(false);
        await until(B, (x) => x.connected[0] === false);
        await until(A, (x) => x.link === 'online' && x.connected[0], 3000);
        await until(B, (x) => x.connected[0] === true);
        expect(A.get().view).not.toBeNull();
      }
    }
    expect(n).toBeGreaterThan(10);
    const done = await until(B, (x) => x.view?.phase === 'done');
    expect(done.view!.result).toEqual(A.get().view!.result);

    B.leave();
    await until(A, (x) => x.names[1] === null);
    expect(B.get()).toMatchObject({ status: 'idle', code: null });
  }, 30000);

  it('a phone with the saved seat rejoins by itself after the hub restarts from disk', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const data = mkdtempSync(join(tmpdir(), 'kahli-online-'));
    try {
      const hub1 = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', log: () => {} });
      const port = hub1.port;
      const sa = new FakeStorage();
      const a = createOnlineSession({ url: `ws://127.0.0.1:${port}/ws`, storage: sa, WebSocket: WebSocket as unknown as WebSocketCtor });
      sessions.push(a);
      const b = mk(hub1).s;
      await until(a, (x) => x.link === 'online');
      a.create('Аня', false);
      await until(a, (x) => x.status === 'lobby');
      await until(b, (x) => x.rooms.length === 1);
      b.join('1111', 'Богдан');
      await until(a, (x) => x.status === 'game');
      await until(b, (x) => x.status === 'game');
      await step(a, b);
      await step(a, b);
      const want = a.get().view;
      await hub1.close();
      await until(a, (x) => !x.connected[0]);   // both phones have noticed that the hub is gone
      await until(b, (x) => !x.connected[1]);
      const hub2 = await startHub({ port, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', log: () => {} });
      hubs.push(hub2);
      await until(a, (x) => x.link === 'online' && x.status === 'game' && x.connected[0], 8000);
      await until(b, (x) => x.link === 'online' && x.status === 'game' && x.connected[1], 8000);
      expect(a.get().view).toEqual(want);
      await until(b, (x) => x.connected[0] && x.connected[1]);   // whoever is back first hears about the other a moment later
      await step(a, b);
    } finally {
      rmSync(data, { recursive: true, force: true });
    }
  }, 30000);
});
