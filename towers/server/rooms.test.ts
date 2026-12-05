import { describe, expect, it } from 'vitest';
import { POWER_IDS } from '../src/engine/core.ts';
import { newGame, viewFor } from '../src/engine/engine.ts';
import type { GameState, Intent, Seat } from '../src/shared/types.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import { ABANDONED_MS, cleanName, parseFrame, parseIntent, plausibleGame, Rooms } from './rooms.ts';
import { driveFake, FakeClient } from './testkit.ts';

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function setup(homeCode: string | null = null, seed = 7) {
  const clock = { t: 1_000_000 };
  const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(seed), homeCode });
  return { rooms, clock };
}

/** A started room with two clients. */
function started(powers = false, homeCode: string | null = null) {
  const s = setup(homeCode);
  const a = new FakeClient(s.rooms);
  a.send({ t: 'create', name: 'Аня', powers });
  a.view();
  const b = new FakeClient(s.rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return { ...s, a, b };
}

const intent = (c: FakeClient, i: Intent): void => c.send({ t: 'intent', intent: i });
const mover = (a: FakeClient, b: FakeClient): [FakeClient, FakeClient] => (a.view()!.game!.turn === 0 ? [a, b] : [b, a]);

describe('create / join / auto-start', () => {
  it('creates a room with a 4-letter code and a 24-hex token', () => {
    const { a } = started();
    expect(a.code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{4}$`));
    expect(a.token).toMatch(/^[0-9a-f]{24}$/);
    expect(a.seat).toBe(0);
  });

  it('welcomes a new socket and lists open rooms with their charm flag', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'towers-hub', v: 1 });
    expect(lobby.last('rooms')?.open).toEqual([]);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', powers: true });
    a.view();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', powers: true }]);
    expect(a.view()!.powers).toBe(true);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code.toLowerCase(), name: 'Б' });
    expect(lobby.last('rooms')?.open).toEqual([]);
    expect(b.view()!.powers).toBe(true);
  });

  it('lists a room whose host is away', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', powers: false });
    a.view();
    a.close();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', powers: false }]);
  });

  it('the game starts once, when the second seat fills; each seat gets its own `you`; the charm flag decides pick or setup', () => {
    for (const powers of [false, true]) {
      const s = setup();
      const a = new FakeClient(s.rooms);
      a.send({ t: 'create', name: 'Аня', powers });
      expect(a.view()!.game).toBeNull();
      const b = new FakeClient(s.rooms);
      b.send({ t: 'join', code: a.code, name: 'Богдан' });
      const va = a.view()!;
      const vb = b.view()!;
      expect(b.seat).toBe(1);
      expect(va.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
      expect(va.game!.phase).toBe(powers ? 'pick' : 'setup');
      expect(va.game!.opts.powers).toBe(powers);
      expect(va.game!.you).toBe(0);
      expect(vb.game!.you).toBe(1);
      expect(va.game!.yourTurn).toBe(va.game!.turn === 0);
      expect(vb.game!.yourTurn).toBe(vb.game!.turn === 1);
      expect(va.game!.board).toEqual(vb.game!.board);
      expect(va.game!.offer).toEqual(vb.game!.offer);
      expect(va.game!.offer.length).toBe(powers ? 3 : 0);
    }
  });

  it('deals a different game to each room (random seed) and the same one for a fixed seed', () => {
    const offerOf = (rooms: Rooms): string => {
      const x = new FakeClient(rooms);
      x.send({ t: 'create', name: 'a', powers: true });
      x.view();
      const y = new FakeClient(rooms);
      y.send({ t: 'join', code: x.code, name: 'b' });
      const g = x.view()!.game!;
      return JSON.stringify([g.offer, g.first]);
    };
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) seen.add(offerOf(new Rooms({ store: null })));
    expect(seen.size).toBeGreaterThan(1);
    expect(offerOf(new Rooms({ store: null, seed: 42 }))).toBe(offerOf(new Rooms({ store: null, seed: 42 })));
  });

  it('answers no_room, room_full and limit_reached', () => {
    const { rooms, a } = started();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: 'ZZZZ', name: 'x' });
    expect(c.lastRejected()).toBe('no_room');
    c.send({ t: 'join', code: a.code, name: 'x' });
    expect(c.lastRejected()).toBe('room_full');
    const { rooms: r2 } = setup(null, 3);
    for (let i = 0; i < WIRE_LIMITS.rooms; i++) {
      const k = new FakeClient(r2);
      k.send({ t: 'create', name: `p${i}`, powers: false });
      k.view();
    }
    const extra = new FakeClient(r2);
    extra.send({ t: 'create', name: 'late', powers: false });
    expect(extra.lastRejected()).toBe('limit_reached');
    expect(r2.stats().rooms).toBe(WIRE_LIMITS.rooms);
  });

  it('cleans names', () => {
    expect(cleanName('  Аня\u0000\u0007\n ')).toBe('Аня');
    expect(cleanName('')).toBe('Гість');
    expect(cleanName('0123456789abcdefXYZ')).toBe('0123456789abcdef');
    expect(Array.from(cleanName('ї'.repeat(40))).length).toBe(16);
  });

  it('gives the home code 1111 to the first room, random codes to later ones, and no home code when off', () => {
    const rooms = new Rooms({ store: null, random: lcg(5), homeCode: '1111' });
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'a', powers: false });
    a.view();
    expect(a.code).toBe('1111');
    const c = new FakeClient(rooms);
    c.send({ t: 'create', name: 'c', powers: false });
    c.view();
    expect(c.code).toMatch(/^[A-Z]{4}$/);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: '1111', name: 'b' });
    expect(b.view()!.seats[1]!.name).toBe('b');
    const off = new Rooms({ store: null, random: lcg(5), homeCode: null });
    const d = new FakeClient(off);
    d.send({ t: 'create', name: 'd', powers: false });
    d.view();
    expect(d.code).toMatch(/^[A-Z]{4}$/);
  });
});

describe('seats: leave and takeover', () => {
  it('room_full while both are connected; a disconnected seat can be taken over with a new token', () => {
    const { rooms, a, b } = started();
    const oldToken = b.token;
    b.close();
    const lobby = new FakeClient(rooms);
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', powers: false }]);
    lobby.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(lobby.last('seated')).toMatchObject({ seat: 1 });
    const v = lobby.view()!;
    expect(lobby.token).not.toBe(oldToken);
    expect(v.seats[1]).toEqual({ name: 'Нова', connected: true });
    expect(v.game!.you).toBe(1);
    expect(a.view()!.seats[1]).toEqual({ name: 'Нова', connected: true });
    const x = new FakeClient(rooms);
    x.send({ t: 'rejoin', code: a.code, token: oldToken });
    expect(x.lastRejected()).toBe('bad_token');
    x.send({ t: 'join', code: a.code, name: 'z' });
    expect(x.lastRejected()).toBe('room_full');
    expect(x.last('rooms')?.open).toEqual([]);
  });

  it('takes over the lowest disconnected seat when both are away', () => {
    const { rooms, a, b } = started();
    a.close();
    b.close();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: a.code, name: 'c' });
    expect(c.last('seated')).toMatchObject({ seat: 0 });
  });

  it('does not recreate the game when a seat is retaken', () => {
    const { rooms, a, b } = started();
    driveFake([a, b], 3);
    const before = a.view()!.game!;
    expect(before.last).not.toBeNull();
    b.close();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: a.code, name: 'c' });
    expect(c.view()!.game!.log).toEqual(before.log);
    expect(c.view()!.game!.witches).toEqual(before.witches);
  });

  it('leave frees the seat and forgets the token; a room with both seats free is deleted', () => {
    const { rooms, a, b } = started();
    const tokenB = b.token;
    b.send({ t: 'leave' });
    expect(b.last('rooms')).toBeDefined();
    expect(a.view()!.seats[1]).toBeNull();
    expect(a.view()!.game).not.toBeNull();
    const x = new FakeClient(rooms);
    x.send({ t: 'rejoin', code: a.code, token: tokenB });
    expect(x.lastRejected()).toBe('bad_token');
    x.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(x.view()!.seats[1]!.name).toBe('Нова');
    a.send({ t: 'leave' });
    expect(rooms.stats().rooms).toBe(1);
    x.send({ t: 'leave' });
    expect(rooms.stats().rooms).toBe(0);
    const y = new FakeClient(rooms);
    y.send({ t: 'join', code: a.code, name: 'q' });
    expect(y.lastRejected()).toBe('no_room');
  });
});

describe('rejoin', () => {
  it('replaces the old socket and keeps the seat', () => {
    const { rooms, a, b } = started();
    const token = a.token;
    const a2 = new FakeClient(rooms);
    a2.send({ t: 'rejoin', code: a.code.toLowerCase(), token });
    expect(a2.last('seated')).toMatchObject({ seat: 0, token });
    expect(a2.view()!.game).toEqual(a.view()!.game);
    expect(a.killed).toBe(true);
    a.close();   // the old socket's late close must not mark the seat away
    expect(b.view()!.seats[0]).toEqual({ name: 'Аня', connected: true });
    a.clear();
    a.send({ t: 'intent', intent: { t: 'resign' } });
    expect(a.frames).toEqual([]);
  });

  it('rejects a bad token and an unknown room', () => {
    const { rooms, a } = started();
    const x = new FakeClient(rooms);
    x.send({ t: 'rejoin', code: a.code, token: 'deadbeef' });
    expect(x.lastRejected()).toBe('bad_token');
    x.send({ t: 'rejoin', code: 'QQQQ', token: a.token });
    expect(x.lastRejected()).toBe('no_room');
    expect(a.killed).toBe(false);
  });

  it('marks the seat away on close and back on rejoin', () => {
    const { rooms, a, b } = started();
    b.close();
    expect(a.view()!.seats[1]).toEqual({ name: 'Богдан', connected: false });
    const b2 = new FakeClient(rooms);
    b2.send({ t: 'rejoin', code: a.code, token: b.token });
    expect(a.view()!.seats[1]!.connected).toBe(true);
  });
});

describe('intents', () => {
  it('rejects intents outside a room and before the game starts', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    intent(x, { t: 'resign' });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a', powers: false });
    x.view();
    intent(x, { t: 'resign' });
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and changes nothing', () => {
    const { a, b } = started(true);
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    intent(other, { t: 'pick', power: other.view()!.game!.offer[0] });
    expect(other.lastRejected()).toBe('not_your_turn');
    intent(mv, { t: 'place', c: 3 });
    expect(mv.lastRejected()).toBe('bad_phase');
    intent(mv, { t: 'pick', power: POWER_IDS.find((p) => !mv.view()!.game!.offer.includes(p))! });
    expect(mv.lastRejected()).toBe('not_on_offer');
    intent(mv, { t: 'again', on: true });
    expect(mv.lastRejected()).toBe('bad_phase');
    expect(a.view()!.rev).toBe(rev);
    expect(b.view()!.rev).toBe(rev);
  });

  it('applies an accepted intent and sends both seats a state with their own `you`', () => {
    const { a, b } = started();
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    intent(mv, { t: 'place', c: 12 });
    expect(mv.lastRejected()).toBeUndefined();
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    expect(a.view()!.game!.you).toBe(0);
    expect(b.view()!.game!.you).toBe(1);
    expect(other.view()!.game!.yourTurn).toBe(true);
    expect(mv.view()!.game!.yourTurn).toBe(false);
    expect(mv.view()!.game!.last).toMatchObject({ seat: mv.seat, steps: [{ k: 'place', to: 12 }] });
  });

  it('plays whole games over fake sockets to done, with and without charms, then a rematch with the loser first', () => {
    for (const powers of [false, true]) {
      const { a, b } = started(powers);
      const n = driveFake([a, b]);
      expect(n).toBeGreaterThan(10);
      const g = a.view()!.game!;
      expect(g.phase).toBe('done');
      expect(g.result).not.toBeNull();
      expect(b.view()!.game!.result).toEqual(g.result);
      const loser: Seat = g.result!.winner === 0 ? 1 : 0;
      intent(a, { t: 'again', on: true });
      expect(a.view()!.game!.phase).toBe('done');
      expect(b.view()!.game!.again).toEqual([true, false]);
      intent(b, { t: 'mode', powers: !powers });
      expect(a.view()!.game!.again).toEqual([false, false]);
      intent(a, { t: 'again', on: true });
      intent(b, { t: 'again', on: true });
      const g2 = a.view()!.game!;
      expect(g2.phase).toBe(!powers ? 'pick' : 'setup');
      expect(g2.game).toBe(1);
      expect(g2.first).toBe(loser);
      expect(b.view()!.game!.game).toBe(1);
    }
  });
});

describe('sweeps and limits', () => {
  it('pings every 5 s and terminates a silent socket after 15 s', () => {
    const { rooms, clock } = setup();
    const x = new FakeClient(rooms);
    const y = new FakeClient(rooms);
    clock.t += 5000;
    rooms.tick();
    expect(x.count('ping')).toBe(1);
    clock.t += 4000;
    y.send({ t: 'pong' });
    clock.t += 1500;
    rooms.tick();
    expect(x.count('ping')).toBe(2);
    expect(x.killed).toBe(false);
    clock.t += 5600;
    rooms.tick();
    expect(x.killed).toBe(true);
    expect(y.killed).toBe(false);
    expect(rooms.stats().sockets).toBe(1);
  });

  it('deletes an unstarted room whose host is away for 10 minutes', () => {
    const { rooms, clock } = setup();
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'a', powers: false });
    a.close();
    clock.t += ABANDONED_MS - 1000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(1);
    clock.t += 2000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(0);
  });

  it('keeps a running game for 24 h, then drops it', () => {
    const { rooms, clock, a, b } = started();
    driveFake([a, b], 2);
    a.close();
    b.close();
    clock.t += 3 * 3600 * 1000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(1);
    clock.t += 22 * 3600 * 1000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(0);
  });

  it('tells connected sockets when an idle room is dropped', () => {
    const { rooms, clock, a } = started();
    clock.t += 25 * 3600 * 1000;
    a.send({ t: 'pong' });
    rooms.tick();
    expect(rooms.stats().rooms).toBe(0);
    expect(a.lastRejected()).toBe('no_room');
  });

  it('rate limits: burst 40, 20/s, one warning per second', () => {
    const { rooms, clock } = setup();
    const x = new FakeClient(rooms);
    for (let i = 0; i < 100; i++) x.send({ t: 'pong' });
    expect(x.frames.filter((f) => f.t === 'rejected' && f.error === 'rate_limited').length).toBe(1);
    clock.t += 1100;
    for (let i = 0; i < 100; i++) x.send({ t: 'pong' });
    expect(x.frames.filter((f) => f.t === 'rejected' && f.error === 'rate_limited').length).toBe(2);
    clock.t += 5000;
    x.send({ t: 'create', name: 'ok', powers: false });
    expect(x.last('seated')).toBeDefined();
  });
});

describe('frame validation', () => {
  it('rejects malformed frames with bad_frame', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    const wrap = (i: unknown): string => JSON.stringify({ t: 'intent', intent: i });
    const step = { k: 'move', w: 0, c: 3 };
    const turn = (steps: unknown): string => wrap({ t: 'turn', steps });
    const bad: unknown[] = [
      'not json', '[]', 'null', '7', '{}', '{"t":"nope"}', '{"t":"create"}', '{"t":"create","name":"a"}', '{"t":"create","name":5,"powers":true}',
      '{"t":"create","name":"a","powers":1}', '{"t":"create","name":"a","powers":true,"extra":1}',
      '{"t":"join","code":1,"name":"x"}', '{"t":"rejoin","code":"ABCD"}', '{"t":"intent"}', '{"t":"intent","intent":{"t":"nope"}}',
      '{"t":"intent","intent":{"t":"again"}}', '{"t":"intent","intent":{"t":"again","on":1}}', '{"t":"intent","intent":{"t":"again","on":true,"x":1}}',
      '{"t":"intent","intent":{"t":"resign","x":1}}', '{"t":"intent","extra":1,"intent":{"t":"resign"}}',
      wrap({ t: 'mode' }), wrap({ t: 'mode', powers: 'yes' }),
      wrap({ t: 'pick' }), wrap({ t: 'pick', power: 'nonsense' }), wrap({ t: 'pick', power: 5 }), wrap({ t: 'pick', power: 'mitla', x: 1 }),
      wrap({ t: 'place' }), wrap({ t: 'place', c: 1.5 }), wrap({ t: 'place', c: 25 }), wrap({ t: 'place', c: -1 }), wrap({ t: 'place', c: '1' }), wrap({ t: 'place', c: 1, x: 1 }),
      wrap({ t: 'turn' }), turn([]), turn('x'), turn([step, step, step, step]), turn([{ ...step, c: 2.5 }]), turn([{ ...step, c: 30 }]),
      turn([{ ...step, k: 'fly' }]), turn([{ ...step, w: 2 }]), turn([{ ...step, extra: 1 }]), turn([{ k: 'move', w: 0 }]), turn([null]), turn([7]),
      '{"t":"leave","x":1}', '{"t":"hello"}',
      Buffer.from([1, 2, 3]), new Uint8Array(4), 12, null, { t: 'create', name: 'a', powers: false },
      JSON.stringify({ t: 'create', name: 'x'.repeat(WIRE_LIMITS.frameBytes), powers: false }),
    ];
    for (const f of bad) {
      x.clear();
      x.conn.receive(f);
      expect(x.lastRejected(), String(f)).toBe('bad_frame');
      (rooms as unknown as { socks: Set<{ tokens: number }> }).socks.forEach((s) => (s.tokens = 40));
    }
    expect(rooms.stats().rooms).toBe(0);
  });

  it('closes the socket on a wrong protocol version', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    x.send({ t: 'hello', v: 1 });
    expect(x.killed).toBe(false);
    x.send({ t: 'hello', v: 2 });
    expect(x.lastRejected()).toBe('bad_version');
    expect(x.killed).toBe(true);
    expect(rooms.stats().sockets).toBe(0);
  });

  it('parseFrame / parseIntent accept every well-formed frame and intent, edges included', () => {
    const intents: Intent[] = [
      { t: 'resign' }, { t: 'again', on: true }, { t: 'again', on: false }, { t: 'mode', powers: true }, { t: 'pick', power: 'kocherha' },
      { t: 'place', c: 0 }, { t: 'place', c: 24 },
      { t: 'turn', steps: [{ k: 'move', w: 0, c: 0 }] },
      { t: 'turn', steps: [{ k: 'move', w: 1, c: 24 }, { k: 'build', w: 1, c: 3 }] },
      { t: 'turn', steps: [{ k: 'move', w: 1, c: 24 }, { k: 'butt', w: 1, c: 3 }, { k: 'raze', w: 0, c: 1 }] },
      { t: 'turn', steps: [{ k: 'move', w: 1, c: 24 }, { k: 'web', w: 1, c: 3 }] },
    ];
    for (const i of intents) expect(parseIntent(i)).toEqual(i);
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x', powers: true }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      ...intents.map((i) => ({ t: 'intent', intent: i })), { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
    for (const id of POWER_IDS) expect(parseIntent({ t: 'pick', power: id })).toEqual({ t: 'pick', power: id });
  });
});

describe('plausibleGame', () => {
  const good = (): GameState => {
    const g = newGame(5, { powers: true });
    g.phase = 'play'; g.witches = [[0, 1], [23, 24]]; g.powers = ['mitla', 'kit']; g.charges = [1, 1]; g.offer = [];
    return JSON.parse(JSON.stringify(g)) as GameState;
  };
  it('accepts real games of every phase and refuses damaged ones', () => {
    const g = good();
    expect(plausibleGame(g)).toBe(true);
    expect(plausibleGame(newGame(3, { powers: false }))).toBe(true);
    expect(plausibleGame(newGame(3, { powers: true }))).toBe(true);
    const mut = (f: (x: GameState) => void): GameState => {
      const c = JSON.parse(JSON.stringify(g)) as GameState;
      f(c);
      return c;
    };
    const any = (x: GameState): Record<string, unknown> => x as unknown as Record<string, unknown>;
    const bads: unknown[] = [
      null, 7, [], {}, mut((x) => { any(x).v = 2; }), mut((x) => { any(x).phase = 'nope'; }),
      mut((x) => { x.board[3] = 5; }), mut((x) => { x.board = x.board.slice(1); }), mut((x) => { x.board[0] = 0.5; }),
      mut((x) => { x.witches = [[0, 0], [1, 2]]; }), mut((x) => { x.witches = [[0, 1], [30, 2]]; }), mut((x) => { any(x).witches = [[0, 1]]; }),
      mut((x) => { any(x).powers = ['nonsense', null]; }), mut((x) => { any(x).offer = ['x']; }), mut((x) => { any(x).turn = 2; }),
      mut((x) => { any(x).charges = [1]; }), mut((x) => { any(x).web = [0, 'x']; }), mut((x) => { any(x).log = 'abc'; }), mut((x) => { any(x).opts = {}; }),
    ];
    for (const b of bads) expect(plausibleGame(b), JSON.stringify(b)?.slice(0, 60)).toBe(false);
  });
});

describe('fuzz', () => {
  it('survives 20000 random frames and keeps every saved game valid', () => {
    const rng = lcg(2024);
    const clock = { t: 5_000_000 };
    const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(99) });
    const clients: FakeClient[] = [];
    const codes: string[] = ['AAAA'];
    const tokens: string[] = ['x'];
    const pick = <T,>(xs: T[]): T => xs[Math.floor(rng() * xs.length)];
    const junk = (depth = 0): unknown => {
      const k = Math.floor(rng() * 9);
      if (k === 0) return null;
      if (k === 1) return Math.floor(rng() * 200) - 100;
      if (k === 2) return rng() < 0.5;
      if (k === 3) return 'x'.repeat(Math.floor(rng() * 40));
      if (k === 4) return rng() * 1e12;
      if (k === 5 && depth < 3) return Array.from({ length: Math.floor(rng() * 4) }, () => junk(depth + 1));
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'on', 'power', 'steps', 'c', 'k', 'w', 'name', 'code', 'token', 'intent', 'v', 'powers']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'leave', 'pong', 'hello', 'turn', 'place', 'pick', 'again']);
      return undefined;
    };
    const cell = (): number => Math.floor(rng() * 25);
    const randomStep = (): unknown => ({ k: pick(['move', 'build', 'butt', 'raze', 'web']), w: Math.floor(rng() * 2), c: cell() });
    const randomIntent = (): unknown => {
      const t = pick(['turn', 'turn', 'place', 'place', 'pick', 'resign', 'again', 'mode']);
      switch (t) {
        case 'resign': return { t };
        case 'again': return { t, on: rng() < 0.7 };
        case 'mode': return { t, powers: rng() < 0.5 };
        case 'place': return { t, c: cell() };
        case 'pick': return { t, power: pick([...POWER_IDS]) };
        default: return { t, steps: Array.from({ length: 1 + Math.floor(rng() * 3) }, randomStep) };
      }
    };
    const frameTypes = ['hello', 'create', 'join', 'rejoin', 'intent', 'leave', 'pong'];
    let sawGame = false;
    const checkInvariants = (): void => {
      expect(rooms.stats().rooms).toBeLessThanOrEqual(WIRE_LIMITS.rooms);
      for (const r of rooms.snapshot()) {
        expect(r.code).toMatch(/^[A-Z]{4}$/);
        if (r.game === null) continue;
        const g = r.game as GameState;
        expect(plausibleGame(g)).toBe(true);
        for (const seat of [0, 1] as Seat[]) expect(() => viewFor(g, seat)).not.toThrow();
      }
    };
    for (let i = 0; i < 20000; i++) {
      clock.t += Math.floor(rng() * 120);
      if (clients.length < 3 || (clients.length < 12 && rng() < 0.01)) clients.push(new FakeClient(rooms));
      const c = pick(clients);
      const r = rng();
      if (r < 0.01) {
        c.close();
        clients.splice(clients.indexOf(c), 1);
      } else if (r < 0.03) rooms.tick();
      else if (r < 0.15) c.conn.receive(junk());
      else if (r < 0.2) c.conn.receive(Buffer.from(Array.from({ length: Math.floor(rng() * 30) }, () => Math.floor(rng() * 256))));
      else if (r < 0.23) c.conn.receive(JSON.stringify({ t: pick(frameTypes), name: 'ы'.repeat(Math.floor(rng() * 9000)), code: pick(codes), token: pick(tokens) }));
      else if (r < 0.3) c.conn.receive(JSON.stringify({ t: pick(frameTypes), ...(junk() as object) }));
      else if (r < 0.36) c.send({ t: 'create', name: pick(['a', 'b', 'c d', '']), powers: rng() < 0.5 });
      else if (r < 0.45) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.49) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.51) c.send({ t: 'leave' });
      else c.send({ t: 'intent', intent: randomIntent() });
      for (const cl of clients) {
        if (cl.view()?.game) sawGame = true;
        if (cl.frames.length > 200) cl.frames = cl.frames.slice(-20);
        if (cl.code && !codes.includes(cl.code)) codes.push(cl.code);
        if (cl.token && !tokens.includes(cl.token)) tokens.push(cl.token);
      }
      if (i % 1000 === 999) checkInvariants();
    }
    checkInvariants();
    expect(sawGame).toBe(true);
  });
});
