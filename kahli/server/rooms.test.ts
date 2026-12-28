import { describe, expect, it } from 'vitest';
import { RULES } from '../src/content/rules.ts';
import { legalIntents } from '../src/engine/engine.ts';
import { viewFor } from '../src/engine/view.ts';
import type { GameState, Intent, Seat } from '../src/shared/types.ts';
import { plausibleGame } from '../src/engine/plausible.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import { ABANDONED_MS, cleanName, parseFrame, parseIntent, Rooms } from './rooms.ts';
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
function started(homeCode: string | null = null) {
  const s = setup(homeCode);
  const a = new FakeClient(s.rooms);
  a.send({ t: 'create', name: 'Аня', free: false });
  a.view();
  const b = new FakeClient(s.rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return { ...s, a, b };
}

const intent = (c: FakeClient, i: Intent): void => c.send({ t: 'intent', intent: i });
/** A pick that is legal for the client right now (its first legal intent). */
const legalOf = (c: FakeClient): Intent => legalIntents(RULES, c.view()!.game!, c.view()!.game!.you)[0];
/** A pick of the first tray's first kind straight to the shards: legal at any time on any turn. */
const floorPick = (c: FakeClient): Intent => ({ t: 'pick', from: 0, color: c.view()!.game!.trays[0][0], to: 'floor' });
/** The client whose turn it is, and the other one. */
const mover = (a: FakeClient, b: FakeClient): [FakeClient, FakeClient] => (a.view()!.game!.turn === 0 ? [a, b] : [b, a]);

describe('create / join / auto-start', () => {
  it('creates a room with a 4-letter code and a 24-hex token', () => {
    const { a } = started();
    expect(a.code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{4}$`));
    expect(a.token).toMatch(/^[0-9a-f]{24}$/);
    expect(a.seat).toBe(0);
  });

  it('a room with somebody in it stands before a room whose people have all gone, and the order follows the connections', () => {
    const { rooms } = setup();
    const old = new FakeClient(rooms);
    old.send({ t: 'create', name: 'Учора', free: false });
    old.view();
    old.close();
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', free: false });
    a.view();
    const lobby = new FakeClient(rooms);
    const seen = (): unknown => lobby.last('rooms')?.open.map((r) => [r.name, r.live]);
    expect(seen()).toEqual([['Аня', true], ['Учора', false]]);
    a.close();
    expect(seen()).toEqual([['Учора', false], ['Аня', false]]);
  });

  it('welcomes a new socket and lists open rooms', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'kahli-hub', v: 1 });
    expect(lobby.last('rooms')?.open).toEqual([]);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', free: false });
    a.view();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', free: false, live: true }]);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code.toLowerCase(), name: 'Б' });
    expect(lobby.last('rooms')?.open).toEqual([]);
  });

  it('lists every room where a join would succeed, also one whose host is away', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', free: false });
    a.view();
    a.close();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', free: false, live: false }]);
  });

  it('a lobby room has no game; the game starts once, when the second seat fills, and each seat gets its own `you`', () => {
    const s = setup();
    const a = new FakeClient(s.rooms);
    a.send({ t: 'create', name: 'Аня', free: false });
    expect(a.view()!.game).toBeNull();
    const b = new FakeClient(s.rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    const va = a.view()!;
    const vb = b.view()!;
    expect(b.seat).toBe(1);
    expect(va.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    expect(va.game!.phase).toBe('draft');
    expect(va.game!.you).toBe(0);
    expect(vb.game!.you).toBe(1);
    expect(va.game!.yourTurn).toBe(va.game!.turn === 0);
    expect(vb.game!.yourTurn).toBe(vb.game!.turn === 1);
    expect(va.game!.trays).toEqual(vb.game!.trays);
    expect(va.game!.free).toBe(false);
    expect(va.game!.game).toBe(0);
    expect(va.game!.trays.map((t) => t.length)).toEqual([4, 4, 4, 4, 4]);
    expect(va.game!.bagLeft).toBe(80);
    const text = JSON.stringify(va);
    expect(text).not.toContain('"seed"');
    expect(text).not.toContain('"rs"');
    expect(Array.isArray(va.game!.bag)).toBe(false);
  });

  it('the free flag of `create` travels to the room list, the room view and the game', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', free: true });
    expect(a.view()!.free).toBe(true);
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', free: true, live: true }]);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code, name: 'Б' });
    expect(b.view()!.free).toBe(true);
    expect(a.view()!.game!.free).toBe(true);
    expect(b.view()!.game!.free).toBe(true);
    expect(rooms.snapshot()[0].free).toBe(true);
  });

  it('deals a different game to each room (random seed) and the same one for a fixed seed', () => {
    const dealOf = (rooms: Rooms): string => {
      const x = new FakeClient(rooms);
      x.send({ t: 'create', name: 'a', free: false });
      x.view();
      const y = new FakeClient(rooms);
      y.send({ t: 'join', code: x.code, name: 'b' });
      const g = x.view()!.game!;
      return JSON.stringify([g.trays, g.first]);
    };
    const r1 = new Rooms({ store: null });
    const r2 = new Rooms({ store: null });
    expect(dealOf(r1)).not.toBe(dealOf(r2));
    const f1 = new Rooms({ store: null, seed: 42 });
    const f2 = new Rooms({ store: null, seed: 42 });
    expect(dealOf(f1)).toBe(dealOf(f2));
  });

  it('answers no_room, room_full and limit_reached', () => {
    const { rooms, a } = started();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: 'ZZZZ', name: 'x' });
    expect(c.lastRejected()).toBe('no_room');
    c.send({ t: 'join', code: a.code, name: 'x' });
    expect(c.lastRejected()).toBe('room_full');
    const { rooms: r2 } = setup(null, 3);
    const codes = new Set<string>();
    for (let i = 0; i < WIRE_LIMITS.rooms; i++) {
      const k = new FakeClient(r2);
      k.send({ t: 'create', name: `p${i}`, free: false });
      k.view();
      codes.add(k.code);
    }
    expect(codes.size).toBe(WIRE_LIMITS.rooms);
    const extra = new FakeClient(r2);
    extra.send({ t: 'create', name: 'late', free: false });
    expect(extra.lastRejected()).toBe('limit_reached');
    expect(r2.stats().rooms).toBe(WIRE_LIMITS.rooms);
  });

  it('cleans names', () => {
    expect(cleanName('  Аня\u0000\u0007\n ')).toBe('Аня');
    expect(cleanName('')).toBe('Гість');
    expect(cleanName('\u0001\u0002 ')).toBe('Гість');
    expect(cleanName('0123456789abcdefXYZ')).toBe('0123456789abcdef');
    expect(Array.from(cleanName('ї'.repeat(40))).length).toBe(16);
  });

  it('gives the home code 1111 to the first room, random codes to later ones, and --code off disables it', () => {
    const rooms = new Rooms({ store: null, random: lcg(5), homeCode: '1111' });
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'a', free: false });
    a.view();
    expect(a.code).toBe('1111');
    const c = new FakeClient(rooms);
    c.send({ t: 'create', name: 'c', free: false });
    c.view();
    expect(c.code).toMatch(/^[A-Z]{4}$/);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: '1111', name: 'b' });
    expect(b.view()!.seats[1]!.name).toBe('b');
    const off = new Rooms({ store: null, random: lcg(5), homeCode: null });
    const d = new FakeClient(off);
    d.send({ t: 'create', name: 'd', free: false });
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
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', free: false, live: true }]);
    lobby.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(lobby.last('seated')).toMatchObject({ seat: 1 });
    const v = lobby.view()!;
    expect(lobby.token).not.toBe(oldToken);
    expect(v.seats[1]).toEqual({ name: 'Нова', connected: true });
    expect(v.game!.phase).toBe('draft');
    expect(v.game!.you).toBe(1);
    expect(a.view()!.seats[1]).toEqual({ name: 'Нова', connected: true });
    // the old token is dead, the room is full again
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
    expect(before.seq).toBeGreaterThan(0);
    b.close();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: a.code, name: 'c' });
    expect(c.view()!.game!.seq).toBe(before.seq);
    expect(c.view()!.game!.trays).toEqual(before.trays);
    expect(c.view()!.game!.players[0]).toEqual(before.players[0]);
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
    expect(x.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', free: false, live: true }]);
    x.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(x.view()!.seats[1]!.name).toBe('Нова');
    expect(x.view()!.game!.phase).toBe('draft');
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
    const [mv] = mover(a2, b);
    if (mv === a2) {
      intent(a2, legalOf(a2));
      expect(a2.lastRejected()).toBeUndefined();
      expect(b.view()!.game!.log.at(-1)!.k).toBe('pick');
    }
    // the old socket is out of the room
    a.clear();
    a.send({ t: 'intent', intent: floorPick(a2) });
    expect(a.frames).toEqual([]);   // killed: it hears nothing more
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
    intent(x, { t: 'pick', from: 0, color: 'green', to: 'floor' });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a', free: false });
    x.view();
    intent(x, { t: 'pick', from: 0, color: 'green', to: 'floor' });
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and changes nothing', () => {
    const { a, b } = started();
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    const g = mv.view()!.game!;
    const absent = (['green', 'ochre', 'terra', 'cobalt', 'cream'] as const).find((k) => !g.trays[0].includes(k));
    intent(other, floorPick(other));
    expect(other.lastRejected()).toBe('not_your_turn');
    intent(mv, { t: 'again', on: true });
    expect(mv.lastRejected()).toBe('bad_phase');
    intent(mv, { t: 'place', row: 0, col: 0 });
    expect(mv.lastRejected()).toBe('bad_phase');
    if (absent) {
      intent(mv, { t: 'pick', from: 0, color: absent, to: 'floor' });
      expect(mv.lastRejected()).toBe('no_tiles');
    }
    expect(a.view()!.rev).toBe(rev);
    expect(b.view()!.rev).toBe(rev);
    intent(mv, floorPick(mv));
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
  });

  it('applies an accepted intent and sends both seats a state with their own `you`', () => {
    const { a, b } = started();
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    intent(mv, legalOf(mv));
    expect(mv.lastRejected()).toBeUndefined();
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    expect(a.view()!.game!.you).toBe(0);
    expect(b.view()!.game!.you).toBe(1);
    expect(other.view()!.game!.yourTurn).toBe(true);
    expect(mv.view()!.game!.yourTurn).toBe(false);
    expect(mv.view()!.game!.log.at(-1)).toMatchObject({ k: 'pick', seat: mv.seat });
    expect(a.view()!.game!.players).toEqual(b.view()!.game!.players);
  });

  it('both seats get the same picture apart from `you` and `yourTurn`, and never the order of the bag', () => {
    const { a, b } = started();
    driveFake([a, b], 6);
    const strip = (g: object): object => ({ ...g, you: 0, yourTurn: false });
    expect(strip(a.view()!.game!)).toEqual(strip(b.view()!.game!));
    for (const c of [a, b]) {
      const text = JSON.stringify(c.view());
      expect(text).not.toContain('"seed"');
      expect(text).not.toContain('"rs"');
      expect(Array.isArray(c.view()!.game!.bag)).toBe(false);
    }
  });

  it('plays the whole game over fake sockets to done, with identical outcomes, then a rematch', () => {
    const { clock, a, b } = started();
    const n = driveFake([a, b]);
    clock.t += 100;
    expect(n).toBeGreaterThan(20);
    const g = a.view()!.game!;
    expect(g.phase).toBe('done');
    expect(g.result).not.toBeNull();
    expect(b.view()!.game!.result).toEqual(g.result);
    const loser: Seat = g.result!.winner === 0 ? 1 : 0;
    intent(a, { t: 'again', on: true });
    expect(a.view()!.game!.phase).toBe('done');
    expect(b.view()!.game!.again).toEqual([true, false]);
    intent(b, { t: 'again', on: true });
    const g2 = a.view()!.game!;
    expect(g2.phase).toBe('draft');
    expect(g2.game).toBe(1);
    expect(g2.first).toBe(loser);
    expect(g2.turn).toBe(loser);
    expect(g2.trays).not.toEqual(g.trays);
    expect(g2.free).toBe(g.free);
    expect(b.view()!.game!.game).toBe(1);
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
    a.send({ t: 'create', name: 'a', free: false });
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
    x.send({ t: 'create', name: 'ok', free: false });
    expect(x.last('seated')).toBeDefined();
    const y = new FakeClient(rooms);
    for (let i = 0; i < 200; i++) {
      clock.t += 50;
      y.send({ t: 'pong' });
    }
    expect(y.lastRejected()).toBeUndefined();
  });
});

describe('frame validation', () => {
  it('rejects malformed frames with bad_frame', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    const wrap = (intent: unknown): string => JSON.stringify({ t: 'intent', intent });
    const bad: unknown[] = [
      'not json', '[]', 'null', '7', '{}', '{"t":"nope"}', '{"t":"create"}', '{"t":"create","name":5,"free":false}', '{"t":"create","name":"a","free":false,"extra":1}',
      '{"t":"join","code":1,"name":"x"}', '{"t":"rejoin","code":"ABCD"}', '{"t":"intent"}', '{"t":"intent","intent":{"t":"nope"}}',
      '{"t":"intent","intent":{"t":"again"}}', '{"t":"intent","intent":{"t":"again","on":1}}', '{"t":"intent","intent":{"t":"again","on":true,"x":1}}',
      '{"t":"intent","extra":1,"intent":{"t":"again","on":true}}',
      '{"t":"create","name":"a"}', '{"t":"create","name":"a","free":"yes"}', '{"t":"create","name":"a","free":false,"x":1}',
      wrap({ t: 'pick' }), wrap({ t: 'pick', from: 5, color: 'green', to: 0 }), wrap({ t: 'pick', from: -1, color: 'green', to: 0 }), wrap({ t: 'pick', from: 0, color: 'green', to: 5 }),
      wrap({ t: 'pick', from: 'middle', color: 'green', to: 0 }), wrap({ t: 'pick', from: 0, color: 'blue', to: 0 }), wrap({ t: 'pick', from: 0, color: 'green', to: 'shards' }),
      wrap({ t: 'pick', from: 1.5, color: 'green', to: 0 }), wrap({ t: 'pick', from: 0, color: 'green' }), wrap({ t: 'pick', from: 0, color: 'green', to: 0, x: 1 }),
      wrap({ t: 'pick', from: '0', color: 'green', to: 0 }), wrap({ t: 'pick', from: 0, color: 1, to: 0 }),
      wrap({ t: 'place' }), wrap({ t: 'place', row: 5, col: 0 }), wrap({ t: 'place', row: 0, col: -1 }), wrap({ t: 'place', row: 0, col: '1' }), wrap({ t: 'place', row: 0, col: 1, x: 1 }),
      wrap({ t: 'take', colors: ['green'] }), wrap({ t: 'pass' }),
      '{"t":"leave","x":1}', '{"t":"hello"}',
      Buffer.from([1, 2, 3]), new Uint8Array(4), 12, null, { t: 'create', name: 'a', free: false },  // an object, not a string
      JSON.stringify({ t: 'create', name: 'x'.repeat(WIRE_LIMITS.frameBytes), free: false }),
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
      { t: 'again', on: true }, { t: 'again', on: false },
      { t: 'pick', from: 'center', color: 'green', to: 'floor' }, { t: 'pick', from: 0, color: 'ochre', to: 0 }, { t: 'pick', from: 4, color: 'cream', to: 4 },
      { t: 'pick', from: 2, color: 'terra', to: 'floor' }, { t: 'pick', from: 'center', color: 'cobalt', to: 3 },
      { t: 'place', row: 0, col: 0 }, { t: 'place', row: 4, col: 4 },
    ];
    for (const i of intents) expect(parseIntent(i)).toEqual(i);
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x', free: false }, { t: 'create', name: 'x', free: true }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      ...intents.map((intent) => ({ t: 'intent', intent })), { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
  });
});

describe('plausibleGame', () => {
  const good = (): GameState => JSON.parse(JSON.stringify(started().rooms.snapshot()[0].game)) as GameState;
  it('accepts a real game and refuses damaged ones', () => {
    const g = good();
    expect(plausibleGame(RULES, g)).toBe(true);
    const mut = (f: (x: GameState) => void): GameState => {
      const c = JSON.parse(JSON.stringify(g)) as GameState;
      f(c);
      return c;
    };
    const bads: unknown[] = [
      null, 7, [], {}, mut((x) => { (x as unknown as { v: number }).v = 2; }), mut((x) => { (x as unknown as { phase: string }).phase = 'setup'; }),
      mut((x) => { x.bag.pop(); }),                                         // a lost tile
      mut((x) => { x.bag.push('green'); }),                                 // a tile too many
      mut((x) => { x.trays.pop(); }),                                       // a missing tray
      mut((x) => { x.players[0].score = -1; }),
      mut((x) => { (x as unknown as { players: unknown }).players = [x.players[0]]; }), mut((x) => { (x as unknown as { turn: number }).turn = 2; }),
      mut((x) => { (x as unknown as { first: number }).first = 3; }),
      mut((x) => { (x as unknown as { bag: unknown }).bag = 'abc'; }),
    ];
    for (const b of bads) expect(plausibleGame(RULES, b)).toBe(false);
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
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'on', 'from', 'color', 'to', 'row', 'col', 'free', 'name', 'code', 'token', 'intent', 'v']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'leave', 'pong', 'hello', 'pick', 'place', 'again']);
      return undefined;
    };
    const COLS = ['green', 'ochre', 'terra', 'cobalt', 'cream'] as const;
    const randomIntent = (): unknown => {
      const t = pick(['pick', 'pick', 'pick', 'pick', 'place', 'again']);
      if (t === 'again') return { t, on: rng() < 0.7 };
      if (t === 'place') return { t, row: Math.floor(rng() * 5), col: Math.floor(rng() * 5) };
      return { t, from: rng() < 0.2 ? 'center' : Math.floor(rng() * 5), color: pick([...COLS]), to: rng() < 0.2 ? 'floor' : Math.floor(rng() * 5) };
    };
    const frameTypes = ['hello', 'create', 'join', 'rejoin', 'intent', 'leave', 'pong'];
    let sawDraft = false;
    const checkInvariants = (): void => {
      expect(rooms.stats().rooms).toBeLessThanOrEqual(WIRE_LIMITS.rooms);
      for (const r of rooms.snapshot()) {
        expect(r.code).toMatch(/^[A-Z0-9]{4}$/);
        if (r.game === null) continue;
        const g = r.game as GameState;
        expect(plausibleGame(RULES, g)).toBe(true);
        for (const seat of [0, 1] as Seat[]) expect(() => viewFor(RULES, g, seat)).not.toThrow();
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
      else if (r < 0.36) c.send({ t: 'create', name: pick(['a', 'b', 'c d', '']), free: rng() < 0.5 });
      else if (r < 0.45) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.49) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.51) c.send({ t: 'leave' });
      else c.send({ t: 'intent', intent: randomIntent() });
      for (const cl of clients) {
        if (cl.view()?.game?.phase === 'draft') sawDraft = true;
        if (cl.frames.length > 200) cl.frames = cl.frames.slice(-20);
        if (cl.code && !codes.includes(cl.code)) codes.push(cl.code);
        if (cl.token && !tokens.includes(cl.token)) tokens.push(cl.token);
      }
      if (i % 1000 === 999) checkInvariants();
    }
    checkInvariants();
    expect(sawDraft).toBe(true);
  });
});
