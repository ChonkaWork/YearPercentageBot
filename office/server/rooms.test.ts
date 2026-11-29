import { describe, expect, it } from 'vitest';
import { viewFor } from '../src/engine/view.ts';
import type { GameState, Intent, Seat } from '../src/shared/types.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import { ABANDONED_MS, cleanName, parseFrame, parseIntent, Rooms } from './rooms.ts';
import { botIntent, driveFake, FakeClient } from './testkit.ts';

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function setup(homeCode: string | null = null, seed = 7, gameSeed: number | null = 11) {
  const clock = { t: 1_000_000 };
  const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(seed), homeCode, seed: gameSeed });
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

/** A room in round 1 of the recruit phase (both pressed «Почати»). */
function recruiting(seed = 11) {
  const s = setup(null, 7, seed);
  const a = new FakeClient(s.rooms);
  a.send({ t: 'create', name: 'Аня' });
  a.view();
  const b = new FakeClient(s.rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  intent(a, { t: 'start', on: true });
  intent(b, { t: 'start', on: true });
  return { ...s, a, b };
}

/** Both seats play their recruit with the manager bot and press ready: the round resolves and both views carry the battle. */
function playRound(a: FakeClient, b: FakeClient): void {
  for (let guard = 0; guard < 200 && !(a.view()!.game!.battle && b.view()!.game!.battle); guard++) {
    for (const c of [a, b]) {
      const it = botIntent(c.view()!.game!, 'manager');
      if (it && it.t !== 'seen') intent(c, it);
    }
  }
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
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'office-hub', v: 1 });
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

  it('starts the game once, when the second seat fills; each seat gets its own view', () => {
    const { a, b } = started();
    expect(a.count('state')).toBe(2);
    const va = a.view()!;
    const vb = b.view()!;
    expect(b.seat).toBe(1);
    expect(va.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    expect(va.game).not.toBeNull();
    expect(va.game!.phase).toBe('setup');
    expect(va.game!.seat).toBe(0);
    expect(vb.game!.seat).toBe(1);
    expect(va.game!.round).toBe(0);
    expect(vb.game!.me.branch).toBe(va.game!.opp.branch);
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
    expect(v.game!.phase).toBe('setup');
    expect(v.game!.seat).toBe(1);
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
    intent(a, { t: 'start', on: true });
    expect(a.view()!.game!.start).toEqual([true, false]);
    b.close();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: a.code, name: 'c' });
    expect(c.view()!.game!.start).toEqual([true, false]);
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
    expect(x.view()!.game!.phase).toBe('setup');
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
    intent(a2, { t: 'start', on: true });
    expect(a2.lastRejected()).toBeUndefined();
    expect(b.view()!.game!.start).toEqual([true, false]);
    // the old socket is out of the room
    a.clear();
    a.send({ t: 'intent', intent: { t: 'start', on: false } });
    expect(a.frames.filter((f) => f.t === 'state')).toEqual([]);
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
    intent(x, { t: 'start', on: true });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a' });
    x.view();
    intent(x, { t: 'start', on: true });
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and sends nobody a frame', () => {
    const { a, b } = started();
    const na = a.count('state');
    const nb = b.count('state');
    intent(a, { t: 'refresh' });
    expect(a.lastRejected()).toBe('bad_phase');
    intent(a, { t: 'branch', id: 'stamford' });   // seat 1 holds it
    expect(a.lastRejected()).toBe('branch_taken');
    expect(a.count('state')).toBe(na);
    expect(b.count('state')).toBe(nb);
  });

  it('setup: a free branch is taken, both «Почати» deal round 1; each seat gets its own view', () => {
    const { a, b } = started();
    intent(a, { t: 'branch', id: 'utica' });
    expect(a.view()!.game!.me.branch).toBe('utica');
    expect(b.view()!.game!.opp.branch).toBe('utica');
    intent(a, { t: 'start', on: true });
    expect(b.view()!.game!.start).toEqual([true, false]);
    intent(b, { t: 'start', on: true });
    const va = a.view()!.game!;
    const vb = b.view()!.game!;
    expect(va).toMatchObject({ phase: 'recruit', round: 1, seat: 0 });
    expect(vb).toMatchObject({ phase: 'recruit', round: 1, seat: 1 });
    expect(va.me.hand.length + va.me.played.length).toBe(5);
    expect(va.me.staff.length).toBe(3);
    expect(va.me.coins).toBeGreaterThan(0);
  });

  it('a recruit intent sends a frame to its own seat only, `ready` sends to both, the round resolving sends both the battle', () => {
    const { a, b } = recruiting();
    const nb = b.count('state');
    let spent = 0;
    for (let i = 0; i < 30; i++) {
      const it = botIntent(a.view()!.game!, 'manager');
      if (!it || it.t === 'ready') break;
      const na = a.count('state');
      intent(a, it);
      expect(a.lastRejected()).toBeUndefined();
      spent += 1;
      expect(a.count('state'), JSON.stringify(it)).toBe(na + 1);
      expect(b.count('state'), JSON.stringify(it)).toBe(nb);
    }
    expect(spent).toBeGreaterThan(0);
    const na = a.count('state');
    intent(a, { t: 'ready', on: true });
    expect(a.count('state')).toBe(na + 1);
    expect(b.count('state')).toBe(nb + 1);
    expect(b.view()!.game!.opp.ready).toBe(true);
    expect(b.view()!.game!.battle).toBeNull();
    // un-ready flips the tick back for both
    intent(a, { t: 'ready', on: false });
    expect(b.view()!.game!.opp.ready).toBe(false);
    intent(a, { t: 'ready', on: true });
    while (!b.view()!.game!.battle) {
      const it = botIntent(b.view()!.game!, 'manager')!;
      const x = a.count('state');
      intent(b, it);
      expect(b.lastRejected()).toBeUndefined();
      if (it.t !== 'ready') expect(a.count('state')).toBe(x);
    }
    const va = a.view()!.game!;
    const vb = b.view()!.game!;
    expect(va.battle).not.toBeNull();
    expect(vb.battle).toEqual(va.battle);
    expect(va.round).toBe(2);
  });

  it('seen: the battle stays in my view until I send it, and a rejoin still brings it', () => {
    const { rooms, a, b } = recruiting();
    playRound(a, b);
    expect(a.view()!.game!.battle).not.toBeNull();
    intent(a, { t: 'seen' });
    expect(a.view()!.game!.battle).toBeNull();
    expect(b.view()!.game!.battle).not.toBeNull();
    const b2 = new FakeClient(rooms);
    b2.send({ t: 'rejoin', code: b.code, token: b.token });
    expect(b2.view()!.game!.battle).toEqual(b.view()!.game!.battle);
  });

  it('plays a whole game over fake sockets to done with identical results, then the rematch is a fresh game 1', () => {
    const { clock, a, b } = recruiting();
    const moves = driveFake([a, b], 'manager', () => void (clock.t += 100));
    expect(moves).toBeGreaterThan(50);
    const ga = a.view()!.game!;
    const gb = b.view()!.game!;
    expect(ga.phase).toBe('done');
    expect(ga.winner).not.toBeNull();
    expect(gb.winner).toBe(ga.winner);
    expect(gb.history).toEqual(ga.history);
    expect(ga.history.length).toBeGreaterThan(2);
    intent(a, { t: 'again', on: true });
    expect(a.view()!.game!.phase).toBe('done');
    expect(b.view()!.game!.again).toEqual([true, false]);
    intent(b, { t: 'again', on: true });
    const g2 = a.view()!.game!;
    expect(g2).toMatchObject({ phase: 'recruit', round: 1, winner: null, history: [], again: [false, false] });
    expect(g2.me.health).toBe(40);
    expect(b.view()!.game!.round).toBe(1);
  });
});

describe('hidden information (PLAN 6, 7.2)', () => {
  const stateOf = (rooms: Rooms): GameState => rooms.snapshot()[0].game as GameState;
  const stateJson = (c: FakeClient): string[] => c.frames.filter((f) => f.t === 'state').map((f) => JSON.stringify(f));

  it('seat 1 never receives seat 0 hires, market, hand or the new board before the reveal', () => {
    const { rooms, a, b } = recruiting();
    const before = stateJson(b).length;
    const leakIds = new Set<string>();
    const leakUids = new Set<number>();
    const bState = (): string => JSON.stringify(stateOf(rooms).players[1]);
    // seat 0 plays a whole recruit: hires, buys, floors, shreds, anything the bot does, except ready
    for (let i = 0; i < 40; i++) {
      const it = botIntent(a.view()!.game!, 'manager');
      if (!it || it.t === 'ready') break;
      intent(a, it);
      expect(a.lastRejected()).toBeUndefined();
      const p0 = stateOf(rooms).players[0];
      const mine = bState();
      for (const id of [...p0.staff, ...p0.cards, ...p0.board.map((u) => u.id), ...p0.events.map((e) => e.card)]) {
        if (id && !mine.includes(`"${id}"`)) leakIds.add(id);
      }
      for (const u of p0.board) leakUids.add(u.uid);
    }
    expect(leakIds.size).toBeGreaterThan(0);
    expect(leakUids.size).toBeGreaterThan(0);
    expect(p0Floor(rooms)).toBeGreaterThanOrEqual(1);
    // the other phone heard nothing at all
    expect(stateJson(b).length).toBe(before);
    // and its last view holds none of it
    const text = JSON.stringify(b.view());
    for (const id of leakIds) expect(text.includes(`"${id}"`), id).toBe(false);
    for (const uid of leakUids) expect(text.includes(`"uid":${uid},`) || text.includes(`"uid":${uid}}`), String(uid)).toBe(false);
    // ready flips only the tick
    const prev = JSON.parse(JSON.stringify(b.view()));
    intent(a, { t: 'ready', on: true });
    const now = b.view()!;
    expect(now.game!.opp.ready).toBe(true);
    now.game!.opp.ready = false;
    expect({ ...now, rev: 0 }).toEqual({ ...prev, rev: 0 });
  });

  it('the battle is the reveal: a frame carries it only once both are ready, and no frame ever holds seed, rs, pool or supply', () => {
    const { a, b } = recruiting();
    for (let r = 0; r < 4; r++) {
      for (const c of [a, b]) {
        for (const f of c.frames) {
          if (f.t !== 'state' || !f.room.game) continue;
          const g = f.room.game;
          if (g.battle) expect(g.battle.round).toBe(g.round - 1 + (g.phase === 'done' ? 1 : 0));
        }
      }
      playRound(a, b);
      intent(a, { t: 'seen' });
      intent(b, { t: 'seen' });
    }
    for (const c of [a, b]) {
      const json = JSON.stringify(c.frames.filter((f) => f.t === 'state'));
      for (const key of ['seed', 'rs', 'pool', 'supply', 'golds', 'bonusQueue', 'discount']) expect(json, key).not.toContain(`"${key}":`);
      expect(json).not.toContain('"players"');
      for (const f of c.frames) {
        if (f.t !== 'state' || !f.room.game) continue;
        expect(Object.keys(f.room.game.opp).sort()).toEqual(['board', 'branch', 'floor', 'health', 'ready']);
      }
    }
  });

  it('opp.board and opp.floor stay as of the last battle while the opponent recruits', () => {
    const { rooms, a, b } = recruiting();
    playRound(a, b);
    intent(a, { t: 'seen' });
    intent(b, { t: 'seen' });
    const known = JSON.stringify(b.view()!.game!.opp);
    for (let i = 0; i < 40; i++) {
      const it = botIntent(a.view()!.game!, 'manager');
      if (!it || it.t === 'ready') break;
      intent(a, it);
    }
    expect(JSON.stringify(b.view()!.game!.opp)).toBe(known);
    expect(stateOf(rooms).players[0].board.length).toBeGreaterThan(0);
  });
});

function p0Floor(rooms: Rooms): number {
  return (rooms.snapshot()[0].game as GameState).players[0].floor;
}

describe('--seed', () => {
  function room(seed: number | null) {
    const r = recruiting(seed as number);
    return r;
  }
  const gameOf = (rooms: Rooms): GameState => rooms.snapshot()[0].game as GameState;
  const market = (seed: number): { staff: (string | null)[]; cards: (string | null)[]; seed: number } => {
    const g = gameOf(room(seed).rooms);
    return { staff: g.players[0].staff, cards: g.players[0].cards, seed: g.seed };
  };

  it('makes the first market reproducible: same seed, same market; another seed, another one', () => {
    expect(market(7)).toEqual(market(7));
    expect(market(7).seed).toBe(7);
    const other = market(8);
    expect([other.staff, other.cards]).not.toEqual([market(7).staff, market(7).cards]);
  });

  it('without a seed every room gets its own random one', () => {
    const s = setup(null, 7, null);
    const seeds = new Set<number>();
    for (let i = 0; i < 6; i++) {
      const a = new FakeClient(s.rooms);
      a.send({ t: 'create', name: 'a' });
      a.view();
      const b = new FakeClient(s.rooms);
      b.send({ t: 'join', code: a.code, name: 'b' });
    }
    for (const r of s.rooms.snapshot()) seeds.add((r.game as GameState).seed);
    expect(seeds.size).toBeGreaterThan(1);
    for (const x of seeds) expect(Number.isInteger(x) && x >= 0 && x < 2 ** 31).toBe(true);
  });

  it('a rematch is dealt a new seed by the engine, the same on every restart of the same game', () => {
    const { rooms, clock, a, b } = room(40);
    driveFake([a, b], 'manager', () => void (clock.t += 100));
    intent(a, { t: 'again', on: true });
    intent(b, { t: 'again', on: true });
    expect(a.view()!.game!.round).toBe(1);
    expect(gameOf(rooms).seed).not.toBe(40);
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
    const { rooms, clock, a, b } = recruiting();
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
    const bad: unknown[] = [
      'not json', '[]', 'null', '7', '{}', '{"t":"nope"}', '{"t":"create"}', '{"t":"create","name":5}', '{"t":"create","name":"a","extra":1}',
      '{"t":"join","code":1,"name":"x"}', '{"t":"rejoin","code":"ABCD"}', '{"t":"intent"}', '{"t":"intent","intent":{"t":"nope"}}',
      '{"t":"intent","intent":{"t":"ready"}}', '{"t":"intent","intent":{"t":"ready","on":1}}', '{"t":"intent","intent":{"t":"ready","on":true,"x":1}}',
      '{"t":"intent","intent":{"t":"buy"}}', '{"t":"intent","intent":{"t":"buy","slot":5}}', '{"t":"intent","intent":{"t":"buy","slot":-1}}',
      '{"t":"intent","intent":{"t":"buy","slot":1.5}}', '{"t":"intent","intent":{"t":"buyCard","slot":"1"}}', '{"t":"intent","intent":{"t":"sell","uid":0}}',
      '{"t":"intent","intent":{"t":"sell","uid":1000000000}}', '{"t":"intent","intent":{"t":"move","uid":3,"to":7}}', '{"t":"intent","intent":{"t":"move","uid":3}}',
      '{"t":"intent","intent":{"t":"play","hand":20,"target":3}}', '{"t":"intent","intent":{"t":"play","hand":0,"target":0}}',
      '{"t":"intent","intent":{"t":"shred","from":"deck","index":0}}', '{"t":"intent","intent":{"t":"shred","from":"hand","index":30}}',
      '{"t":"intent","intent":{"t":"pick","option":3}}', '{"t":"intent","intent":{"t":"branch","id":"paris"}}', '{"t":"intent","intent":{"t":"branch"}}',
      '{"t":"intent","intent":{"t":"refresh","x":1}}', '{"t":"intent","intent":{"t":"seen","x":1}}', '{"t":"intent","intent":{"t":"freeze"}}',
      '{"t":"intent","intent":{"t":"place","tile":"t01","x":0,"y":0,"dir":0}}', '{"t":"intent","intent":{"t":"hint"}}',
      '{"t":"intent","extra":1,"intent":{"t":"ready","on":true}}',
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

  it('parseFrame / parseIntent accept every well-formed frame and intent', () => {
    const intents: Intent[] = [
      { t: 'branch', id: 'nashua' }, { t: 'start', on: true }, { t: 'buy', slot: 4 }, { t: 'buyCard', slot: 0 }, { t: 'sell', uid: 999999999 },
      { t: 'move', uid: 5, to: 6 }, { t: 'refresh' }, { t: 'freeze', on: false }, { t: 'up' }, { t: 'play', hand: 19, target: 7 },
      { t: 'shred', from: 'played', index: 29 }, { t: 'shred', from: 'hand', index: 0 }, { t: 'pick', option: 2 }, { t: 'ready', on: true },
      { t: 'seen' }, { t: 'again', on: true },
    ];
    for (const i of intents) expect(parseIntent(i)).toEqual(i);
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x' }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      ...intents.map((intent) => ({ t: 'intent', intent })), { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
  });
});

describe('fuzz', () => {
  it('survives 20000 random frames and keeps every saved game valid', () => {
    const rng = lcg(2024);
    const clock = { t: 5_000_000 };
    const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(99), seed: 5 });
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
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'on', 'slot', 'uid', 'to', 'hand', 'target', 'name', 'code', 'token', 'intent', 'v']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'leave', 'pong', 'hello', 'buy', 'ready', 'again']);
      return undefined;
    };
    const randomIntent = (): unknown => {
      const t = pick(['start', 'start', 'branch', 'buy', 'buy', 'buyCard', 'sell', 'move', 'refresh', 'freeze', 'up', 'play', 'shred', 'pick', 'ready', 'ready', 'seen', 'again']);
      const on = rng() < 0.8;
      const n = (k: number): number => Math.floor(rng() * k);
      switch (t) {
        case 'start': case 'freeze': case 'ready': case 'again': return { t, on };
        case 'branch': return { t, id: pick(['scranton', 'stamford', 'utica', 'nashua']) };
        case 'buy': case 'buyCard': return { t, slot: n(5) };
        case 'sell': return { t, uid: 1 + n(20) };
        case 'move': return { t, uid: 1 + n(20), to: n(7) };
        case 'play': return { t, hand: n(6), target: 1 + n(20) };
        case 'shred': return { t, from: pick(['played', 'hand']), index: n(6) };
        case 'pick': return { t, option: n(3) };
        default: return { t };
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
        for (const p of g.players) expect(p.board.length).toBeLessThanOrEqual(7);
        for (const k of Object.keys(g.pool)) expect(g.pool[k]).toBeGreaterThanOrEqual(0);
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
      else if (r < 0.36) c.send({ t: 'create', name: pick(['a', 'b', 'c d', '']) });
      else if (r < 0.45) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.49) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.51) c.send({ t: 'leave' });
      else c.send({ t: 'intent', intent: randomIntent() });
      for (const cl of clients) {
        if (cl.view()?.game?.phase === 'recruit') sawPlay = true;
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
