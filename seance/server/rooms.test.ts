import { describe, expect, it } from 'vitest';
import { RULES } from '../src/content/features.ts';
import { viewFor } from '../src/engine/view.ts';
import type { GameState, GameView, Intent, Seat } from '../src/shared/types.ts';
import { plausibleGame } from '../src/engine/plausible.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import { ABANDONED_MS, cleanName, parseFrame, parseIntent, Rooms } from './rooms.ts';
import { botIntent, driveFake, FakeClient } from './testkit.ts';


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
/** Whichever client is the ghost in this game, and the medium. */
const ghostOf = (a: FakeClient, b: FakeClient): [FakeClient, FakeClient] => (a.view()!.game!.role === 'ghost' ? [a, b] : [b, a]);
const sendOf = (v: GameView): Intent => ({ t: 'send', motif: v.hand!.motifs[0], palette: v.hand!.palettes[0], manner: v.hand!.manners[0] });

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
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'seance-hub', v: 1 });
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
    expect(va.game!.phase).toBe('dream');
    expect(va.game!.you).toBe(0);
    expect(vb.game!.you).toBe(1);
    expect(va.game!.role).not.toBe(vb.game!.role);
    expect(va.game!.yourTurn).toBe(va.game!.role === 'ghost');
    expect(vb.game!.yourTurn).toBe(vb.game!.role === 'ghost');
    expect(va.game!.rounds[0].cards).toEqual(vb.game!.rounds[0].cards);
    expect(va.game!.rounds[0].cards).toHaveLength(RULES.spread);
    expect(va.game!.game).toBe(0);
    expect(va.game!.candle).toBe(RULES.candle);
    expect(va.game!.memories).toBe(RULES.memories);
  });

  it('deals a different game to each room (random seed) and the same one for a fixed seed', () => {
    const dealOf = (rooms: Rooms): string => {
      const x = new FakeClient(rooms);
      x.send({ t: 'create', name: 'a' });
      x.view();
      const y = new FakeClient(rooms);
      y.send({ t: 'join', code: x.code, name: 'b' });
      const g = x.view()!.game!;
      return JSON.stringify([g.rounds[0].cards, g.ghost]);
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
    expect(v.game!.phase).toBe('dream');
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
    expect(before.seq).toBeGreaterThan(1);
    b.close();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: a.code, name: 'c' });
    expect(c.view()!.game!.seq).toBe(before.seq);
    expect(c.view()!.game!.rounds).toEqual(b.view()!.game!.rounds);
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
    expect(x.view()!.game!.phase).toBe('dream');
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
    const [g] = ghostOf(a2, b);
    if (g === a2) {
      intent(a2, { t: 'draft' });
      expect(a2.lastRejected()).toBeUndefined();
      expect(b.view()!.game!.events.at(-1)!.k).toBe('draft');
    }
    // the old socket is out of the room
    a.clear();
    a.send({ t: 'intent', intent: { t: 'draft' } });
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
    intent(x, { t: 'draft' });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a' });
    x.view();
    intent(x, { t: 'draft' });
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and changes nothing', () => {
    const { a, b } = started();
    const [g, m] = ghostOf(a, b);
    const rev = a.view()!.rev;
    intent(m, sendOf(g.view()!.game!));
    expect(m.lastRejected()).toBe('not_your_role');
    intent(m, { t: 'draft' });
    expect(m.lastRejected()).toBe('not_your_role');
    intent(m, { t: 'pick', card: 0 });
    expect(m.lastRejected()).toBe('bad_phase');
    intent(g, { t: 'pick', card: 0 });
    expect(g.lastRejected()).toBe('not_your_role');
    intent(m, { t: 'eye', card: 1 });
    expect(m.lastRejected()).toBe('bad_phase');
    intent(g, { t: 'again', on: true });
    expect(g.lastRejected()).toBe('bad_phase');
    // a fragment the hand lacks (the hand has 4 of 24 motifs): find one
    const hand = g.view()!.game!.hand!;
    const missing = (['moon', 'star', 'cloud', 'bird', 'moth', 'fish', 'wave', 'boat'] as const).find((x) => !hand.motifs.includes(x))!;
    intent(g, { t: 'send', motif: missing, palette: hand.palettes[0], manner: hand.manners[0] });
    expect(g.lastRejected()).toBe('not_in_hand');
    expect(a.view()!.rev).toBe(rev);
    intent(g, { t: 'draft' });
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    intent(g, { t: 'draft' });
    intent(g, { t: 'draft' });
    expect(g.lastRejected()).toBe('no_drafts');
  });

  it('applies an accepted intent and sends both seats a state with their own `you`', () => {
    const { a, b } = started();
    const [g, m] = ghostOf(a, b);
    const rev = a.view()!.rev;
    intent(g, sendOf(g.view()!.game!));
    expect(g.lastRejected()).toBeUndefined();
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    expect(a.view()!.game!.you).toBe(0);
    expect(b.view()!.game!.you).toBe(1);
    expect(m.view()!.game!.yourTurn).toBe(true);
    expect(g.view()!.game!.yourTurn).toBe(false);
    expect(g.view()!.game!.phase).toBe('guess');
    expect(m.view()!.game!.rounds[0].visions).toEqual(g.view()!.game!.rounds[0].visions);
    expect(m.view()!.game!.candle).toBe(RULES.candle - 1);
    // the eye travels to the ghost
    intent(m, { t: 'eye', card: 3 });
    expect(g.view()!.game!.eye).toBe(3);
    expect(m.view()!.game!.eye).toBe(3);
  });

  it('plays the whole game over fake sockets to done, with identical outcomes, then a rematch with swapped roles', () => {
    const { clock, a, b } = started();
    const ghost0 = a.view()!.game!.ghost;
    const n = driveFake([a, b]);
    clock.t += 100;
    expect(n).toBeGreaterThan(9);
    const g = a.view()!.game!;
    expect(g.phase).toBe('done');
    expect(g.result).not.toBeNull();
    expect(b.view()!.game!.result).toEqual(g.result);
    expect(g.hand).toBeNull();
    intent(a, { t: 'again', on: true });
    expect(a.view()!.game!.phase).toBe('done');
    expect(b.view()!.game!.again).toEqual([true, false]);
    intent(b, { t: 'again', on: true });
    const g2 = a.view()!.game!;
    expect(g2.phase).toBe('dream');
    expect(g2.game).toBe(1);
    expect(g2.ghost).toBe(1 - ghost0);
    expect(g2.rounds[0].cards).not.toEqual(g.rounds[0].cards);
    expect(b.view()!.game!.game).toBe(1);
  });
});

describe('redaction: the medium never receives the target', () => {
  /** Raw frames of one seat as text, with the rounds of a state frame checked structurally as well. */
  const check = (c: FakeClient, role: 'ghost' | 'medium'): { states: number; targetsSeen: number } => {
    let states = 0; let targetsSeen = 0;
    c.raw.forEach((raw, i) => {
      const f = c.frames[i];
      if (f.t !== 'state' || !f.room.game) return;
      states++;
      const game = f.room.game;
      const live = game.phase !== 'done';
      const unfound = game.rounds.filter((r) => !r.found).length;
      const numeric = (raw.match(/"target":\d+/g) ?? []).length;
      if (role === 'medium') {
        expect(game.role).toBe('medium');
        expect(raw).not.toContain('"hand":{');
        expect(raw).not.toMatch(/"nextSeed":\d/);
        expect(game.hand).toBeNull();
        expect(game.nextSeed).toBeNull();
        if (live) {
          // a number only on rounds that are found; the live one is null
          expect(numeric).toBe(game.rounds.length - unfound);
          expect(game.rounds[game.round].target).toBeNull();
        }
      } else {
        expect(game.role).toBe('ghost');
        if (live) {
          expect(numeric).toBe(game.rounds.length);
          expect(raw).toContain('"hand":{');
          if (game.phase === 'dream') expect(raw).toMatch(/"nextSeed":\d/);
          targetsSeen++;
        }
      }
    });
    return { states, targetsSeen };
  };

  it('over a whole game and a rematch, no frame to the medium holds a live target, a hand or a next seed; the ghost\'s do', () => {
    for (const seed of [1, 2, 3]) {
      const clock = { t: 1_000_000 };
      const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(seed), seed });
      const a = new FakeClient(rooms); a.send({ t: 'create', name: 'A' }); a.view();
      const b = new FakeClient(rooms); b.send({ t: 'join', code: a.code, name: 'B' }); b.view();
      for (let game = 0; game < 2; game++) {
        const ghost = a.view()!.game!.role === 'ghost' ? a : b;
        const medium = ghost === a ? b : a;
        driveFake([a, b]);
        const vg = check(ghost, 'ghost');
        const vm = check(medium, 'medium');
        expect(vm.states).toBeGreaterThan(8);
        expect(vg.targetsSeen).toBeGreaterThan(8);
        expect(a.view()!.game!.phase).toBe('done');
        intent(a, { t: 'again', on: true });
        intent(b, { t: 'again', on: true });
        a.clear(); b.clear();
        a.raw = []; b.raw = [];
        // the new game starts clean; its first frames are checked in the next lap (the roles have swapped)
        expect(a.view()).toBeNull();
        a.send({ t: 'rejoin', code: a.code, token: a.token });
        b.send({ t: 'rejoin', code: b.code, token: b.token });
        expect(a.view()!.game!.game).toBe(game + 1);
      }
    }
  });

  it('a wrong pick and a draft leak nothing either: the medium sees the same rounds the ghost sees, minus the target', () => {
    const { a, b } = started();
    const [g, m] = ghostOf(a, b);
    intent(g, { t: 'draft' });
    intent(g, sendOf(g.view()!.game!));
    const gv = g.view()!.game!;
    const wrong = gv.rounds[0].cards.findIndex((_, i) => i !== gv.rounds[0].target);
    intent(m, { t: 'pick', card: wrong });
    const mv = m.view()!.game!;
    expect(mv.phase).toBe('dream');
    expect(mv.rounds[0].out).toEqual([wrong]);
    expect({ ...mv.rounds[0], target: null }).toEqual({ ...g.view()!.game!.rounds[0], target: null });
    expect(mv.rounds[0].target).toBeNull();
    expect(JSON.stringify(m.raw)).not.toContain('"hand":{');
  });

  it('a spectator-style trick does not help: viewFor of the medium seat never equals the ghost\'s in the target field', () => {
    const { rooms, a } = started();
    const game = rooms.snapshot()[0].game as GameState;
    const gv = viewFor(RULES, game, game.ghost);
    const mv = viewFor(RULES, game, (1 - game.ghost) as Seat);
    expect(gv.rounds[0].target).not.toBeNull();
    expect(mv.rounds[0].target).toBeNull();
    expect(a.view()).not.toBeNull();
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
      '{"t":"intent","intent":{"t":"draft","x":1}}', '{"t":"intent","extra":1,"intent":{"t":"draft"}}',
      wrap({ t: 'send' }), wrap({ t: 'send', motif: 'moon', palette: 'sea' }), wrap({ t: 'send', motif: 'dog', palette: 'sea', manner: 'solo' }),
      wrap({ t: 'send', motif: 'moon', palette: 'pink', manner: 'solo' }), wrap({ t: 'send', motif: 'moon', palette: 'sea', manner: 'pile' }),
      wrap({ t: 'send', motif: 1, palette: 'sea', manner: 'solo' }), wrap({ t: 'send', motif: 'moon', palette: 'sea', manner: 'solo', seed: 5 }),
      wrap({ t: 'send', motif: ['moon'], palette: 'sea', manner: 'solo' }),
      wrap({ t: 'eye' }), wrap({ t: 'eye', card: 6 }), wrap({ t: 'eye', card: -1 }), wrap({ t: 'eye', card: 1.5 }), wrap({ t: 'eye', card: '1' }), wrap({ t: 'eye', card: 1, x: 1 }), wrap({ t: 'eye', card: undefined }),
      wrap({ t: 'pick' }), wrap({ t: 'pick', card: null }), wrap({ t: 'pick', card: 6 }), wrap({ t: 'pick', card: 1.5 }), wrap({ t: 'pick', card: '1' }), wrap({ t: 'pick', card: true }), wrap({ t: 'pick', card: 1, x: 1 }),
      wrap({ t: 'draft', n: 1 }), wrap({ t: 'take', colors: ['red'] }), wrap({ t: 'pass' }),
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
      { t: 'draft' }, { t: 'again', on: true }, { t: 'again', on: false },
      { t: 'send', motif: 'moon', palette: 'ember', manner: 'solo' }, { t: 'send', motif: 'snail', palette: 'ash', manner: 'tower' },
      { t: 'eye', card: null }, { t: 'eye', card: 0 }, { t: 'eye', card: 5 },
      { t: 'pick', card: 0 }, { t: 'pick', card: 5 },
    ];
    for (const i of intents) expect(parseIntent(i)).toEqual(i);
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x' }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      ...intents.map((intent) => ({ t: 'intent', intent })), { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
  });
});

describe('plausibleGame in the hub', () => {
  it('a real hub game passes, a damaged one does not', () => {
    const g = JSON.parse(JSON.stringify(started().rooms.snapshot()[0].game)) as GameState;
    expect(plausibleGame(RULES, g)).toBe(true);
    g.rounds[0].cards[1] = g.rounds[0].cards[0];
    expect(plausibleGame(RULES, g)).toBe(false);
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
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'on', 'card', 'motif', 'palette', 'manner', 'name', 'code', 'token', 'intent', 'v']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'leave', 'pong', 'hello', 'send', 'draft', 'pick', 'eye', 'again']);
      return undefined;
    };
    // mostly legal moves (a bot move from the seat's own view), some random picks and eyes
    const randomIntent = (c: FakeClient): unknown => {
      const v = c.view()?.game;
      const r = rng();
      if (v && r < 0.6) { const m = botIntent(v); if (m) return m; }
      if (r < 0.75) return { t: 'pick', card: Math.floor(rng() * 6) };
      if (r < 0.85) return { t: 'eye', card: rng() < 0.2 ? null : Math.floor(rng() * 6) };
      if (r < 0.92) return { t: 'draft' };
      return { t: 'again', on: rng() < 0.7 };
    };
    const frameTypes = ['hello', 'create', 'join', 'rejoin', 'intent', 'leave', 'pong'];
    let sawPlay = false;
    const checkInvariants = (): void => {
      expect(rooms.stats().rooms).toBeLessThanOrEqual(WIRE_LIMITS.rooms);
      for (const r of rooms.snapshot()) {
        expect(r.code).toMatch(/^[A-Z]{4}$/);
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
      else if (r < 0.36) c.send({ t: 'create', name: pick(['a', 'b', 'c d', '']) });
      else if (r < 0.45) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.49) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.51) c.send({ t: 'leave' });
      else c.send({ t: 'intent', intent: randomIntent(c) });
      for (const cl of clients) {
        if (cl.view()?.game && cl.view()!.game!.phase !== 'done') sawPlay = true;
        if (cl.frames.length > 200) { cl.frames = cl.frames.slice(-20); cl.raw = cl.raw.slice(-20); }
        if (cl.code && !codes.includes(cl.code)) codes.push(cl.code);
        if (cl.token && !tokens.includes(cl.token)) tokens.push(cl.token);
      }
      if (i % 1000 === 999) checkInvariants();
    }
    checkInvariants();
    expect(sawPlay).toBe(true);
  });
});
