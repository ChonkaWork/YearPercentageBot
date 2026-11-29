// onlineSession (the real client code) against a real hub: create/join by room list, play to done, wrong frame, debug cut, leave.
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

describe('onlineSession over a real hub', () => {
  it('create, list, join, play a game to done (cut and rejoin on the way), rematch, leave', async () => {
    const hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: null, homeCode: '1111', seed: 3, log: () => {} });
    hubs.push(hub);
    const A = mk(hub).s;
    const B = mk(hub).s;
    await until(A, (x) => x.link === 'online');
    expect(A.get()).toMatchObject({ mode: 'online', bot: null });
    A.create('Аня');
    await until(A, (x) => x.status === 'lobby');
    expect(A.get()).toMatchObject({ code: '1111', seat: 0, names: ['Аня', null] });
    const listed = await until(B, (x) => x.rooms.length === 1);
    expect(listed.rooms).toEqual([{ code: '1111', name: 'Аня' }]);
    B.join('1111', 'Богдан');
    await until(A, (x) => x.status === 'game');
    await until(B, (x) => x.status === 'game');
    expect(B.get().seat).toBe(1);
    expect(A.get().view!.phase).toBe('setup');
    A.send({ t: 'ready', on: true });
    B.send({ t: 'ready', on: true });
    await until(A, (x) => x.view?.phase === 'play');
    await until(B, (x) => x.view?.phase === 'play');
    const first = A.get().view!.first;

    let cut = false;
    for (let n = 0; n < 32; n++) {
      const turn = A.get().view!.turn as 0 | 1;
      const who = turn === 0 ? A : B;
      const other = turn === 0 ? B : A;
      const intent = botIntent(who.get().view!, 'toad', 500 + n)!;
      // an intent that is out of turn comes back as a rejection and clears on the next accepted change
      other.send(intent);
      await until(other, (x) => x.lastError === 'not_your_turn');
      who.send(intent);
      await until(who, (x) => x.view!.last?.seq === n + 3 && x.lastError === null);
      await until(other, (x) => x.view!.last?.seq === n + 3 && x.lastError === null);
      if (n === 15 && !cut) {
        cut = true;
        A.debugCut(300);
        expect(A.get().connected[0]).toBe(false);
        await until(B, (x) => x.connected[0] === false);
        await until(A, (x) => x.link === 'online' && x.connected[0], 3000);
        await until(B, (x) => x.connected[0] === true);
        expect(A.get().view!.last!.seq).toBe(18);
      }
    }
    const done = await until(A, (x) => x.view?.phase === 'done');
    await until(B, (x) => x.view?.phase === 'done');
    expect(done.view!.result!.totals).toEqual(B.get().view!.result!.totals);

    A.send({ t: 'again', on: true });
    B.send({ t: 'again', on: true });
    await until(A, (x) => x.view?.game === 2 && x.view.phase === 'setup');
    await until(B, (x) => x.view?.game === 2);
    expect(A.get().view!.first).toBe(first === 0 ? 1 : 0);

    B.leave();
    await until(A, (x) => x.names[1] === null);
    expect(B.get()).toMatchObject({ status: 'idle', code: null });
  }, 30000);

  it('a phone with the saved seat rejoins by itself after the hub restarts from disk', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const data = mkdtempSync(join(tmpdir(), 'swamp-online-'));
    try {
      const hub1 = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', log: () => {} });
      const port = hub1.port;
      const sa = new FakeStorage();
      const a = createOnlineSession({ url: `ws://127.0.0.1:${port}/ws`, storage: sa, WebSocket: WebSocket as unknown as WebSocketCtor });
      sessions.push(a);
      const b = mk(hub1).s;
      await until(a, (x) => x.link === 'online');
      a.create('Аня');
      await until(a, (x) => x.status === 'lobby');
      await until(b, (x) => x.rooms.length === 1);
      b.join('1111', 'Богдан');
      await until(a, (x) => x.status === 'game');
      a.send({ t: 'ready', on: true });
      await until(b, (x) => x.view?.ready[0] === true);
      await hub1.close();
      const hub2 = await startHub({ port, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', log: () => {} });
      hubs.push(hub2);
      await until(a, (x) => x.link === 'online' && x.status === 'game', 8000);
      await until(b, (x) => x.link === 'online' && x.status === 'game', 8000);
      expect(a.get().view!.ready).toEqual([true, false]);
      expect(b.get().connected).toEqual([true, true]);
    } finally {
      rmSync(data, { recursive: true, force: true });
    }
  }, 30000);
});
