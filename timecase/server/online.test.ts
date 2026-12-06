// onlineSession (the real client code) against a real hub: create/join by room list, play to done with the scripted solution,
// debug cut, a hub restart from disk, leave.
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createOnlineSession, type OnlineSession, type WebSocketCtor } from '../src/session/onlineSession.ts';
import { FakeStorage } from '../src/session/fakeSocket.ts';
import { nextStep } from '../src/game/solution.ts';
import { sleep } from './testkit.ts';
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

/** Whoever has a scripted step does it (seat 0 first); waits until both sides show the change. Returns false when nobody has one. */
async function step(A: OnlineSession, B: OnlineSession): Promise<boolean> {
  const who = nextStep(A.get().view!) ? A : nextStep(B.get().view!) ? B : null;
  if (!who) return false;
  const sig = (x: Snapshot): string => JSON.stringify(x.view);
  const mine = sig(who.get());
  who.send(nextStep(who.get().view!)!);
  await until(who, (x) => sig(x) !== mine);
  await sleep(15);   // the partner's view may be unchanged (a rosette press), so only a moment is given
  expect(who.get().lastError).toBeNull();
  return true;
}

describe('onlineSession over a real hub', () => {
  it('create, list, join, play to done with a cut and rejoin in the middle, leave', async () => {
    const hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: null, homeCode: '1111', log: () => {} });
    hubs.push(hub);
    const A = mk(hub).s;
    const B = mk(hub).s;
    await until(A, (x) => x.link === 'online');
    A.create('Аня');
    await until(A, (x) => x.status === 'lobby');
    expect(A.get()).toMatchObject({ code: '1111', seat: 0, mode: 'online', names: ['Аня', null] });
    const listed = await until(B, (x) => x.rooms.length === 1);
    expect(listed.rooms).toEqual([{ code: '1111', name: 'Аня' }]);
    B.join('1111', 'Богдан');
    await until(A, (x) => x.status === 'game');
    await until(B, (x) => x.status === 'game');
    expect(B.get().seat).toBe(1);
    expect(A.get().view!.seat).toBe(0);
    expect(B.get().view!.seat).toBe(1);

    let n = 0;
    while (await step(A, B)) {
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
    expect(n).toBeGreaterThan(40);
    const done = await until(B, (x) => x.view?.phase === 'done');
    expect(done.view!.result).toEqual(A.get().view!.result);
    expect(done.view!.result!.score).toBe(100);
    expect(A.get().lastNote).not.toBeNull();   // the notes of this session were counted

    B.leave();
    await until(A, (x) => x.names[1] === null);
    expect(B.get()).toMatchObject({ status: 'idle', code: null });
  }, 30000);

  it('a phone with the saved seat rejoins by itself after the hub restarts from disk', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const data = mkdtempSync(join(tmpdir(), 'timecase-online-'));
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
      expect(b.get().connected).toEqual([true, true]);
      await step(a, b);
    } finally {
      rmSync(data, { recursive: true, force: true });
    }
  }, 30000);
});
