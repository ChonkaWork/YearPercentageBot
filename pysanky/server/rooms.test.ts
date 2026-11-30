import { describe, expect, it } from 'vitest';
import { CONTENT } from '../src/engine/engine.ts';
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
  a.send({ t: 'create', name: 'Аня' });
  a.view();
  const b = new FakeClient(s.rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return { ...s, a, b };
}

const intent = (c: FakeClient, i: Intent): void => c.send({ t: 'intent', intent: i });
/** The first take of three different colours: always legal at the start. */
const TAKE: Intent = { t: 'take', colors: ['yellow', 'red', 'green'] };
/** The client whose turn it is, and the other one. */
const mover = (a: FakeClient, b: FakeClient): [FakeClient, FakeClient] => (a.view()!.game!.turn === 0 ? [a, b] : [b, a]);

describe('create / join / auto-start', () => {
  it('creates a room with a 4-letter code and a 24-hex token', () => {
    const { a } = started();
    expect(a.code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{4}$`));
    expect(a.token).toMatch(/^[0-9a-f]{24}$/);
    expect(a.seat).toBe(0);
  });

  it('welcomes a new socket and lists open rooms', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'pysanky-hub', v: 1 });
    expect(lobby.last('rooms')?.open).toEqual([]);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.view();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня' }]);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code.toLowerCase(), name: 'Б' });
    expect(lobby.last('rooms')?.open).toEqual([]);
  });

  it('lists every room where a join would succeed, also one whose host is away', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.view();
    a.close();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня' }]);
  });

  it('a lobby room has no game; the game starts once, when the second seat fills, and each seat gets its own `you`', () => {
    const s = setup();
    const a = new FakeClient(s.rooms);
    a.send({ t: 'create', name: 'Аня' });
    expect(a.view()!.game).toBeNull();
    const b = new FakeClient(s.rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    const va = a.view()!;
    const vb = b.view()!;
    expect(b.seat).toBe(1);
    expect(va.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    expect(va.game!.phase).toBe('play');
    expect(va.game!.you).toBe(0);
    expect(vb.game!.you).toBe(1);
    expect(va.game!.yourTurn).toBe(va.game!.turn === 0);
    expect(vb.game!.yourTurn).toBe(vb.game!.turn === 1);
    expect(va.game!.rows).toEqual(vb.game!.rows);
    expect(va.game!.patrons).toEqual(vb.game!.patrons);
    expect(va.game!.game).toBe(0);
    expect(va.game!.rows.map((r) => r.length)).toEqual([CONTENT.rules.rowSize, CONTENT.rules.rowSize, CONTENT.rules.rowSize]);
    expect(va.game!.patrons.length).toBe(CONTENT.rules.patronsOut);
    expect(JSON.stringify(va)).not.toContain('"decks"');
  });

  it('deals a different game to each room (random seed) and the same one for a fixed seed', () => {
    const dealOf = (rooms: Rooms): string => {
      const x = new FakeClient(rooms);
      x.send({ t: 'create', name: 'a' });
      x.view();
      const y = new FakeClient(rooms);
      y.send({ t: 'join', code: x.code, name: 'b' });
      const g = x.view()!.game!;
      return JSON.stringify([g.rows, g.patrons, g.first, g.deckLeft]);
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
      k.send({ t: 'create', name: `p${i}` });
      k.view();
      codes.add(k.code);
    }
    expect(codes.size).toBe(WIRE_LIMITS.rooms);
    const extra = new FakeClient(r2);
    extra.send({ t: 'create', name: 'late' });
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
    a.send({ t: 'create', name: 'a' });
    a.view();
    expect(a.code).toBe('1111');
    const c = new FakeClient(rooms);
    c.send({ t: 'create', name: 'c' });
    c.view();
    expect(c.code).toMatch(/^[A-Z]{4}$/);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: '1111', name: 'b' });
    expect(b.view()!.seats[1]!.name).toBe('b');
    const off = new Rooms({ store: null, random: lcg(5), homeCode: null });
    const d = new FakeClient(off);
    d.send({ t: 'create', name: 'd' });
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
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня' }]);
    lobby.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(lobby.last('seated')).toMatchObject({ seat: 1 });
    const v = lobby.view()!;
    expect(lobby.token).not.toBe(oldToken);
    expect(v.seats[1]).toEqual({ name: 'Нова', connected: true });
    expect(v.game!.phase).toBe('play');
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
    expect(c.view()!.game!.rows).toEqual(before.rows);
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
    expect(x.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня' }]);
    x.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(x.view()!.seats[1]!.name).toBe('Нова');
    expect(x.view()!.game!.phase).toBe('play');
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
      intent(a2, TAKE);
      expect(a2.lastRejected()).toBeUndefined();
      expect(b.view()!.game!.log.at(-1)!.k).toBe('take');
    }
    // the old socket is out of the room
    a.clear();
    a.send({ t: 'intent', intent: TAKE });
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
    intent(x, TAKE);
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a' });
    x.view();
    intent(x, TAKE);
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and changes nothing', () => {
    const { a, b } = started();
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    intent(other, TAKE);
    expect(other.lastRejected()).toBe('not_your_turn');
    intent(mv, { t: 'pass' });
    expect(mv.lastRejected()).toBe('can_move');
    intent(mv, { t: 'again', on: true });
    expect(mv.lastRejected()).toBe('bad_phase');
    intent(mv, { t: 'take', colors: ['yellow', 'yellow', 'yellow'] });
    expect(mv.lastRejected()).toBe('bad_take');
    mv.clear();
    intent(mv, { t: 'take', colors: ['red', 'red'] });
    expect(mv.lastRejected()).toBeUndefined();   // a pair is legal at the start: the bank holds 5
    intent(other, { t: 'take', colors: ['red', 'red'] });
    expect(other.lastRejected()).toBe('pair_low');
    intent(other, { t: 'buy', card: 'z-nope' });
    expect(other.lastRejected()).toBe('no_card');
    intent(other, { t: 'buy', card: other.view()!.game!.rows[0][0]! });
    expect(other.lastRejected()).toBe('cannot_pay');
    intent(other, { t: 'discard', tokens: ['red'] });
    expect(other.lastRejected()).toBe('no_discard');
    expect(a.view()!.rev).toBe(rev + 1);   // only the accepted pair changed anything
    expect(b.view()!.rev).toBe(rev + 1);
  });

  it('applies an accepted intent and sends both seats a state with their own `you`', () => {
    const { a, b } = started();
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    intent(mv, TAKE);
    expect(mv.lastRejected()).toBeUndefined();
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    expect(a.view()!.game!.you).toBe(0);
    expect(b.view()!.game!.you).toBe(1);
    expect(other.view()!.game!.yourTurn).toBe(true);
    expect(mv.view()!.game!.yourTurn).toBe(false);
    expect(mv.view()!.game!.log.at(-1)).toMatchObject({ k: 'take', seat: mv.seat });
    expect(mv.view()!.game!.bank.yellow).toBe(4);
  });

  it('each seat\'s state hides the other seat\'s blind pysanka, and shows its own', () => {
    const { a, b } = started();
    const [mv, other] = mover(a, b);
    intent(mv, { t: 'draw', tier: 2 });
    expect(mv.lastRejected()).toBeUndefined();
    const mine = mv.view()!.game!;
    const theirs = other.view()!.game!;
    const card = mine.players[mv.seat!].reserved[0].card;
    expect(card).not.toBeNull();
    expect(theirs.players[mv.seat!].reserved[0]).toEqual({ card: null, tier: 2, blind: true });
    expect(JSON.stringify(theirs)).not.toContain(`"${card}"`);
    const entry = theirs.log.find((e) => e.k === 'reserve')!;
    expect(entry).toMatchObject({ card: null, from: 'deck' });
    expect(mine.log.find((e) => e.k === 'reserve')).toMatchObject({ card });
    // a face-up reserve is public
    intent(other, { t: 'reserve', card: other.view()!.game!.rows[0][0]! });
    expect(mv.view()!.game!.players[other.seat!].reserved[0].card).not.toBeNull();
  });

  it('plays the whole game over fake sockets to done, with identical outcomes, then a rematch', () => {
    const { clock, a, b } = started();
    const n = driveFake([a, b]);
    clock.t += 100;
    expect(n).toBeGreaterThan(10);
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
    expect(g2.phase).toBe('play');
    expect(g2.game).toBe(1);
    expect(g2.first).toBe(loser);
    expect(g2.turn).toBe(loser);
    expect(g2.rows).not.toEqual(g.rows);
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
    a.send({ t: 'create', name: 'a' });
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
    x.send({ t: 'create', name: 'ok' });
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
      'not json', '[]', 'null', '7', '{}', '{"t":"nope"}', '{"t":"create"}', '{"t":"create","name":5}', '{"t":"create","name":"a","extra":1}',
      '{"t":"join","code":1,"name":"x"}', '{"t":"rejoin","code":"ABCD"}', '{"t":"intent"}', '{"t":"intent","intent":{"t":"nope"}}',
      '{"t":"intent","intent":{"t":"again"}}', '{"t":"intent","intent":{"t":"again","on":1}}', '{"t":"intent","intent":{"t":"again","on":true,"x":1}}',
      '{"t":"intent","intent":{"t":"pass","x":1}}', '{"t":"intent","extra":1,"intent":{"t":"pass"}}',
      wrap({ t: 'take' }), wrap({ t: 'take', colors: [] }), wrap({ t: 'take', colors: 'red' }), wrap({ t: 'take', colors: ['red', 'green', 'blue', 'black'] }),
      wrap({ t: 'take', colors: ['wax'] }), wrap({ t: 'take', colors: ['pink'] }), wrap({ t: 'take', colors: [1] }), wrap({ t: 'take', colors: ['red'], x: 1 }),
      wrap({ t: 'reserve' }), wrap({ t: 'reserve', card: 5 }), wrap({ t: 'reserve', card: 'K-red' }), wrap({ t: 'reserve', card: 'k_red' }), wrap({ t: 'reserve', card: 'k-red-x1234567' }),
      wrap({ t: 'buy', card: '' }), wrap({ t: 'buy', card: 'k-red', x: 1 }), wrap({ t: 'buy', card: 'k-red', rot: 0 }), wrap({ t: 'buy' }),
      wrap({ t: 'draw' }), wrap({ t: 'draw', tier: 0 }), wrap({ t: 'draw', tier: 4 }), wrap({ t: 'draw', tier: '1' }), wrap({ t: 'draw', tier: 1.5 }), wrap({ t: 'draw', tier: 1, x: 1 }),
      wrap({ t: 'discard' }), wrap({ t: 'discard', tokens: [] }), wrap({ t: 'discard', tokens: ['red', 'red', 'red', 'red'] }), wrap({ t: 'discard', tokens: ['gold'] }), wrap({ t: 'discard', tokens: 'red' }),
      wrap({ t: 'patch', x: 1, y: 2 }),
      '{"t":"leave","x":1}', '{"t":"hello"}',
      Buffer.from([1, 2, 3]), new Uint8Array(4), 12, null, { t: 'create', name: 'a' },
      JSON.stringify({ t: 'create', name: 'x'.repeat(WIRE_LIMITS.frameBytes) }),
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
      { t: 'pass' }, { t: 'again', on: true }, { t: 'again', on: false },
      { t: 'take', colors: ['red'] }, { t: 'take', colors: ['red', 'red'] }, { t: 'take', colors: ['yellow', 'green', 'black'] },
      { t: 'reserve', card: 'k-red' }, { t: 'buy', card: 'g-black' }, { t: 'buy', card: 'k-abcdefghij' },
      { t: 'draw', tier: 1 }, { t: 'draw', tier: 2 }, { t: 'draw', tier: 3 },
      { t: 'discard', tokens: ['wax'] }, { t: 'discard', tokens: ['red', 'wax', 'black'] },
    ];
    for (const i of intents) expect(parseIntent(i)).toEqual(i);
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x' }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      ...intents.map((intent) => ({ t: 'intent', intent })), { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
  });
});

describe('plausibleGame', () => {
  const good = (): GameState => JSON.parse(JSON.stringify(started().rooms.snapshot()[0].game)) as GameState;
  it('accepts a real game and refuses damaged ones', () => {
    const g = good();
    expect(plausibleGame(CONTENT, g)).toBe(true);
    const mut = (f: (x: GameState) => void): GameState => {
      const c = JSON.parse(JSON.stringify(g)) as GameState;
      f(c);
      return c;
    };
    const bads: unknown[] = [
      null, 7, [], {}, mut((x) => { (x as unknown as { v: number }).v = 2; }), mut((x) => { (x as unknown as { phase: string }).phase = 'setup'; }),
      mut((x) => { x.rows[0][0] = 'nonsense'; }),                          // an unknown card
      mut((x) => { x.rows[0][0] = x.rows[0][1]; }),                        // a duplicated card id
      mut((x) => { x.decks[1].pop(); }),                                   // a missing card
      mut((x) => { x.rows[2].pop(); }),                                    // a short row
      mut((x) => { x.bank.red = 6; }),                                     // 6 jars of a colour
      mut((x) => { x.bank.wax = 3; }),                                     // a lost wax
      mut((x) => { x.players[0].tokens.red = -1; x.bank.red += 1; }),
      mut((x) => { x.players[1].tokens.blue = 0.5; }),
      mut((x) => { x.patrons.push(x.patrons[0]); }),                       // a patron twice
      mut((x) => { x.patrons[0] = 'nobody'; }),
      mut((x) => { x.pending = 4; }), mut((x) => { x.pending = -1; }),
      mut((x) => { (x as unknown as { players: unknown }).players = [x.players[0]]; }), mut((x) => { (x as unknown as { turn: number }).turn = 2; }),
      mut((x) => { (x as unknown as { first: number }).first = 3; }),
      mut((x) => { (x as unknown as { decks: unknown }).decks = 'abc'; }),
      mut((x) => { x.players[0].reserved.push({ card: x.decks[0].shift()!, blind: 'yes' as unknown as boolean }); }),
    ];
    for (const b of bads) expect(plausibleGame(CONTENT, b)).toBe(false);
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
    const cards = CONTENT.cards.map((p) => p.id);
    const junk = (depth = 0): unknown => {
      const k = Math.floor(rng() * 9);
      if (k === 0) return null;
      if (k === 1) return Math.floor(rng() * 200) - 100;
      if (k === 2) return rng() < 0.5;
      if (k === 3) return 'x'.repeat(Math.floor(rng() * 40));
      if (k === 4) return rng() * 1e12;
      if (k === 5 && depth < 3) return Array.from({ length: Math.floor(rng() * 4) }, () => junk(depth + 1));
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'on', 'card', 'tier', 'colors', 'tokens', 'name', 'code', 'token', 'intent', 'v']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'leave', 'pong', 'hello', 'buy', 'pass', 'take', 'draw', 'again']);
      return undefined;
    };
    const COLS = ['yellow', 'red', 'green', 'blue', 'black'] as const;
    const TOKS = [...COLS, 'wax'] as const;
    const randomIntent = (): unknown => {
      const t = pick(['take', 'take', 'take', 'buy', 'reserve', 'draw', 'discard', 'discard', 'pass', 'again']);
      const on = rng() < 0.7;
      switch (t) {
        case 'pass': return { t };
        case 'again': return { t, on };
        case 'draw': return { t, tier: 1 + Math.floor(rng() * 3) };
        case 'reserve': case 'buy': return { t, card: pick(cards) };
        case 'discard': return { t, tokens: Array.from({ length: 1 + Math.floor(rng() * 3) }, () => pick([...TOKS])) };
        default: {
          const n = 1 + Math.floor(rng() * 3);
          const first = pick([...COLS]);
          return { t, colors: rng() < 0.2 ? [first, first] : Array.from({ length: n }, () => pick([...COLS])) };
        }
      }
    };
    const frameTypes = ['hello', 'create', 'join', 'rejoin', 'intent', 'leave', 'pong'];
    let sawPlay = false;
    const checkInvariants = (): void => {
      expect(rooms.stats().rooms).toBeLessThanOrEqual(WIRE_LIMITS.rooms);
      for (const r of rooms.snapshot()) {
        expect(r.code).toMatch(/^[A-Z]{4}$/);
        if (r.game === null) continue;
        const g = r.game as GameState;
        expect(plausibleGame(CONTENT, g)).toBe(true);
        for (const seat of [0, 1] as Seat[]) expect(() => viewFor(CONTENT, g, seat)).not.toThrow();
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
      else if (r < 0.36) c.send({ t: 'create', name: pick(['a', 'b', 'c d', '']) });
      else if (r < 0.45) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.49) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.51) c.send({ t: 'leave' });
      else c.send({ t: 'intent', intent: randomIntent() });
      for (const cl of clients) {
        if (cl.view()?.game?.phase === 'play') sawPlay = true;
        if (cl.frames.length > 200) cl.frames = cl.frames.slice(-20);
        if (cl.code && !codes.includes(cl.code)) codes.push(cl.code);
        if (cl.token && !tokens.includes(cl.token)) tokens.push(cl.token);
      }
      if (i % 1000 === 999) checkInvariants();
    }
    checkInvariants();
    expect(sawPlay).toBe(true);
  });
});
