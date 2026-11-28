import { describe, expect, it } from 'vitest';
import { LAN_LIMITS, type S2C } from '../src/net/lanWire.ts';
import { Relay, type Conn, type RelayClock } from './relay.ts';

class FakeClock implements RelayClock {
  t = 1000;
  private seq = 0;
  private timers = new Map<number, { at: number; fn: () => void }>();
  now(): number {
    return this.t;
  }
  setTimeout(fn: () => void, ms: number): unknown {
    const id = ++this.seq;
    this.timers.set(id, { at: this.t + ms, fn });
    return id;
  }
  clearTimeout(h: unknown): void {
    this.timers.delete(h as number);
  }
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      let best: [number, { at: number; fn: () => void }] | null = null;
      for (const e of this.timers) if (e[1].at <= end && (!best || e[1].at < best[1].at)) best = e;
      if (!best) break;
      this.timers.delete(best[0]);
      this.t = Math.max(this.t, best[1].at);
      best[1].fn();
    }
    this.t = end;
  }
  pending(): number {
    return this.timers.size;
  }
}

interface Client {
  conn: Conn;
  frames: S2C[];
  killed: number[];
  send(msg: unknown): void;
  take(t: S2C['t']): S2C[];
  peer: string;
  key: string;
}

function setup(limits?: Partial<{ -readonly [K in keyof typeof LAN_LIMITS]: number }>) {
  const clock = new FakeClock();
  let n = 0;
  const relay = new Relay({
    clock,
    limits,
    randomId: (len) => (len === 16 ? `peer${String(++n).padStart(12, '0')}` : `key${n}`.padEnd(len, 'k')),
  });
  const mk = (): Client => {
    const frames: S2C[] = [];
    const killed: number[] = [];
    const conn = relay.connect(
      (f) => frames.push(JSON.parse(f) as S2C),
      (c) => killed.push(c),
    );
    const cl: Client = {
      conn,
      frames,
      killed,
      peer: '',
      key: '',
      send: (m) => conn.receive(typeof m === 'string' ? m : JSON.stringify(m)),
      take: (t) => {
        const out = frames.filter((f) => f.t === t);
        for (const f of out) frames.splice(frames.indexOf(f), 1);
        return out;
      },
    };
    return cl;
  };
  const hello = (extra: Record<string, unknown> = {}): Client => {
    const c = mk();
    c.send({ t: 'hello', v: 1, ...extra });
    const w = c.frames.find((f) => f.t === 'welcome');
    if (w && w.t === 'welcome') {
      c.peer = w.peer;
      c.key = w.key;
    }
    return c;
  };
  return { clock, relay, mk, hello };
}

const codes = (c: Client) => c.take('error').map((f) => (f.t === 'error' ? f.code : ''));

describe('hello / welcome / lobby', () => {
  it('welcomes with a 16-char label and a key, then sends the lobby snapshot', () => {
    const { hello } = setup();
    const a = hello();
    expect(a.frames[0]).toMatchObject({ t: 'welcome', app: 'agr-hub', v: 1, resumed: false });
    expect(a.peer).toMatch(/^[a-z0-9]{16}$/);
    expect(a.key.length).toBeGreaterThan(8);
    expect(a.frames[1]).toEqual({ t: 'room', room: '', peers: [{ peer: a.peer, presence: {} }] });
  });

  it('real random labels are 16 lower-case alphanumerics and unique', () => {
    const relay = new Relay();
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const out: S2C[] = [];
      const c = relay.connect((f) => out.push(JSON.parse(f) as S2C));
      c.receive(JSON.stringify({ t: 'hello', v: 1 }));
      const w = out[0];
      if (w.t !== 'welcome') throw new Error('no welcome');
      expect(w.peer).toMatch(/^[a-z0-9]{16}$/);
      seen.add(w.peer);
    }
    expect(seen.size).toBe(40);
    relay.dispose();
  });

  it('tells existing lobby members about a newcomer, and the newcomer sees them', () => {
    const { hello } = setup();
    const a = hello();
    a.frames.length = 0;
    const b = hello();
    expect(a.frames).toEqual([{ t: 'joined', room: '', peer: b.peer, presence: {} }]);
    const snap = b.take('room')[0];
    expect(snap.t === 'room' && snap.peers.map((p) => p.peer).sort()).toEqual([a.peer, b.peer].sort());
  });

  it('rejects a wrong version with bad_version and closes', () => {
    const { mk } = setup();
    const c = mk();
    c.send({ t: 'hello', v: 2 });
    expect(codes(c)).toEqual(['bad_version']);
    expect(c.killed.length).toBe(1);
  });

  it('rejects frames before hello and a second hello', () => {
    const { mk, hello } = setup();
    const c = mk();
    c.send({ t: 'join', room: 'abc' });
    c.send({ t: 'p', room: '', patch: { a: 1 } });
    expect(codes(c)).toEqual(['invalid_argument', 'invalid_argument']);
    const d = hello();
    d.send({ t: 'hello', v: 1 });
    expect(codes(d)).toEqual(['invalid_argument']);
  });

  it('rejects malformed, binary and oversized frames without dying', () => {
    const { hello } = setup();
    const a = hello();
    a.take('room');
    a.send('not json');
    a.send('[1,2]');
    a.send('{"t":5}');
    a.send('null');
    a.conn.receive(Buffer.from([1, 2, 3]));
    a.send('{"t":"p","room":"","patch":{"a":"' + 'x'.repeat(9000) + '"}}');
    a.send({ t: 'nope' });
    expect(codes(a)).toEqual(Array(7).fill('invalid_argument'));
    a.send({ t: 'p', room: '', patch: { ok: 1 } }); // still alive
    expect(codes(a)).toEqual([]);
  });
});

describe('rooms and presence', () => {
  it('join sends a snapshot, others get joined; leave sends left', () => {
    const { hello } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'join', room: 'agr-k7mq' });
    expect(a.take('room').find((f) => f.t === 'room' && f.room === 'agr-k7mq')).toEqual({
      t: 'room',
      room: 'agr-k7mq',
      peers: [{ peer: a.peer, presence: {} }],
    });
    b.frames.length = 0;
    b.send({ t: 'join', room: 'agr-k7mq' });
    const snap = b.take('room')[0];
    expect(snap.t === 'room' && snap.peers.length).toBe(2);
    expect(a.take('joined').filter((f) => f.t === 'joined' && f.room === 'agr-k7mq')).toEqual([
      { t: 'joined', room: 'agr-k7mq', peer: b.peer, presence: {} },
    ]);
    b.send({ t: 'leave', room: 'agr-k7mq' });
    expect(a.take('left')).toEqual([{ t: 'left', room: 'agr-k7mq', peer: b.peer }]);
  });

  it('presence is per room and rooms are isolated', () => {
    const { hello } = setup();
    const a = hello();
    const b = hello();
    const c = hello();
    a.send({ t: 'join', room: 'r1' });
    b.send({ t: 'join', room: 'r1' });
    c.send({ t: 'join', room: 'r2' });
    for (const x of [a, b, c]) x.frames.length = 0;
    a.send({ t: 'p', room: 'r1', patch: { x: 1 } });
    expect(b.take('updated')).toEqual([{ t: 'updated', room: 'r1', peer: a.peer, presence: { x: 1 } }]);
    expect(c.take('updated')).toEqual([]);
    expect(a.take('updated')).toEqual([]); // no echo
    a.send({ t: 'p', room: '', patch: { y: 2 } });
    const lobby = b.take('updated')[0];
    expect(lobby).toMatchObject({ room: '', presence: { y: 2 } }); // r1 object is separate
  });

  it('merges patches and deletes keys with null; the update carries the full object', () => {
    const { hello, clock } = setup();
    const a = hello();
    const b = hello();
    b.frames.length = 0;
    a.send({ t: 'p', room: '', patch: { a: 1, b: { n: [1] } } });
    clock.advance(100);
    a.send({ t: 'p', room: '', patch: { a: 2, c: 'z' } });
    clock.advance(100);
    a.send({ t: 'p', room: '', patch: { b: null } });
    clock.advance(100);
    const ups = b.take('updated');
    expect(ups.map((u) => (u.t === 'updated' ? u.presence : null))).toEqual([
      { a: 1, b: { n: [1] } },
      { a: 2, b: { n: [1] }, c: 'z' },
      { a: 2, c: 'z' },
    ]);
  });

  it('presence for a room the peer has not joined, or with a non-object patch, is invalid', () => {
    const { hello } = setup();
    const a = hello();
    a.take('room');
    a.send({ t: 'p', room: 'nope', patch: { a: 1 } });
    a.send({ t: 'p', room: '', patch: [1] });
    a.send({ t: 'p', room: '', patch: null });
    a.send({ t: 'p', room: 5, patch: {} });
    expect(codes(a)).toEqual(['invalid_argument', 'invalid_argument', 'invalid_argument', 'invalid_argument']);
  });

  it('caps the merged object at 4096 bytes and keeps the old state', () => {
    const { hello, clock } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'p', room: '', patch: { k: 'x'.repeat(2000) } });
    clock.advance(100);
    b.frames.length = 0;
    a.take('room');
    a.send({ t: 'p', room: '', patch: { m: 'y'.repeat(3000) } }); // 5000+ merged
    expect(codes(a)).toEqual(['invalid_argument']);
    clock.advance(100);
    expect(b.take('updated')).toEqual([]);
    // exactly at the limit is fine: {"k":"..."} has 8 bytes of overhead
    a.send({ t: 'p', room: '', patch: { k: 'x'.repeat(LAN_LIMITS.presenceBytes - 8) } });
    expect(codes(a)).toEqual([]);
    a.send({ t: 'p', room: '', patch: { k: 'x'.repeat(LAN_LIMITS.presenceBytes - 7) } });
    expect(codes(a)).toEqual(['invalid_argument']);
    // multi-byte characters count as bytes
    a.send({ t: 'p', room: '', patch: { k: 'é'.repeat(2100) } });
    expect(codes(a)).toEqual(['invalid_argument']);
  });

  it('enforces the presence key grammar, including prototype names', () => {
    const { hello } = setup();
    const a = hello();
    a.take('room');
    const bad = ['__proto__', 'constructor', 'prototype', '1abc', '', 'a b', 'a.b', 'x'.repeat(65), 'é', '-a'];
    for (const k of bad) {
      const raw = `{"t":"p","room":"","patch":{${JSON.stringify(k)}:1}}`; // JSON.parse makes __proto__ an own key
      a.send(raw);
      expect(codes(a), k).toEqual(['invalid_argument']);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    for (const k of ['a', '_a', 'A1', 'a-b', 'a_b', 'x'.repeat(64), 'toString', 'ag']) {
      a.send({ t: 'p', room: '', patch: { [k]: 1 } });
      expect(codes(a), k).toEqual([]);
    }
  });

  it('enforces the room name grammar', () => {
    const { hello } = setup();
    const a = hello();
    a.take('room');
    for (const r of ['', 'Bad', '-x', '_x', '.x', 'a b', 'a'.repeat(49), 'a/b', 'a:b', 5, null]) {
      a.send({ t: 'join', room: r });
      expect(codes(a), String(r)).toEqual(['invalid_argument']);
    }
    for (const r of ['a', '0', 'agr-k7mq', 'a_b.c-d', 'a'.repeat(48)]) {
      a.send({ t: 'join', room: r });
      expect(codes(a), r).toEqual([]);
      a.send({ t: 'leave', room: r });
    }
    a.send({ t: 'leave', room: '' });
    expect(codes(a)).toEqual(['invalid_argument']);
  });

  it('joining a room twice resends the snapshot and does not announce again', () => {
    const { hello } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'join', room: 'r' });
    b.send({ t: 'join', room: 'r' });
    a.frames.length = 0;
    b.frames.length = 0;
    b.send({ t: 'join', room: 'r' });
    expect(a.frames).toEqual([]);
    expect(b.take('room').length).toBe(1);
  });
});

describe('coalescing and rate limit', () => {
  it('relays at most 30 updated frames per second per (peer, room) and never loses the last value', () => {
    const { hello, clock } = setup();
    const a = hello();
    const b = hello();
    b.frames.length = 0;
    for (let i = 1; i <= 100; i++) {
      a.send({ t: 'p', room: '', patch: { n: i } });
      clock.advance(10); // 100 Hz for one second
    }
    clock.advance(100);
    const ups = b.take('updated');
    expect(ups.length).toBeLessThanOrEqual(31);
    expect(ups.length).toBeGreaterThan(20);
    expect(ups[ups.length - 1]).toMatchObject({ presence: { n: 100 } });
    // the first one is immediate
    expect(ups[0]).toMatchObject({ presence: { n: 1 } });
  });

  it('a burst inside one slot becomes one frame carrying the latest object', () => {
    const { hello, clock } = setup();
    const a = hello();
    const b = hello();
    b.frames.length = 0;
    a.send({ t: 'p', room: '', patch: { n: 1 } });
    a.send({ t: 'p', room: '', patch: { n: 2 } });
    a.send({ t: 'p', room: '', patch: { n: 3, m: 1 } });
    expect(b.take('updated').length).toBe(1);
    clock.advance(40);
    const ups = b.take('updated');
    expect(ups).toEqual([{ t: 'updated', room: '', peer: a.peer, presence: { n: 3, m: 1 } }]);
    clock.advance(1000);
    expect(b.take('updated')).toEqual([]);
    expect(clock.pending()).toBeGreaterThan(0); // ping timers only
  });

  it('a patch that changes nothing is not relayed', () => {
    const { hello, clock } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'p', room: '', patch: { n: 1 } });
    clock.advance(100);
    b.frames.length = 0;
    a.send({ t: 'p', room: '', patch: { n: 1 } });
    a.send({ t: 'p', room: '', patch: { gone: null } });
    clock.advance(100);
    expect(b.take('updated')).toEqual([]);
  });

  it('token bucket: excess p frames are merged but relayed later, other excess frames get rate_limited once per second', () => {
    const { hello, clock } = setup();
    const a = hello();
    const b = hello();
    a.take('room');
    b.frames.length = 0;
    for (let i = 1; i <= 300; i++) a.send({ t: 'p', room: '', patch: { n: i } }); // same millisecond
    expect(codes(a)).toEqual([]); // p excess is not an error
    expect(b.take('updated').length).toBe(1);
    clock.advance(100);
    const later = b.take('updated');
    expect(later.length).toBe(1);
    expect(later[0]).toMatchObject({ presence: { n: 300 } });
    // non-p flood: 80 burst tokens are gone, so a join flood is rate limited, reported once per second
    clock.advance(10_000);
    for (let i = 0; i < 300; i++) a.send({ t: 'join', room: 'Bad' });
    const errs = codes(a);
    expect(errs.filter((c) => c === 'rate_limited').length).toBe(1);
    expect(errs.filter((c) => c === 'invalid_argument').length).toBe(LAN_LIMITS.burst);
    clock.advance(1000);
    for (let i = 0; i < 300; i++) a.send({ t: 'join', room: 'Bad' });
    expect(codes(a).filter((c) => c === 'rate_limited').length).toBe(1);
  });

  it('refills at 40 messages per second', () => {
    const { hello, clock } = setup();
    const a = hello();
    a.take('room');
    for (let i = 0; i < 200; i++) a.send({ t: 'join', room: 'Bad' });
    a.take('error');
    clock.advance(500); // 20 tokens
    for (let i = 0; i < 100; i++) a.send({ t: 'join', room: 'Bad' });
    const errs = codes(a);
    expect(errs.filter((c) => c === 'invalid_argument').length).toBe(20);
  });

  it('pong does not use tokens', () => {
    const { hello } = setup();
    const a = hello();
    a.take('room');
    for (let i = 0; i < 500; i++) a.send({ t: 'pong' });
    a.send({ t: 'join', room: 'Bad' });
    expect(codes(a)).toEqual(['invalid_argument']);
  });
});

describe('limits', () => {
  it('4 named rooms per peer', () => {
    const { hello } = setup();
    const a = hello();
    a.take('room');
    for (const r of ['r1', 'r2', 'r3', 'r4']) a.send({ t: 'join', room: r });
    expect(codes(a)).toEqual([]);
    a.send({ t: 'join', room: 'r5' });
    expect(a.take('error')).toEqual([{ t: 'error', room: 'r5', code: 'limit_reached' }]);
    a.send({ t: 'leave', room: 'r1' });
    a.send({ t: 'join', room: 'r5' });
    expect(codes(a)).toEqual([]);
  });

  it('16 peers per named room', () => {
    const { hello } = setup();
    const cs = Array.from({ length: 17 }, () => hello());
    for (let i = 0; i < 16; i++) cs[i].send({ t: 'join', room: 'full' });
    for (let i = 0; i < 16; i++) expect(codes(cs[i])).toEqual([]);
    cs[16].send({ t: 'join', room: 'full' });
    expect(cs[16].take('error')).toEqual([{ t: 'error', room: 'full', code: 'limit_reached' }]);
    cs[0].send({ t: 'leave', room: 'full' });
    cs[16].send({ t: 'join', room: 'full' });
    expect(codes(cs[16])).toEqual([]);
  });

  it('64 peers in total, counting peers in grace', () => {
    const { hello, mk, relay } = setup();
    const cs = Array.from({ length: 64 }, () => hello());
    expect(relay.stats().peers).toBe(64);
    const extra = mk();
    extra.send({ t: 'hello', v: 1 });
    expect(codes(extra)).toEqual(['limit_reached']);
    expect(extra.killed.length).toBe(1);
    cs[0].conn.close(1006); // grace keeps its slot
    const again = mk();
    again.send({ t: 'hello', v: 1 });
    expect(codes(again)).toEqual(['limit_reached']);
  });
});

describe('grace, resume and liveness', () => {
  it('keeps a closed peer for 6 s invisibly and resumes it with fresh snapshots', () => {
    const { hello, mk, clock, relay } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'join', room: 'game' });
    b.send({ t: 'join', room: 'game' });
    a.send({ t: 'p', room: 'game', patch: { s: 1 } });
    clock.advance(100);
    a.conn.close(1006);
    b.frames.length = 0;
    clock.advance(5000);
    expect(b.take('left').concat(b.take('joined'), b.take('updated'))).toEqual([]); // others see nothing
    expect(relay.stats().peers).toBe(2);
    b.send({ t: 'p', room: 'game', patch: { s: 9 } }); // updates while a is away are folded into the snapshot
    clock.advance(100);
    const a2 = mk();
    a2.send({ t: 'hello', v: 1, peer: a.peer, key: a.key });
    expect(a2.frames[0]).toEqual({ t: 'welcome', app: 'agr-hub', v: 1, peer: a.peer, key: a.key, resumed: true });
    const snaps = a2.take('room');
    expect(snaps.map((s) => (s.t === 'room' ? s.room : null)).sort()).toEqual(['', 'game']);
    const game = snaps.find((s) => s.t === 'room' && s.room === 'game');
    expect(game && game.t === 'room' && game.peers.find((p) => p.peer === a.peer)?.presence).toEqual({ s: 1 });
    expect(game && game.t === 'room' && game.peers.find((p) => p.peer === b.peer)?.presence).toEqual({ s: 9 });
    clock.advance(20_000);
    expect(b.take('left')).toEqual([]);
    expect(b.take('joined')).toEqual([]);
    expect(relay.stats().peers).toBe(2);
  });

  it('removes the peer after the grace period and tells its rooms', () => {
    const { hello, clock, relay } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'join', room: 'game' });
    b.send({ t: 'join', room: 'game' });
    a.conn.close(1006);
    b.frames.length = 0;
    clock.advance(5999);
    expect(b.take('left')).toEqual([]);
    clock.advance(2);
    const left = b.take('left').map((f) => (f.t === 'left' ? `${f.room}:${f.peer}` : ''));
    expect(left.sort()).toEqual([`:${a.peer}`, `game:${a.peer}`]);
    expect(relay.stats().peers).toBe(1);
    // too late to resume: a brand new peer
    const late = relay.connect((f) => b.frames.push(JSON.parse(f) as S2C));
    late.receive(JSON.stringify({ t: 'hello', v: 1, peer: a.peer, key: a.key }));
    const w = b.frames.find((f) => f.t === 'welcome');
    expect(w).toMatchObject({ resumed: false });
    expect(w && w.t === 'welcome' && w.peer).not.toBe(a.peer);
  });

  it('a wrong key creates a new peer and leaves the old one alone', () => {
    const { hello, mk, clock, relay } = setup();
    const a = hello();
    a.conn.close(1006);
    const imp = mk();
    imp.send({ t: 'hello', v: 1, peer: a.peer, key: 'wrong' });
    const w = imp.frames[0];
    expect(w).toMatchObject({ t: 'welcome', resumed: false });
    expect(w.t === 'welcome' && w.peer).not.toBe(a.peer);
    imp.send({ t: 'hello', v: 1, peer: 'unknownpeer', key: 'k' });
    expect(codes(imp)).toEqual(['invalid_argument']); // second hello on the same conn
    const imp2 = mk();
    imp2.send({ t: 'hello', v: 1, peer: 'unknownpeer0000', key: 'k' });
    expect(imp2.frames[0]).toMatchObject({ t: 'welcome', resumed: false });
    clock.advance(7000);
    expect(relay.stats().peers).toBe(2); // a was removed after grace
  });

  it('a close with code 1000 removes the peer at once', () => {
    const { hello } = setup();
    const a = hello();
    const b = hello();
    a.send({ t: 'join', room: 'g' });
    b.send({ t: 'join', room: 'g' });
    b.frames.length = 0;
    a.conn.close(1000);
    expect(b.take('left').map((f) => (f.t === 'left' ? f.room : '')).sort()).toEqual(['', 'g']);
  });

  it('a resume replaces a still-open socket without anyone seeing a leave', () => {
    const { hello, mk, clock } = setup();
    const a = hello();
    const b = hello();
    b.frames.length = 0;
    const a2 = mk();
    a2.send({ t: 'hello', v: 1, peer: a.peer, key: a.key });
    expect(a.killed).toEqual([4000]);
    a.conn.close(1006); // the old socket's close event arrives late and must be harmless
    clock.advance(20_000);
    expect(b.take('left').concat(b.take('joined'))).toEqual([]);
    expect(a2.frames[0]).toMatchObject({ resumed: true });
  });

  it('pings every 5 s and terminates a silent socket after 15 s', () => {
    const { hello, clock, relay } = setup();
    const a = hello();
    clock.advance(4999);
    expect(a.take('ping').length).toBe(0);
    clock.advance(2);
    expect(a.take('ping').length).toBe(1);
    clock.advance(4998);
    expect(a.killed).toEqual([]);
    clock.advance(5002);
    expect(a.killed).toEqual([4008]);
    expect(relay.stats().connected).toBe(0);
    expect(relay.stats().peers).toBe(1); // in grace
    clock.advance(6100);
    expect(relay.stats().peers).toBe(0);
  });

  it('any frame keeps a socket alive', () => {
    const { hello, clock } = setup();
    const a = hello();
    for (let i = 0; i < 20; i++) {
      clock.advance(5000);
      a.send({ t: 'pong' });
    }
    expect(a.killed).toEqual([]);
    const b = hello();
    for (let i = 0; i < 20; i++) {
      clock.advance(5000);
      b.send({ t: 'p', room: '', patch: { i } });
    }
    expect(b.killed).toEqual([]);
  });

  it('dispose clears timers and closes sockets', () => {
    const { hello, relay, clock } = setup();
    const a = hello();
    a.send({ t: 'p', room: '', patch: { a: 1 } });
    a.send({ t: 'p', room: '', patch: { a: 2 } });
    relay.dispose();
    expect(a.killed).toEqual([1001]);
    expect(clock.pending()).toBe(0);
  });
});

describe('fuzz', () => {
  it('survives 10000 random frames, binary included', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
    const { relay, mk, clock } = setup();
    const clients = Array.from({ length: 6 }, () => mk());
    const types = ['hello', 'join', 'leave', 'p', 'pong', 'ping', 'x', 'welcome', '', 5];
    const rooms = ['', 'a', 'b', 'Bad', '__proto__', 'a'.repeat(60), 7, null, 'agr-k7mq'];
    const keys = ['a', 'b', '__proto__', 'constructor', 'prototype', '', 'k'.repeat(70), 'ok_1'];
    const junkValue = (d = 0): unknown =>
      pick([() => null, () => rnd(), () => 'x'.repeat(Math.floor(rnd() * 600)), () => true, () => [], () => ({}),
        () => (d < 4 ? { [pick(keys)]: junkValue(d + 1) } : 1), () => (d < 4 ? [junkValue(d + 1)] : 2)])();
    let handled = 0;
    for (let i = 0; i < 10_000; i++) {
      const c = pick(clients);
      const r = rnd();
      let data: unknown;
      if (r < 0.1) data = Buffer.from(Array.from({ length: Math.floor(rnd() * 40) }, () => Math.floor(rnd() * 256)));
      else if (r < 0.15) data = new Uint8Array(Math.floor(rnd() * 20)).buffer;
      else if (r < 0.2) data = Array.from({ length: Math.floor(rnd() * 80) }, () => String.fromCharCode(Math.floor(rnd() * 128))).join('');
      else if (r < 0.22) data = undefined;
      else if (r < 0.25) data = JSON.stringify(junkValue());
      else {
        const t = pick(types);
        const m: Record<string, unknown> = { t };
        if (rnd() < 0.8) m.room = pick(rooms);
        if (rnd() < 0.8) m.patch = rnd() < 0.8 ? { [pick(keys)]: junkValue(), [pick(keys)]: junkValue() } : junkValue();
        if (t === 'hello') {
          m.v = rnd() < 0.8 ? 1 : junkValue();
          if (rnd() < 0.3) m.peer = junkValue();
        }
        data = JSON.stringify(m);
      }
      expect(() => c.conn.receive(data)).not.toThrow();
      handled++;
      if (rnd() < 0.02) clock.advance(Math.floor(rnd() * 3000));
      if (rnd() < 0.003) expect(() => c.conn.close(pick([1000, 1006, undefined]))).not.toThrow();
    }
    expect(handled).toBe(10_000);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(() => relay.stats()).not.toThrow();
    relay.dispose();
  });
});
