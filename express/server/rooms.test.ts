import { describe, expect, it } from 'vitest';
import { decodeGame, encodeGame, legalWillowCells } from '../src/engine/index.ts';
import { MAP_PAIRS, pairForGame } from '../src/content/maps.ts';
import { GRID } from '../src/shared/constants.ts';
import { NIGHT_RULES_REV } from '../src/shared/constants2.ts';
import { LEGACY_7X7_GAME } from '../src/engine/legacy7.fixture.ts';
import { mulberry32 } from '../src/shared/rng.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import type { GameState, Intent, Seat } from '../src/shared/types.ts';
import { cleanName, parseFrame, Rooms, ABANDONED_MS } from './rooms.ts';
import { FakeClient, nextIntent, TEST_PAIRS } from './testkit.ts';
import type { RoomStore } from './store.ts';

let lastClock = { t: 0 };
function setup(seedOrRandom: number | (() => number) = 7) {
  const clock = { t: 1_000_000 };
  lastClock = clock;
  const random = typeof seedOrRandom === 'number' ? mulberry32(seedOrRandom) : seedOrRandom;
  const rooms = new Rooms({ store: null, now: () => clock.t, random, pairs: TEST_PAIRS });
  return { rooms, clock };
}

/** A started room with two clients. */
function started(seed = 7) {
  const s = setup(seed);
  const a = new FakeClient(s.rooms);
  a.send({ t: 'create', name: 'Аня' });
  a.view();
  const b = new FakeClient(s.rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return { ...s, a, b };
}

/** Drives both clients (each from its own redacted view) until the game is over. */
function playToEnd(a: FakeClient, b: FakeClient, rng: () => number): void {
  for (let guard = 0; guard < 4000; guard++) {
    lastClock.t += 100;   // a game of 8 rounds is more frames than the rate limiter's burst, so time passes (10 frames per second per seat)
    if (a.view()?.game?.phase === 'over' && b.view()?.game?.phase === 'over') return;
    let moved = false;
    for (const c of [a, b]) {
      const v = c.view();
      if (!v?.game) continue;
      const intent = nextIntent(v.game, c.seat as Seat, rng);
      if (intent) {
        c.send({ t: 'intent', intent });
        moved = true;
      }
    }
    if (!moved) throw new Error('stuck');
  }
  throw new Error('game did not finish');
}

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
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'chuh-hub', v: 1 });
    expect(lobby.last('rooms')?.open).toEqual([]);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.view();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', mapMode: 'same' }]);
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code.toLowerCase(), name: 'Б' });
    expect(lobby.last('rooms')?.open).toEqual([]);
  });

  it('does not list a room whose host is away', () => {
    const { rooms } = setup();
    const lobby = new FakeClient(rooms);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.close();
    expect(lobby.last('rooms')?.open).toEqual([]);
  });

  it('starts the game when the second seat fills', () => {
    const { a, b } = started();
    expect(a.count('state')).toBe(2);
    const va = a.view()!;
    const vb = b.view()!;
    expect(b.seat).toBe(1);
    expect(va.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    expect(va.game).not.toBeNull();
    expect(va.game!.maps[0].id).toBe('sa');
    expect(vb.game).toEqual(va.game);
    expect(va.gamesPlayed).toBe(0);
    expect(va.rematch).toEqual([false, false]);
  });

  it('answers no_room, room_full and limit_reached', () => {
    const { rooms, a } = started();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: 'ZZZZ', name: 'x' });
    expect(c.lastRejected()).toBe('no_room');
    c.send({ t: 'join', code: a.code, name: 'x' });
    expect(c.lastRejected()).toBe('room_full');
    const { rooms: r2 } = setup(3);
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
    expect(cleanName('')).toBe('Машиніст');
    expect(cleanName('\u0001\u0002 ')).toBe('Машиніст');
    expect(cleanName('0123456789abcdefXYZ')).toBe('0123456789abcdef');
    expect(Array.from(cleanName('ї'.repeat(40))).length).toBe(16);
  });

  it('gives the home code to a new room whenever it is free', () => {
    const rooms = new Rooms({ store: null, random: mulberry32(5), homeCode: '1111' });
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
  });

  it('picks pairs exactly like pairForGame', () => {
    const rooms = new Rooms({ store: null, random: mulberry32(5) });
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'a' });
    a.view();
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code, name: 'b' });
    const g = b.view()!.game!;
    const want = pairForGame(g.seed, 0);
    expect(g.pairId).toBe(want.pair.id);
    expect(MAP_PAIRS.length).toBeGreaterThan(0);
  });
});

describe('intents', () => {
  it('rejects intents outside a room and before the game starts', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    x.send({ t: 'intent', intent: { t: 'done' } });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'rematch' });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a' });
    x.send({ t: 'intent', intent: { t: 'done' } });
    expect(x.lastRejected()).toBe('wrong_phase');
  });

  it('rejects wrong-phase and illegal intents and changes nothing', () => {
    const { rooms, a, b } = started();
    const before = JSON.stringify(rooms.snapshot());
    const rev = a.view()!.rev;
    const g = a.view()!.game!;
    const wrong: Intent = g.phase === 'willow' ? { t: 'done' } : { t: 'willow', cell: 3 };
    a.send({ t: 'intent', intent: wrong });
    expect(a.lastRejected()).toBe('wrong_phase');
    b.send({ t: 'intent', intent: { t: 'undo' } });
    expect(['wrong_phase', 'nothing_to_undo']).toContain(b.lastRejected());
    a.send({ t: 'intent', intent: { t: 'act', action: { t: 'piece', die: 0, kind: 'straight', cell: 24, rot: 0 } } });
    expect(a.view()!.rev).toBe(rev);
    expect(JSON.stringify(rooms.snapshot())).toBe(before);
  });

  it('keeps seats apart: a seat can only act for itself', () => {
    const { a, b } = started();
    // find a seed-independent check: seat 0 piece placement lands only on board 0
    for (let i = 0; i < 20 && a.view()!.game!.phase === 'willow'; i++) {
      for (const c of [a, b]) {
        const intent = nextIntent(c.view()!.game!, c.seat as Seat, () => 0.5);
        if (intent) c.send({ t: 'intent', intent });
      }
    }
    const g0 = a.view()!.game!;
    expect(g0.phase).toBe('place');
    const intent = nextIntent(g0, 0, () => 0)!;
    a.send({ t: 'intent', intent });
    const g1 = b.view()!.game!;
    expect(g1.players[0].board.pieces.length + g1.players[0].board.floo.length).toBeGreaterThan(0);
    expect(g1.players[1].board.pieces.length).toBe(0);
    expect(g1.players[0].pending.length).toBe(1);
    expect(g1.players[1].pending.length).toBe(0);
  });

  it('hides the other seat\'s willow pick', () => {
    let found = false;
    for (let seed = 1; seed < 200 && !found; seed++) {
      const { a, b } = started(seed);
      const g = a.view()!.game!;
      if (g.phase !== 'willow') continue;
      found = true;
      const cells = legalWillowCells(g, 1);
      a.send({ t: 'intent', intent: { t: 'willow', cell: cells[0] } });
      expect(a.view()!.game!.players[0].willowPick).toBe(cells[0]);
      expect(b.view()!.game!.players[0].willowPick).toBe(-1);
      const cellsB = legalWillowCells(g, 0);
      b.send({ t: 'intent', intent: { t: 'willow', cell: cellsB[0] } });
      expect(a.view()!.game!.phase).toBe('place');
      expect(a.view()!.game!.players[1].board.willows).toContain(cells[0]);
      expect(b.view()!.game!.players[0].board.willows).toContain(cellsB[0]);
    }
    expect(found).toBe(true);
  });

  it('plays a full game with two bot clients to identical final states', () => {
    for (const seed of [1, 2, 3]) {
      const { rooms, a, b } = started(seed);
      playToEnd(a, b, mulberry32(seed * 31));
      const ga = a.view()!.game as GameState;
      const gb = b.view()!.game as GameState;
      expect(ga.phase).toBe('over');
      expect(gb).toEqual(ga);
      expect(ga.final).not.toBeNull();
      expect(a.view()!.rev).toBe(b.view()!.rev);
      const saved = rooms.snapshot()[0];
      expect(decodeGame(saved.game!)).toEqual(ga);
    }
  });
});

describe('rematch', () => {
  it('needs both flags; the default same-map room then plays the pair\'s other map on both seats', () => {
    const { a, b } = started(4);
    a.send({ t: 'rematch' });
    expect(a.lastRejected()).toBe('wrong_phase');
    playToEnd(a, b, mulberry32(4));
    const first = a.view()!.game!;
    const mapOfSeat0 = first.maps[0].id;
    a.send({ t: 'rematch' });
    expect(a.view()!.rematch).toEqual([true, false]);
    expect(b.view()!.rematch).toEqual([true, false]);
    expect(b.view()!.game!.phase).toBe('over');
    b.send({ t: 'rematch' });
    const v = a.view()!;
    expect(v.gamesPlayed).toBe(1);
    expect(v.rematch).toEqual([false, false]);
    expect(v.game!.phase === 'willow' || v.game!.phase === 'place').toBe(true);
    expect(v.game!.round).toBe(1);
    expect(v.game!.pairId).toBe(first.pairId);
    expect(first.maps[0].id).toBe(first.maps[1].id);
    expect(v.game!.maps[0].id).toBe(v.game!.maps[1].id);
    expect(v.game!.maps[0].id).not.toBe(mapOfSeat0);
    expect(b.view()!.game).toEqual(v.game);
  });

  it('a different-maps room swaps the two maps between the seats', () => {
    const s = setup(4);
    const a = new FakeClient(s.rooms);
    a.send({ t: 'create', name: 'Аня', mapMode: 'different' });
    expect(a.view()!.mapMode).toBe('different');
    const b = new FakeClient(s.rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    b.view();
    playToEnd(a, b, mulberry32(4));
    const first = a.view()!.game!;
    expect(first.maps[0].id).not.toBe(first.maps[1].id);
    a.send({ t: 'rematch' });
    b.send({ t: 'rematch' });
    const v = a.view()!.game!;
    expect(v.maps[1].id).toBe(first.maps[0].id);
    expect(v.maps[0].id).toBe(first.maps[1].id);
  });

  it('a room saved before the map mode existed is restored as different and keeps playing', () => {
    const s = setup(4);
    const a = new FakeClient(s.rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.view();
    const b = new FakeClient(s.rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    b.view();
    const saved = s.rooms.snapshot().map((r) => { const { mapMode: _m, ...old } = r; return old; });
    const store = { load: () => saved, save: () => {}, remove: () => {} } as unknown as RoomStore;
    const rooms2 = new Rooms({ store, random: mulberry32(9), pairs: TEST_PAIRS });
    const c = new FakeClient(rooms2);
    c.send({ t: 'rejoin', code: a.code, token: a.token });
    expect(c.view()!.mapMode).toBe('different');
    expect(c.view()!.game).not.toBeNull();
  });
});

describe('rooms saved by the 7x7 build', () => {
  const joined = () => {
    const s = setup(4);
    const a = new FakeClient(s.rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.view();
    const b = new FakeClient(s.rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    b.view();
    return { s, a };
  };
  const reload = (saved: unknown[]) => {
    const removed: string[] = [];
    const store = { load: () => saved, save: () => {}, remove: (c: string) => { removed.push(c); } } as unknown as RoomStore;
    return { rooms: new Rooms({ store, random: mulberry32(9), pairs: TEST_PAIRS }), removed };
  };

  it('a running pax room of the old build (no grid, a 7x7 game) is not restored and its file is removed', () => {
    const { s, a } = joined();
    const old = s.rooms.snapshot().map((r) => { const { grid: _g, ...rest } = r as typeof r & { grid?: number }; return { ...rest, game: LEGACY_7X7_GAME }; });
    const { rooms, removed } = reload(old);
    expect(removed).toEqual([a.code]);
    const c = new FakeClient(rooms);
    c.send({ t: 'rejoin', code: a.code, token: a.token });
    expect(c.last('rejected')).toMatchObject({ error: 'no_room' });
  });

  it('a lobby-only pax room of the old build is dropped too; a night room needs the current night rules revision', () => {
    const { s, a } = joined();
    const base = s.rooms.snapshot()[0] as unknown as Record<string, unknown>;
    const { grid: _g, ...noGrid } = base;
    const paxLobby = { ...noGrid, game: null, seats: [base.seats && (base.seats as unknown[])[0], null] };
    const { rooms, removed } = reload([paxLobby]);
    expect(removed).toEqual([a.code]);
    expect(rooms.snapshot()).toHaveLength(0);
    const night = { ...noGrid, game: null, rules: 'night', seats: paxLobby.seats };
    const old = reload([night]);
    expect(old.removed).toEqual([a.code]);               // a night room saved before the classic rules carries no revision
    expect(old.rooms.snapshot()).toHaveLength(0);
    const wrong = reload([{ ...night, nightRev: NIGHT_RULES_REV - 1 }]);
    expect(wrong.removed).toEqual([a.code]);
    const kept = reload([{ ...night, nightRev: NIGHT_RULES_REV }]);
    expect(kept.removed).toEqual([]);
    expect(kept.rooms.snapshot()).toHaveLength(1);
  });

  it('a pax room saved by this build carries the board size', () => {
    const { s } = joined();
    expect((s.rooms.snapshot()[0] as { grid?: number }).grid).toBe(GRID);
  });
});

describe('rejoin', () => {
  it('replaces the old socket and keeps the seat', () => {
    const { rooms, a, b } = started(2);
    const token = a.token;
    const a2 = new FakeClient(rooms);
    a2.send({ t: 'rejoin', code: a.code.toLowerCase(), token });
    expect(a2.last('seated')).toMatchObject({ seat: 0, token });
    expect(a2.view()!.game).toEqual(b.view()!.game);
    expect(a.killed).toBe(true);
    a.close();   // the old socket's late close must not mark the seat away
    expect(b.view()!.seats[0]).toEqual({ name: 'Аня', connected: true });
    // the new socket plays
    for (let i = 0; i < 20 && a2.view()!.game!.phase === 'willow'; i++) {
      for (const c of [a2, b]) {
        const intent = nextIntent(c.view()!.game!, c.seat as Seat, () => 0.5);
        if (intent) c.send({ t: 'intent', intent });
      }
    }
    const intent = nextIntent(a2.view()!.game!, 0, () => 0)!;
    a2.send({ t: 'intent', intent });
    expect(a2.lastRejected()).toBeUndefined();
    // the old socket is out of the room
    a.clear();
    a.send({ t: 'intent', intent: { t: 'done' } });
    expect(a.frames.filter((f) => f.t === 'state')).toEqual([]);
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

  it('marks the seat away on close and back on rejoin; leave keeps the seat', () => {
    const { rooms, a, b } = started();
    b.close();
    expect(a.view()!.seats[1]).toEqual({ name: 'Богдан', connected: false });
    const b2 = new FakeClient(rooms);
    b2.send({ t: 'rejoin', code: a.code, token: b.token });
    expect(a.view()!.seats[1]!.connected).toBe(true);
    a.send({ t: 'leave' });
    expect(b2.view()!.seats[0]!.connected).toBe(false);
    expect(a.last('rooms')).toBeDefined();
    const a2 = new FakeClient(rooms);
    a2.send({ t: 'rejoin', code: a.code, token: a.token });
    expect(a2.view()!.seats[0]!.connected).toBe(true);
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
    a.close();
    b.close();
    clock.t += 3 * 3600 * 1000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(1);
    clock.t += 22 * 3600 * 1000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(0);
  });

  it('drops a finished game 10 minutes after both seats left, not before', () => {
    const { rooms, clock, a, b } = started(5);
    playToEnd(a, b, mulberry32(9));
    a.close();
    clock.t += ABANDONED_MS - 5000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(1);
    b.close();
    clock.t += ABANDONED_MS - 5000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(1);
    clock.t += 10_000;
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
    // 20 per second is sustained without complaint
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
    const bad: unknown[] = [
      'not json', '[]', 'null', '7', '{}', '{"t":"nope"}', '{"t":"create"}', '{"t":"create","name":5}',
      '{"t":"join","code":1,"name":"x"}', '{"t":"rejoin","code":"ABCD"}', '{"t":"intent"}', '{"t":"intent","intent":{"t":"willow","cell":64}}',
      '{"t":"intent","intent":{"t":"willow","cell":1.5}}', '{"t":"intent","intent":{"t":"act","action":{"t":"piece","die":4,"kind":"straight","cell":0,"rot":0}}}',
      '{"t":"intent","intent":{"t":"act","action":{"t":"piece","die":0,"kind":"nope","cell":0,"rot":0}}}',
      '{"t":"intent","intent":{"t":"act","action":{"t":"piece","die":0,"kind":"straight","cell":0,"rot":4}}}',
      '{"t":"intent","intent":{"t":"act","action":{"t":"floo","die":2,"cell":0}}}',
      Buffer.from([1, 2, 3]), new Uint8Array(4), 12, null, { t: 'create', name: 'a' },
      JSON.stringify({ t: 'create', name: 'x'.repeat(WIRE_LIMITS.frameBytes) }),
    ];
    for (const f of bad) {
      x.clear();
      x.conn.receive(f);
      expect(x.lastRejected(), String(f)).toBe('bad_frame');
      // each test frame costs a token; keep the bucket full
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

  it('parseFrame accepts every well-formed client frame', () => {
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x' }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      { t: 'intent', intent: { t: 'done' } }, { t: 'intent', intent: { t: 'act', action: { t: 'floo', die: 3, cell: 4 } } },
      { t: 'intent', intent: { t: 'willow', cell: 0 } }, { t: 'rematch' }, { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
  });
});

describe('fuzz', () => {
  it('survives 20000 random frames', () => {
    const rng = mulberry32(2024);
    const clock = { t: 5_000_000 };
    const rooms = new Rooms({ store: null, now: () => clock.t, random: mulberry32(99), pairs: TEST_PAIRS });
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
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'cell', 'die', 'rot', 'kind', 'name', 'code', 'token', 'intent', 'action', 'v']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'rematch', 'leave', 'pong', 'hello', 'act', 'willow', 'done', 'piece', 'floo']);
      return undefined;
    };
    let maxRound = 0;
    let sawGame = false;
    // an honest pair plays through the noise, so the game paths are exercised deeply
    const h0 = new FakeClient(rooms);
    h0.send({ t: 'create', name: 'h0' });
    h0.view();
    const h1 = new FakeClient(rooms);
    h1.send({ t: 'join', code: h0.code, name: 'h1' });
    h1.view();
    let honestGames = 0;
    const frameTypes = ['hello', 'create', 'join', 'rejoin', 'intent', 'rematch', 'leave', 'pong'];
    const checkInvariants = (): void => {
      expect(rooms.stats().rooms).toBeLessThanOrEqual(WIRE_LIMITS.rooms);
      expect(rooms.stats().sockets).toBeLessThanOrEqual(40);
      for (const r of rooms.snapshot()) {
        if (r.game === null) continue;
        const g = decodeGame(r.game);
        expect(g).not.toBeNull();
        expect(decodeGame(encodeGame(g!))).toEqual(g);
        expect(r.code).toMatch(/^[A-Z]{4}$/);
      }
    };
    for (let i = 0; i < 20000; i++) {
      clock.t += Math.floor(rng() * 120);
      if (clients.length < 3 || (clients.length < 12 && rng() < 0.01)) clients.push(new FakeClient(rooms));
      if (rng() < 0.25) {
        const h = rng() < 0.5 ? h0 : h1;
        const g = h.view()?.game;
        if (g) {
          honestGames = Math.max(honestGames, h.view()!.gamesPlayed);
          const intent = nextIntent(g, h.seat as Seat, rng);
          if (intent) h.send({ t: 'intent', intent });
          else if (g.phase === 'over') h.send({ t: 'rematch' });
        }
        h.clear();
      }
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
      else if (r < 0.43) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.47) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.5) c.send({ t: pick(['rematch', 'leave', 'pong', 'hello']) , v: 1 });
      else if (r < 0.93) {
        const g = c.view()?.game;
        const intent = g && c.seat !== null ? nextIntent(g, c.seat, rng) : null;
        c.send({ t: 'intent', intent: intent ?? { t: pick(['done', 'undo', 'reset']) } });
      } else c.send({ t: 'intent', intent: { t: 'act', action: { t: 'piece', die: Math.floor(rng() * 4), kind: pick(['straight', 'curve', 'bridge', 'tunnelS']), cell: Math.floor(rng() * GRID * GRID), rot: Math.floor(rng() * 4) } } });
      for (const cl of clients) {
        const gv = cl.view()?.game;
        if (gv) {
          sawGame = true;
          maxRound = Math.max(maxRound, gv.round);
        }
        if (cl.frames.length > 200) cl.frames = cl.frames.slice(-20);
      }
      for (const cl of clients) if (cl.code && !codes.includes(cl.code)) codes.push(cl.code);
      for (const cl of clients) if (cl.token && !tokens.includes(cl.token)) tokens.push(cl.token);
      if (i % 1000 === 999) checkInvariants();
    }
    checkInvariants();
    expect(honestGames).toBeGreaterThanOrEqual(2);   // two rematches: three full games played amid the noise
    expect(sawGame).toBe(true);
  });
});
