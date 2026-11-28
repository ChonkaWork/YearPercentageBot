import { describe, expect, it, vi } from 'vitest';
import { createRoomTransport, type RoomDeps } from './roomAdapter';

type Err = { code: string; message: string };

class Clock {
  t = 0;
  timers: { id: number; at: number; fn: () => void }[] = [];
  n = 0;
  setTimeout = (fn: () => void, ms: number): unknown => {
    const id = ++this.n;
    this.timers.push({ id, at: this.t + ms, fn });
    return id;
  };
  clearTimeout = (id: unknown): void => {
    this.timers = this.timers.filter((x) => x.id !== id);
  };
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at);
      const nx = this.timers[0];
      if (!nx || nx.at > end) break;
      this.t = nx.at;
      this.timers.shift();
      nx.fn();
    }
    this.t = end;
  }
}

function peer(id: string, over: Partial<ClaudeRoomPeer> = {}): ClaudeRoomPeer {
  return { peer: id, sameTab: false, isMe: false, kind: 'viewer', guest: false, by: null, presence: Object.freeze({}), updatedAt: 1, ...over };
}

class FakeShared {
  snap: readonly ClaudeRoomPeer[] = Object.freeze([]);
  conn = true;
  peerHandlers: { h: () => void; onError?: (e: Err) => void }[] = [];
  connHandlers: { h: (c: boolean) => void; onError?: (e: Err) => void }[] = [];
  writes: { at: number; patch: Record<string, unknown> }[] = [];
  reject: Err | null = null;
  constructor(private clock: Clock) {}
  presence = (patch: Record<string, unknown>): Promise<void> => {
    this.writes.push({ at: this.clock.t, patch });
    return this.reject ? Promise.reject(this.reject) : Promise.resolve();
  };
  peers = (): readonly ClaudeRoomPeer[] => this.snap;
  onPeers = (h: () => void, onError?: (e: Err) => void): (() => void) => {
    const e = { h, onError };
    this.peerHandlers.push(e);
    return () => {
      this.peerHandlers = this.peerHandlers.filter((x) => x !== e);
    };
  };
  connected = (): boolean => this.conn;
  onConnection = (h: (c: boolean) => void, onError?: (e: Err) => void): (() => void) => {
    const e = { h, onError };
    this.connHandlers.push(e);
    return () => {
      this.connHandlers = this.connHandlers.filter((x) => x !== e);
    };
  };
  setPeers(list: ClaudeRoomPeer[]): void {
    this.snap = Object.freeze(list);
    for (const e of [...this.peerHandlers]) e.h();
  }
  setConn(c: boolean): void {
    this.conn = c;
    for (const e of [...this.connHandlers]) e.h(c);
  }
  fail(code: string): void {
    for (const e of [...this.peerHandlers]) e.onError?.({ code, message: code });
  }
}
class FakeNamed extends FakeShared {
  left = 0;
  constructor(
    clock: Clock,
    readonly name: string,
  ) {
    super(clock);
  }
  leave = (): Promise<void> => {
    this.left++;
    return Promise.resolve();
  };
}
class FakeRoom extends FakeShared {
  named = new Map<string, FakeNamed>();
  emit = vi.fn();
  on = vi.fn();
  joinError: string | null = null;
  constructor(private c2: Clock) {
    super(c2);
  }
  join = (name: string): Promise<ClaudeNamedRoom> => {
    if (this.joinError) return Promise.reject({ code: this.joinError, message: 'x' });
    const r = new FakeNamed(this.c2, name);
    this.named.set(name, r);
    return Promise.resolve(r as unknown as ClaudeNamedRoom);
  };
}

function setup(): { clock: Clock; room: FakeRoom; deps: RoomDeps } {
  const clock = new Clock();
  const room = new FakeRoom(clock);
  const deps: RoomDeps = {
    use: (cap) => Promise.resolve(cap === 'room' ? room : null),
    now: () => clock.t,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  };
  return { clock, room, deps };
}

describe('room adapter (fake window.claude)', () => {
  it('resolves null when the capability is absent, null, throws or is not an object', async () => {
    expect(await createRoomTransport({ mode: 'room' }, { use: undefined })).toBeNull();
    expect(await createRoomTransport({ mode: 'room' }, { use: () => Promise.resolve(null) })).toBeNull();
    expect(await createRoomTransport({ mode: 'room' }, { use: () => Promise.resolve('x') })).toBeNull();
    expect(await createRoomTransport({ mode: 'room' }, { use: () => Promise.reject(new Error('nope')) })).toBeNull();
    expect(
      await createRoomTransport({ mode: 'room' }, {
        use: () => {
          throw new Error('sync');
        },
      }),
    ).toBeNull();
    // without injected deps and without a window it is null as well
    expect(await createRoomTransport({ mode: 'room' })).toBeNull();
  });

  it('maps peers: self is sameTab, other tabs of the same account are other players, agents are ignored', async () => {
    const { room, deps } = setup();
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    expect(t.kind).toBe('room');
    expect(t.lobby.name).toBeNull();
    const a = peer('mine', { sameTab: true, isMe: true, presence: Object.freeze({ x: 1 }) });
    const b = peer('mine2', { sameTab: false, isMe: true });
    const c = peer('claude', { kind: 'agent' });
    const d = peer('other');
    room.setPeers([a, b, c, d]);
    const ps = t.lobby.peers();
    expect(ps.map((p) => [p.peer, p.self])).toEqual([['mine', true], ['mine2', false], ['other', false]]);
    expect(t.lobby.peers()).toBe(ps); // same array until the snapshot changes
    const first = ps[0];
    room.setPeers([a, b, c, d, peer('new')]);
    expect(t.lobby.peers()[0]).toBe(first); // unchanged peers keep their object
    expect(t.lobby.peers()).toHaveLength(4);
    expect(first.presence).toEqual({ x: 1 });
    const seen: number[] = [];
    const un = t.lobby.onPeers((p) => seen.push(p.length));
    room.setPeers([a]);
    expect(seen).toEqual([1]);
    un();
    room.setPeers([a, d]);
    expect(seen).toEqual([1]);
  });

  it('coalesces writes with a hard 50 ms floor and forwards null deletes', async () => {
    const { clock, room, deps } = setup();
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    t.lobby.setPresence({ a: 1 });
    expect(room.writes).toHaveLength(1);
    clock.advance(10);
    t.lobby.setPresence({ b: 2 });
    clock.advance(10);
    t.lobby.setPresence({ b: 3, a: null });
    expect(room.writes).toHaveLength(1);
    clock.advance(29);
    expect(room.writes).toHaveLength(1);
    clock.advance(2);
    expect(room.writes).toHaveLength(2);
    expect(room.writes[1].patch).toEqual({ b: 3, a: null });
    expect(room.writes[1].at - room.writes[0].at).toBeGreaterThanOrEqual(50);
    // a long burst never exceeds 20 writes per second
    const base = room.writes.length;
    for (let i = 0; i < 1000; i++) {
      t.lobby.setPresence({ n: i });
      clock.advance(1);
    }
    expect(room.writes.length - base).toBeLessThanOrEqual(20 * 1 + 1);
    clock.advance(100);
    expect(room.writes[room.writes.length - 1].patch).toEqual({ n: 999 });
    expect(room.emit).not.toHaveBeenCalled();
    expect(room.on).not.toHaveBeenCalled();
  });

  it('logs invalid_argument once with the byte size and ends every room on a terminal code', async () => {
    const { clock, room, deps } = setup();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    const game = await t.join('agr-abcd');
    const named = room.named.get('agr-abcd')!;
    room.reject = { code: 'invalid_argument', message: 'too big' };
    t.lobby.setPresence({ big: 1 });
    clock.advance(100);
    t.lobby.setPresence({ big: 2 });
    await Promise.resolve();
    await Promise.resolve();
    expect(err).toHaveBeenCalledTimes(1);
    expect(String(err.mock.calls[0][0])).toMatch(/\d+ bytes/);
    err.mockRestore();
    // a non-terminal rejection is ignored
    room.reject = { code: 'upstream_error', message: 'x' };
    t.lobby.setPresence({ z: 1 });
    clock.advance(100);
    await Promise.resolve();
    const ended: string[] = [];
    t.lobby.onEnded((c) => ended.push('lobby:' + c));
    game.onEnded((c) => ended.push('game:' + c));
    expect(ended).toEqual([]);
    room.reject = { code: 'revoked', message: 'x' };
    t.lobby.setPresence({ z: 2 });
    clock.advance(100);
    await Promise.resolve();
    await Promise.resolve();
    expect(ended.sort()).toEqual(['game:revoked', 'lobby:revoked']);
    // after the end nothing is written any more
    const n = room.writes.length + named.writes.length;
    game.setPresence({ q: 1 });
    clock.advance(200);
    expect(room.writes.length + named.writes.length).toBe(n);
    expect(game.connected()).toBe(false);
  });

  it('terminal codes from listeners end all rooms; a named room error ends only that room', async () => {
    const { room, deps } = setup();
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    const g1 = await t.join('agr-aaaa');
    const g2 = await t.join('agr-bbbb');
    const ended: string[] = [];
    t.lobby.onEnded((c) => ended.push('lobby:' + c));
    g1.onEnded((c) => ended.push('g1:' + c));
    g2.onEnded((c) => ended.push('g2:' + c));
    room.named.get('agr-aaaa')!.fail('upstream_error');
    expect(ended).toEqual(['g1:upstream_error']);
    room.fail('upstream_error'); // not terminal for the lobby
    expect(ended).toEqual(['g1:upstream_error']);
    room.fail('not_granted');
    expect(ended.sort()).toEqual(['g1:upstream_error', 'g2:not_granted', 'lobby:not_granted']);
    for (const code of ['capability_disabled', 'capability_removed', 'transform_error']) {
      const s = setup();
      const tt = (await createRoomTransport({ mode: 'room' }, s.deps))!;
      const got: string[] = [];
      tt.lobby.onEnded((c) => got.push(c));
      s.room.fail(code);
      expect(got).toEqual([code]);
    }
  });

  it('debounces a connected -> disconnected edge by 2 s and reports reconnects at once', async () => {
    const { clock, room, deps } = setup();
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    const edges: boolean[] = [];
    t.lobby.onConnection((c) => edges.push(c));
    expect(t.lobby.connected()).toBe(true);
    room.setConn(false);
    clock.advance(1900);
    expect(t.lobby.connected()).toBe(true);
    room.setConn(true); // flapped back in time
    clock.advance(500);
    expect(edges).toEqual([]);
    room.setConn(false);
    clock.advance(1999);
    expect(t.lobby.connected()).toBe(true);
    clock.advance(2);
    expect(t.lobby.connected()).toBe(false);
    expect(edges).toEqual([false]);
    room.setConn(true);
    expect(t.lobby.connected()).toBe(true);
    expect(edges).toEqual([false, true]);
  });

  it('starts disconnected when the platform is not connected yet', async () => {
    const { room, deps } = setup();
    room.conn = false;
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    expect(t.lobby.connected()).toBe(false);
    const edges: boolean[] = [];
    t.lobby.onConnection((c) => edges.push(c));
    room.setConn(true);
    expect(edges).toEqual([true]);
  });

  it('join: wraps named rooms, rejects with the error code, leaves through the platform', async () => {
    const { room, deps } = setup();
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    await expect(t.join('Bad Name')).rejects.toThrow('invalid_argument');
    room.joinError = 'limit_reached';
    await expect(t.join('agr-abcd')).rejects.toThrow('limit_reached');
    room.joinError = null;
    const g = await t.join('agr-abcd');
    expect(g.name).toBe('agr-abcd');
    expect(await t.join('agr-abcd')).toBe(g);
    const named = room.named.get('agr-abcd')!;
    named.setPeers([peer('me', { sameTab: true, presence: Object.freeze({ v: 1 }) }), peer('bot', { kind: 'agent' })]);
    expect(g.peers().map((p) => [p.peer, p.self])).toEqual([['me', true]]);
    g.setPresence({ role: 'H' });
    expect(named.writes).toHaveLength(1);
    expect(room.writes).toHaveLength(0); // named rooms are separate writers
    g.leave();
    expect(named.left).toBe(1);
    g.leave();
    expect(named.left).toBe(1);
    g.setPresence({ ignored: 1 });
    expect(named.writes).toHaveLength(1);
    const g2 = await t.join('agr-abcd'); // joining again after a leave makes a fresh room
    expect(g2).not.toBe(g);
    t.dispose();
    expect(room.named.get('agr-abcd')!.left).toBe(1);
  });

  it('never throws from setPresence even when the platform throws', async () => {
    const { clock, room, deps } = setup();
    room.presence = () => {
      throw new Error('boom');
    };
    const t = (await createRoomTransport({ mode: 'room' }, deps))!;
    expect(() => t.lobby.setPresence({ a: 1 })).not.toThrow();
    clock.advance(100);
    expect(typeof t.now()).toBe('number');
  });
});
