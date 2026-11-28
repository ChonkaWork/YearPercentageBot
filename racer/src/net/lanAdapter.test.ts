import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LAN_CLIENT, createLanTransport, lanDebug, type LanDeps, type LanTransport, type WebSocketLike } from './lanAdapter';
import type { NetRoom } from './transport';

class FakeWS implements WebSocketLike {
  static instances: FakeWS[] = [];
  static throwOnConstruct = false;
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  closeCode: number | null = null;
  onopen: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  constructor(readonly url: string) {
    if (FakeWS.throwOnConstruct) throw new Error('blocked');
    FakeWS.instances.push(this);
  }
  send(s: string): void {
    this.sent.push(JSON.parse(s) as Record<string, unknown>);
  }
  close(code?: number): void {
    this.closeCode = code ?? 1000;
    this.readyState = 3;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  recv(o: unknown): void {
    this.onmessage?.({ data: typeof o === 'string' ? o : JSON.stringify(o) });
  }
  serverClose(code = 1006): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  of(t: string): Record<string, unknown>[] {
    return this.sent.filter((f) => f.t === t);
  }
}

const welcome = (peer = 'me', key = 'k1', resumed = false) => ({ t: 'welcome', app: 'agr-hub', v: 1, peer, key, resumed });
const OPTS = { mode: 'lan' as const, wsUrl: 'ws://hub.test/ws' };
const last = () => FakeWS.instances[FakeWS.instances.length - 1];
const tick = (ms: number) => vi.advanceTimersByTime(ms);

function deps(extra: Partial<LanDeps> = {}): LanDeps {
  return { WebSocket: FakeWS, now: () => Date.now(), random: () => 0, ...extra };
}

async function connect(extra: Partial<LanDeps> = {}, opts = OPTS): Promise<{ t: LanTransport; ws: FakeWS }> {
  const p = createLanTransport(opts, deps(extra));
  const ws = last();
  ws.open();
  ws.recv(welcome());
  ws.recv({ t: 'room', room: '', peers: [{ peer: 'me', presence: {} }] });
  const t = await p;
  if (!t) throw new Error('no transport');
  return { t, ws };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  FakeWS.instances = [];
  FakeWS.throwOnConstruct = false;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('probe', () => {
  it('sends hello and resolves a lan transport on a valid welcome', async () => {
    const { t, ws } = await connect();
    expect(ws.sent[0]).toEqual({ t: 'hello', v: 1 });
    expect(t.kind).toBe('lan');
    expect(t.lobby.name).toBeNull();
    expect(t.lobby.connected()).toBe(true);
    expect(t.lobby.peers().map((p) => [p.peer, p.self])).toEqual([['me', true]]);
    t.dispose();
  });

  it('resolves null after 1500 ms without a welcome and closes the socket', async () => {
    const p = createLanTransport(OPTS, deps());
    last().open();
    tick(LAN_CLIENT.probeMs - 1);
    let done = false;
    void p.then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    tick(1);
    expect(await p).toBeNull();
    expect(last().closeCode).not.toBeNull();
  });

  it('resolves null for a wrong welcome, a closed socket, a throwing constructor and no WebSocket', async () => {
    for (const bad of [
      { ...welcome(), app: 'other' },
      { ...welcome(), v: 2 },
      { ...welcome(), peer: 5 },
      { t: 'ping' },
      'garbage',
    ]) {
      const p = createLanTransport(OPTS, deps());
      last().open();
      last().recv(bad);
      expect(await p).toBeNull();
    }
    const p2 = createLanTransport(OPTS, deps());
    last().serverClose();
    expect(await p2).toBeNull();
    FakeWS.throwOnConstruct = true;
    expect(await createLanTransport(OPTS, deps())).toBeNull();
    expect(await createLanTransport(OPTS, { now: () => 0 })).toBeNull(); // no WebSocket in node, no location
  });

  it('derives the url from location when wsUrl is absent', async () => {
    vi.stubGlobal('location', { protocol: 'https:', host: 'laptop.local:5180' });
    const p = createLanTransport({ mode: 'lan' }, deps());
    expect(last().url).toBe('wss://laptop.local:5180/ws');
    last().serverClose();
    await p;
    vi.unstubAllGlobals();
  });
});

describe('presence', () => {
  it('merges locally at once, with frozen stable snapshots', async () => {
    const { t } = await connect();
    const before = t.lobby.peers();
    expect(t.lobby.peers()).toBe(before);
    t.lobby.setPresence({ a: 1, b: { c: [1, 2] } });
    const after = t.lobby.peers();
    expect(after).not.toBe(before);
    expect(after[0].presence).toEqual({ a: 1, b: { c: [1, 2] } });
    expect(t.lobby.peers()).toBe(after);
    expect(Object.isFrozen(after)).toBe(true);
    expect(Object.isFrozen(after[0])).toBe(true);
    expect(Object.isFrozen(after[0].presence)).toBe(true);
    expect(Object.isFrozen((after[0].presence.b as { c: number[] }).c)).toBe(true);
    t.lobby.setPresence({ a: null });
    expect(t.lobby.peers()[0].presence).toEqual({ b: { c: [1, 2] } });
    t.dispose();
  });

  it('does not alias the caller object', async () => {
    const { t } = await connect();
    const v = { n: 1 };
    t.lobby.setPresence({ v });
    v.n = 2;
    expect((t.lobby.peers()[0].presence.v as { n: number }).n).toBe(1);
    t.dispose();
  });

  it('sends the first patch at once and then at most every 50 ms, merged', async () => {
    const { t, ws } = await connect();
    t.lobby.setPresence({ n: 1 });
    expect(ws.of('p')).toEqual([{ t: 'p', room: '', patch: { n: 1 } }]);
    t.lobby.setPresence({ n: 2 });
    t.lobby.setPresence({ n: 3, m: 1 });
    t.lobby.setPresence({ m: null });
    tick(49);
    expect(ws.of('p').length).toBe(1);
    tick(1);
    expect(ws.of('p')).toEqual([
      { t: 'p', room: '', patch: { n: 1 } },
      { t: 'p', room: '', patch: { n: 3, m: null } },
    ]);
    tick(1000);
    expect(ws.of('p').length).toBe(2);
    // 100 writes over one second: never faster than every 50 ms
    const stamps: number[] = [];
    const orig = ws.send.bind(ws);
    ws.send = (s: string) => (stamps.push(Date.now()), orig(s));
    for (let i = 0; i < 100; i++) {
      t.lobby.setPresence({ i });
      tick(10);
    }
    tick(100);
    expect(stamps.length).toBeLessThanOrEqual(21);
    for (let i = 1; i < stamps.length; i++) expect(stamps[i] - stamps[i - 1]).toBeGreaterThanOrEqual(50);
    expect(ws.of('p').pop()).toMatchObject({ patch: { i: 99 } });
    t.dispose();
  });

  it('rejects invalid keys and oversized objects locally, never throws', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { t, ws } = await connect();
    t.lobby.setPresence({ ok: 1 });
    expect(() => t.lobby.setPresence({ __proto__x: 1, 'bad key': 2 })).not.toThrow();
    expect(() => t.lobby.setPresence({ big: 'x'.repeat(5000) })).not.toThrow();
    expect(() => t.lobby.setPresence(null as unknown as Record<string, unknown>)).not.toThrow();
    const cyc: Record<string, unknown> = {};
    cyc.self = cyc;
    expect(() => t.lobby.setPresence({ cyc })).not.toThrow();
    expect(t.lobby.peers()[0].presence).toEqual({ ok: 1 });
    expect(err).toHaveBeenCalled();
    expect(ws.of('p').length).toBe(1);
    t.dispose();
  });

  it('an unchanged write sends nothing', async () => {
    const { t, ws } = await connect();
    t.lobby.setPresence({ a: 1 });
    tick(100);
    t.lobby.setPresence({ a: 1 });
    t.lobby.setPresence({ zz: null });
    tick(100);
    expect(ws.of('p').length).toBe(1);
    t.dispose();
  });
});

describe('remote peers and onPeers', () => {
  it('batches to one callback per frame and keeps unchanged peers identical', async () => {
    const { t, ws } = await connect();
    const calls: (readonly { peer: string }[])[] = [];
    t.lobby.onPeers((p) => calls.push(p));
    tick(16);
    expect(calls.length).toBe(1); // the first delivery
    ws.recv({ t: 'joined', room: '', peer: 'p2', presence: {} });
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 1 } });
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 2 } });
    ws.recv({ t: 'joined', room: '', peer: 'p3', presence: { z: 1 } });
    expect(calls.length).toBe(1);
    tick(16);
    expect(calls.length).toBe(2);
    expect(calls[1].map((p) => p.peer)).toEqual(['me', 'p2', 'p3']);
    expect(calls[1]).toBe(t.lobby.peers());
    const p2 = t.lobby.peers()[1];
    const p3 = t.lobby.peers()[2];
    expect(p2.presence).toEqual({ a: 2 });
    expect(p2.self).toBe(false);
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 3 } });
    ws.recv({ t: 'updated', room: '', peer: 'p3', presence: { z: 1 } }); // no change
    tick(16);
    expect(calls.length).toBe(3);
    expect(t.lobby.peers()[2]).toBe(p3);
    expect(t.lobby.peers()[1]).not.toBe(p2);
    // joined and left within one frame: net nothing, but still one callback is fine
    ws.recv({ t: 'left', room: '', peer: 'p3' });
    tick(16);
    expect(t.lobby.peers().map((p) => p.peer)).toEqual(['me', 'p2']);
    t.dispose();
  });

  it('updatedAt is the reception time and only moves on a change', async () => {
    const { t, ws } = await connect();
    ws.recv({ t: 'joined', room: '', peer: 'p2', presence: { a: 1 } });
    const at = t.lobby.peers()[1].updatedAt;
    tick(500);
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 1 } });
    expect(t.lobby.peers()[1].updatedAt).toBe(at);
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 2 } });
    expect(t.lobby.peers()[1].updatedAt).toBe(at + 500);
    t.dispose();
  });

  it('ignores its own label, unknown rooms and garbage frames', async () => {
    const { t, ws } = await connect();
    ws.recv({ t: 'updated', room: '', peer: 'me', presence: { hack: 1 } });
    ws.recv({ t: 'updated', room: 'nowhere', peer: 'x', presence: {} });
    ws.recv({ t: 'updated', room: '', peer: 7, presence: {} });
    ws.recv({ t: 'room', room: '', peers: 'nope' });
    ws.recv({ t: 'joined', room: '', peer: 'q', presence: [1] });
    for (const g of ['', '{', 'null', '[]', '{"t":1}', new ArrayBuffer(4) as unknown as string]) ws.recv(g);
    expect(t.lobby.peers().map((p) => p.peer)).toEqual(['me', 'q']);
    expect(t.lobby.peers()[0].presence).toEqual({});
    expect(t.lobby.peers()[1].presence).toEqual({});
    t.dispose();
  });

  it('answers ping with pong', async () => {
    const { t, ws } = await connect();
    ws.recv({ t: 'ping' });
    expect(ws.of('pong').length).toBe(1);
    t.dispose();
  });
});

describe('join and leave', () => {
  it('joins a named room, resolves on the snapshot and routes frames by room', async () => {
    const { t, ws } = await connect();
    const p = t.join('agr-k7mq');
    expect(ws.of('join')).toEqual([{ t: 'join', room: 'agr-k7mq' }]);
    ws.recv({ t: 'room', room: 'agr-k7mq', peers: [{ peer: 'me', presence: {} }, { peer: 'host', presence: { role: 'H' } }] });
    const room: NetRoom = await p;
    expect(room.name).toBe('agr-k7mq');
    expect(room.peers().map((x) => x.peer)).toEqual(['me', 'host']);
    expect(t.lobby.peers().length).toBe(1);
    room.setPresence({ role: 'G' });
    expect(ws.of('p').pop()).toEqual({ t: 'p', room: 'agr-k7mq', patch: { role: 'G' } });
    expect(await t.join('agr-k7mq')).toBe(room);
    room.leave();
    expect(ws.of('leave')).toEqual([{ t: 'leave', room: 'agr-k7mq' }]);
    ws.recv({ t: 'updated', room: 'agr-k7mq', peer: 'host', presence: { late: 1 } });
    room.setPresence({ x: 1 });
    expect(ws.of('p').length).toBe(1);
    t.dispose();
  });

  it('rejects with the hub error code, an invalid name, and a join timeout', async () => {
    const { t, ws } = await connect();
    const p = t.join('full');
    ws.recv({ t: 'error', room: 'full', code: 'limit_reached' });
    await expect(p).rejects.toThrow('limit_reached');
    await expect(t.join('Bad Name')).rejects.toThrow('invalid_argument');
    const q = t.join('slow');
    const caught = q.catch((e: Error) => e.message);
    tick(LAN_CLIENT.joinMs);
    expect(await caught).toBe('upstream_error');
    expect(ws.of('leave').length).toBe(2);
    t.dispose();
    await expect(t.join('after')).rejects.toThrow('disposed');
  });

  it('leaving the lobby is a no-op', async () => {
    const { t, ws } = await connect();
    t.lobby.leave();
    expect(ws.of('leave')).toEqual([]);
    t.lobby.setPresence({ a: 1 });
    expect(t.lobby.peers()[0].presence).toEqual({ a: 1 });
    t.dispose();
  });
});

describe('reconnect', () => {
  it('reports disconnected at once and follows the backoff 250, 500, 1000, 2000, 3000...', async () => {
    const { t, ws } = await connect();
    const edges: boolean[] = [];
    t.lobby.onConnection((c) => edges.push(c));
    ws.serverClose();
    expect(t.lobby.connected()).toBe(false);
    expect(edges).toEqual([false]);
    const delays = [250, 500, 1000, 2000, 3000, 3000, 3000];
    for (const d of delays) {
      const n = FakeWS.instances.length;
      tick(d - 1);
      expect(FakeWS.instances.length, `before ${d}`).toBe(n);
      tick(1);
      expect(FakeWS.instances.length, `at ${d}`).toBe(n + 1);
      last().serverClose(); // attempt fails
    }
    t.dispose();
  });

  it('adds up to 20 percent of jitter', async () => {
    const { t, ws } = await connect({ random: () => 0.999 });
    ws.serverClose();
    tick(298);
    expect(FakeWS.instances.length).toBe(1);
    tick(3);
    expect(FakeWS.instances.length).toBe(2);
    t.dispose();
  });

  it('resume: keeps the label, re-joins every room and re-asserts the full presence', async () => {
    const { t, ws } = await connect();
    const jp = t.join('game');
    ws.recv({ t: 'room', room: 'game', peers: [{ peer: 'me', presence: {} }, { peer: 'host', presence: { h: 1 } }] });
    const game = await jp;
    t.lobby.setPresence({ ag: { n: 'ann' }, tmp: 1 });
    game.setPresence({ role: 'G', seq: 1 });
    tick(100);
    t.lobby.setPresence({ tmp: null }); // deleted while the link is about to drop
    const conns: boolean[] = [];
    game.onConnection((c) => conns.push(c));
    ws.serverClose();
    game.setPresence({ seq: 2 }); // written while offline: nothing is sent, the object is kept
    tick(250);
    const ws2 = last();
    expect(ws2).not.toBe(ws);
    ws2.open();
    expect(ws2.sent[0]).toEqual({ t: 'hello', v: 1, peer: 'me', key: 'k1' });
    expect(game.connected()).toBe(false); // not before the welcome
    ws2.recv(welcome('me', 'k1', true));
    expect(conns).toEqual([false, true]);
    expect(ws2.sent.slice(1)).toEqual([
      { t: 'join', room: 'game' },
      { t: 'p', room: '', patch: { ag: { n: 'ann' }, tmp: null } },
      { t: 'p', room: 'game', patch: { role: 'G', seq: 2 } },
    ]);
    expect(t.lobby.peers()[0].peer).toBe('me');
    // snapshots the hub sends after a resume replace the remote view
    ws2.recv({ t: 'room', room: 'game', peers: [{ peer: 'me', presence: {} }, { peer: 'host', presence: { h: 2 } }] });
    expect(game.peers()[1].presence).toEqual({ h: 2 });
    t.dispose();
  });

  it('not resumed: adopts the new label, re-asserts, and the old self disappears', async () => {
    const { t, ws } = await connect();
    t.lobby.setPresence({ n: 'ann' });
    ws.recv({ t: 'joined', room: '', peer: 'other', presence: { a: 1 } });
    ws.recv({ t: 'joined', room: '', peer: 'gone', presence: {} });
    expect(t.lobby.peers().map((p) => p.peer)).toEqual(['me', 'other', 'gone']);
    ws.serverClose();
    tick(250);
    const ws2 = last();
    ws2.open();
    ws2.recv(welcome('fresh', 'k2', false));
    expect(t.lobby.peers()[0]).toMatchObject({ peer: 'fresh', self: true, presence: { n: 'ann' } });
    expect(t.lobby.peers().some((p) => p.peer === 'me')).toBe(false);
    expect(ws2.of('p')).toEqual([{ t: 'p', room: '', patch: { n: 'ann' } }]);
    ws2.recv({ t: 'room', room: '', peers: [{ peer: 'fresh', presence: { n: 'ann' } }, { peer: 'other', presence: { a: 1 } }] });
    expect(t.lobby.peers().map((p) => p.peer)).toEqual(['fresh', 'other']);
    // the next outage resumes with the new identity
    ws2.serverClose();
    tick(250);
    last().open();
    expect(last().sent[0]).toEqual({ t: 'hello', v: 1, peer: 'fresh', key: 'k2' });
    t.dispose();
  });

  it('fires onEnded(upstream_error) on every room after 60 s of failed attempts, then keeps trying every 5 s', async () => {
    const { t, ws } = await connect();
    const jp = t.join('game');
    ws.recv({ t: 'room', room: 'game', peers: [] });
    const game = await jp;
    const ended: string[] = [];
    game.onEnded((c) => ended.push('game:' + c));
    t.lobby.onEnded((c) => ended.push('lobby:' + c));
    ws.serverClose();
    for (let i = 0; i < 60; i++) {
      tick(1000);
      if (i < 59) expect(ended).toEqual([]);
      const l = last();
      if (l.readyState === 0) l.serverClose(); // every attempt fails
    }
    expect(ended.sort()).toEqual(['game:upstream_error', 'lobby:upstream_error']);
    tick(30_000);
    expect(ended.length).toBe(2); // once
    const n = FakeWS.instances.length;
    last().readyState === 0 && last().serverClose();
    const before = FakeWS.instances.length;
    tick(4999);
    expect(FakeWS.instances.length).toBe(before);
    tick(1);
    expect(FakeWS.instances.length).toBe(before + 1);
    expect(before).toBeGreaterThanOrEqual(n);
    // recovery: the lobby works again, the ended room does not come back
    const ws3 = last();
    ws3.open();
    ws3.recv(welcome('new', 'k9', false));
    expect(t.lobby.connected()).toBe(true);
    expect(ws3.of('join')).toEqual([]);
    expect(game.connected()).toBe(false);
    const again = t.join('game2');
    expect(ws3.of('join')).toEqual([{ t: 'join', room: 'game2' }]);
    ws3.recv({ t: 'room', room: 'game2', peers: [] });
    await again;
    t.dispose();
  });

  it('a successful reconnect before 60 s cancels the ended timer', async () => {
    const { t, ws } = await connect();
    const ended: string[] = [];
    t.lobby.onEnded((c) => ended.push(c));
    ws.serverClose();
    tick(250);
    last().open();
    last().recv(welcome('me', 'k1', true));
    for (let i = 0; i < 24; i++) {
      tick(5000);
      last().recv({ t: 'ping' });
    }
    expect(ended).toEqual([]);
    t.dispose();
  });

  it('drops a socket that stays silent for 8 s and reconnects', async () => {
    const { t, ws } = await connect();
    tick(7000);
    ws.recv({ t: 'ping' }); // any frame counts
    tick(7000);
    expect(t.lobby.connected()).toBe(true);
    tick(2000);
    expect(t.lobby.connected()).toBe(false);
    expect(ws.closeCode).not.toBeNull();
    tick(250);
    expect(FakeWS.instances.length).toBe(2);
    t.dispose();
  });

  it('gives up on an attempt that never answers and tries again', async () => {
    const { t, ws } = await connect();
    ws.serverClose();
    tick(250);
    expect(FakeWS.instances.length).toBe(2); // stays in connecting forever
    tick(LAN_CLIENT.connectMs);
    expect(last().closeCode).not.toBeNull();
    tick(500);
    expect(FakeWS.instances.length).toBe(3);
    t.dispose();
  });

  it('stops for good on bad_version', async () => {
    const { t, ws } = await connect();
    const ended: string[] = [];
    t.lobby.onEnded((c) => ended.push(c));
    ws.serverClose();
    tick(250);
    last().open();
    last().recv({ t: 'error', code: 'bad_version' });
    tick(60_000);
    expect(FakeWS.instances.length).toBe(2);
    expect(ended).toEqual(['bad_version']);
    t.dispose();
  });
});

describe('debug hooks', () => {
  it('cut(ms) closes the socket and blocks reconnecting for ms', async () => {
    const { t, ws } = await connect();
    expect(lanDebug(t)).not.toBeNull();
    t.cut(2000);
    expect(ws.closeCode).toBe(4000);
    expect(t.lobby.connected()).toBe(false);
    tick(1999);
    expect(FakeWS.instances.length).toBe(1);
    tick(1);
    expect(FakeWS.instances.length).toBe(2);
    last().open();
    last().recv(welcome('me', 'k1', true));
    expect(t.lobby.connected()).toBe(true);
    // cutting while a retry is already pending pushes it out
    last().serverClose();
    t.cut(5000);
    tick(4999);
    expect(FakeWS.instances.length).toBe(2);
    tick(1);
    expect(FakeWS.instances.length).toBe(3);
    t.dispose();
  });

  it('a cut longer than the 60 s window ends the rooms', async () => {
    const { t } = await connect();
    const ended: string[] = [];
    t.lobby.onEnded((c) => ended.push(c));
    t.cut(65_000);
    tick(60_000);
    expect(ended).toEqual(['upstream_error']);
    t.dispose();
  });

  it('simulate: lag delays room frames in order, drop only hits updated', async () => {
    const { t, ws } = await connect();
    t.simulate({ lag: 100 });
    ws.recv({ t: 'joined', room: '', peer: 'p2', presence: {} });
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 1 } });
    expect(t.lobby.peers().length).toBe(1);
    tick(99);
    expect(t.lobby.peers().length).toBe(1);
    tick(1);
    expect(t.lobby.peers()[1].presence).toEqual({ a: 1 });
    t.simulate({ lag: 0, jitter: 200, drop: 0 });
    for (let i = 1; i <= 20; i++) ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: i } });
    tick(500);
    expect(t.lobby.peers()[1].presence).toEqual({ a: 20 }); // jitter never reorders
    t.simulate({ jitter: 0, drop: 1 });
    ws.recv({ t: 'updated', room: '', peer: 'p2', presence: { a: 99 } });
    ws.recv({ t: 'joined', room: '', peer: 'p3', presence: {} });
    expect(t.lobby.peers().map((p) => p.peer)).toEqual(['me', 'p2', 'p3']);
    expect(t.lobby.peers()[1].presence).toEqual({ a: 20 });
    t.dispose();
  });

  it('takes lag, jitter and drop from the transport options', async () => {
    const { t, ws } = await connect({}, { ...OPTS, lag: 50, drop: 0, jitter: 0 } as typeof OPTS);
    ws.recv({ t: 'joined', room: '', peer: 'p2', presence: {} });
    expect(t.lobby.peers().length).toBe(1);
    tick(50);
    expect(t.lobby.peers().length).toBe(2);
    t.dispose();
  });

  it('lanDebug is null for other transports', () => {
    expect(lanDebug(null)).toBeNull();
    expect(lanDebug({} as never)).toBeNull();
  });

  it('stats counts presence frames', async () => {
    const { t } = await connect();
    t.lobby.setPresence({ a: 1 });
    expect(t.stats()).toMatchObject({ peer: 'me', sent: 1, linkOpen: true });
    t.dispose();
  });
});

describe('lifecycle', () => {
  it('dispose closes with 1000, stops reconnecting and ends connections', async () => {
    const { t, ws } = await connect();
    const edges: boolean[] = [];
    t.lobby.onConnection((c) => edges.push(c));
    t.dispose();
    t.dispose();
    expect(ws.closeCode).toBe(1000);
    expect(edges).toEqual([false]);
    ws.serverClose();
    tick(120_000);
    expect(FakeWS.instances.length).toBe(1);
    expect(() => t.lobby.setPresence({ a: 1 })).not.toThrow();
  });

  it('pagehide closes with 1000, and the page can come back via reconnect', async () => {
    const listeners = new Map<string, () => void>();
    const target = {
      addEventListener: (type: string, fn: () => void) => void listeners.set(type, fn),
      removeEventListener: (type: string) => void listeners.delete(type),
    };
    const { t, ws } = await connect({ target });
    listeners.get('pagehide')?.();
    expect(ws.closeCode).toBe(1000);
    ws.serverClose(1000);
    tick(250);
    expect(FakeWS.instances.length).toBe(2);
    t.dispose();
    expect(listeners.has('pagehide')).toBe(false);
  });

  it('listener exceptions do not break delivery', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { t, ws } = await connect();
    const seen: number[] = [];
    t.lobby.onPeers(() => {
      throw new Error('boom');
    });
    t.lobby.onPeers((p) => seen.push(p.length));
    tick(16);
    ws.recv({ t: 'joined', room: '', peer: 'p2', presence: {} });
    tick(16);
    expect(seen).toEqual([1, 2]);
    t.dispose();
  });
});
