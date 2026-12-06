import { describe, expect, it } from 'vitest';
import { CASE } from '../src/content/case.ts';
import { plausibleGame } from '../src/engine/plausible.ts';
import { viewFor } from '../src/engine/view.ts';
import type { GameState, Intent, Seat } from '../src/shared/types.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import { ABANDONED_MS, cleanName, parseFrame, parseIntent, Rooms } from './rooms.ts';
import { driveFake, FakeClient } from './testkit.ts';

const esc = (t: string): string => JSON.stringify(t).slice(1, -1);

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
/** Forgets earlier frames but keeps the latest state, so the next `lastRejected()` is about the next intent. */
const quiet = (c: FakeClient): void => { c.frames = c.frames.filter((f) => f.t === 'state' || f.t === 'seated').slice(-2); };
const READY: Intent = { t: 'ready', on: true };
/** The client that sits on `side` in the current game. */
const sideOf = (a: FakeClient, b: FakeClient, side: 'past' | 'present'): FakeClient => (a.view()!.game!.side === side ? a : b);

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
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'timecase-hub', v: 1 });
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

  it('a lobby room has no game; the game starts once, when the second seat fills, and each seat gets its own view', () => {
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
    expect(va.game!.phase).toBe('brief');
    expect(va.game!.seat).toBe(0);
    expect(vb.game!.seat).toBe(1);
    expect(va.game!.side).toBe('past');
    expect(vb.game!.side).toBe('present');
    expect(va.game!.caseId).toBe(CASE.id);
    expect(va.game!.opened).toEqual([]);
    expect(JSON.stringify(va)).not.toContain('"facts"');
  });
  it('every room gets the same case, in its own state', () => {
    const rooms = new Rooms({ store: null });
    const mk = (): FakeClient => {
      const x = new FakeClient(rooms);
      x.send({ t: 'create', name: 'a' });
      x.view();
      const y = new FakeClient(rooms);
      y.send({ t: 'join', code: x.code, name: 'b' });
      x.view();
      return x;
    };
    const r1 = mk();
    const r2 = mk();
    expect(r1.code).not.toBe(r2.code);
    intent(r1, { t: 'swap' });
    expect(r1.view()!.game!.side).toBe('present');
    expect(r2.view()!.game!.side).toBe('past');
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
    expect(v.game!.phase).toBe('brief');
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
    driveFake([a, b], 6);
    const before = a.view()!.game!;
    expect(before.synced).toBe(true);
    const beforeB = b.view()!.game!;
    b.close();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: a.code, name: 'c' });
    expect(c.view()!.game!.synced).toBe(true);
    expect(c.view()!.game!.opened).toEqual(beforeB.opened);
    expect(c.view()!.game!.clock).toEqual(beforeB.clock);
    expect(c.view()!.game!.ready).toEqual(before.ready);
    expect(c.view()!.game!.sides).toEqual(before.sides);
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
    expect(x.view()!.game!.phase).toBe('brief');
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
    intent(a2, READY);
    expect(a2.lastRejected()).toBeUndefined();
    expect(b.view()!.game!.ready).toEqual([true, false]);
    // the old socket is out of the room
    a.clear();
    a.send({ t: 'intent', intent: READY });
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
  it('rejects intents outside a room, and answers a bare room with bad_phase', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    intent(x, READY);
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a' });
    x.view();
    intent(x, READY);
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and changes nothing', () => {
    const { a, b } = started();
    const rev = a.view()!.rev;
    intent(a, { t: 'hands', h: 3, m: 0 });
    expect(a.lastRejected()).toBe('bad_phase');
    intent(a, { t: 'open', node: 'p_dial' });
    expect(a.lastRejected()).toBe('bad_phase');
    quiet(a);
    intent(a, READY);
    expect(a.lastRejected()).toBeUndefined();
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    intent(b, READY);
    expect(b.view()!.game!.phase).toBe('play');
    quiet(a);
    quiet(b);
    intent(b, { t: 'hands', h: 3, m: 0 });
    expect(b.lastRejected()).toBe('not_yours');
    intent(b, { t: 'open', node: 'p_dial' });
    expect(b.lastRejected()).toBe('not_yours');
    intent(b, { t: 'open', node: 'a_rosettes' });
    expect(b.lastRejected()).toBe('not_available');
    intent(a, { t: 'hands', h: 3, m: 7 });
    expect(a.lastRejected()).toBe('bad_value');   // 7 is not a multiple of 5
    const rev2 = a.view()!.rev;
    quiet(a);
    intent(a, { t: 'hands', h: 9, m: 45 });
    expect(a.lastRejected()).toBe('same');
    expect(a.view()!.rev).toBe(rev2);
  });

  it('applies an accepted intent and sends both seats a state with their own view', () => {
    const { a, b } = started();
    const rev = a.view()!.rev;
    intent(a, READY);
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
    expect(a.view()!.game!.seat).toBe(0);
    expect(b.view()!.game!.seat).toBe(1);
    expect(b.view()!.game!.ready).toEqual([true, false]);
    intent(b, READY);
    expect(a.view()!.game!.opened.map((n) => n.id)).toEqual(['p_intro']);
    expect(b.view()!.game!.opened.map((n) => n.id)).toEqual(['a_intro']);
  });

  it('a note goes to the acting seat only, right before its state frame', () => {
    const { a, b } = started();
    driveFake([a, b], 3);              // ready, ready, hands (any): synced
    const past = sideOf(a, b, 'past');
    const present = sideOf(a, b, 'present');
    past.clear();
    present.clear();
    intent(past, { t: 'hands', h: 4, m: 10 });
    const order = past.frames.map((f) => f.t).filter((t) => t === 'note' || t === 'state');
    expect(order).toEqual(['note', 'state']);
    expect(past.last('note')!.note).toEqual({ k: 'click' });
    expect(present.count('note')).toBe(0);
    expect(present.view()!.game!.clock.bFlap).toBe('open');
    // a wrong index code tells the text to the present only
    present.clear();
    past.clear();
    intent(present, { t: 'index', code: '0000' });
    expect(present.last('note')!.note).toMatchObject({ k: 'code_wrong' });
    expect(past.count('note')).toBe(0);
  });

  it('each seat\'s state hides the other time: nothing of the other side but counts, and pins only by choice', () => {
    const { a, b } = started();
    driveFake([a, b], 3);
    const past = sideOf(a, b, 'past');
    const present = sideOf(a, b, 'present');
    intent(present, { t: 'open', node: 'a_blueprint' });
    const theirs = JSON.stringify(past.view()!.game);
    expect(theirs).not.toContain(CASE.nodes.find((n) => n.id === 'a_blueprint')!.title);
    expect(past.view()!.game!.partner.opened).toBe(2);
    intent(present, { t: 'pin', node: 'a_blueprint', on: true });
    expect(past.view()!.game!.pins.map((p) => p.id)).toEqual(['a_blueprint']);
    expect(JSON.stringify(past.view()!.game)).not.toContain(esc(CASE.nodes.find((n) => n.id === 'a_blueprint')!.text));
  });

  it('plays the whole game over fake sockets to done, with the same result for both, then a rematch with the sides swapped', () => {
    const { clock, a, b } = started();
    const n = driveFake([a, b]);
    clock.t += 100;
    expect(n).toBeGreaterThan(40);
    const g = a.view()!.game!;
    expect(g.phase).toBe('done');
    expect(g.result!.score).toBe(100);
    expect(g.result!.stars).toBe(3);
    expect(b.view()!.game!.result).toEqual(g.result);
    const sideA = g.side;
    intent(a, { t: 'again', on: true });
    expect(a.view()!.game!.phase).toBe('done');
    expect(b.view()!.game!.again).toEqual([true, false]);
    intent(b, { t: 'again', on: true });
    const g2 = a.view()!.game!;
    expect(g2.phase).toBe('brief');
    expect(g2.side).not.toBe(sideA);
    expect(b.view()!.game!.side).toBe(sideA);
    expect(g2.opened).toEqual([]);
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
      '{"t":"intent","intent":{"t":"swap","x":1}}', '{"t":"intent","extra":1,"intent":{"t":"swap"}}',
      wrap({ t: 'ready' }), wrap({ t: 'ready', on: 'yes' }), wrap({ t: 'open' }), wrap({ t: 'open', node: 5 }), wrap({ t: 'open', node: '' }), wrap({ t: 'open', node: 'a b' }),
      wrap({ t: 'open', node: 'p_dial', x: 1 }), wrap({ t: 'hands' }), wrap({ t: 'hands', h: 3 }), wrap({ t: 'hands', h: 0, m: 0 }), wrap({ t: 'hands', h: 13, m: 0 }),
      wrap({ t: 'hands', h: 3, m: 60 }), wrap({ t: 'hands', h: 3, m: -5 }), wrap({ t: 'hands', h: 3.5, m: 0 }), wrap({ t: 'hands', h: '3', m: 0 }), wrap({ t: 'hands', h: 3, m: 0, x: 1 }),
      wrap({ t: 'rosette' }), wrap({ t: 'rosette', i: 4 }), wrap({ t: 'rosette', i: -1 }), wrap({ t: 'rosette', i: 1.5 }), wrap({ t: 'rosette', i: '1' }), wrap({ t: 'rosette', i: 1, x: 1 }),
      wrap({ t: 'stash' }), wrap({ t: 'stash', item: 5 }), wrap({ t: 'stash', item: 'a b' }), wrap({ t: 'stash', item: 'heart', x: 1 }),
      wrap({ t: 'lab', x: 1 }), wrap({ t: 'index' }), wrap({ t: 'index', code: 1408 }), wrap({ t: 'index', code: 'abcd' }), wrap({ t: 'index', code: '' }), wrap({ t: 'index', code: '123456789' }),
      wrap({ t: 'pin' }), wrap({ t: 'pin', node: 'p_dial' }), wrap({ t: 'pin', node: 'p_dial', on: 1 }), wrap({ t: 'mark', suspect: 'doctor', mark: 3 }), wrap({ t: 'mark', suspect: 'doctor' }),
      wrap({ t: 'mark', suspect: 'doctor', mark: '1' }), wrap({ t: 'hint', x: 1 }), wrap({ t: 'answer', q: 'who' }), wrap({ t: 'answer', option: 'doctor' }), wrap({ t: 'answer', q: 1, option: 2 }),
      wrap({ t: 'lock' }), wrap({ t: 'final' }), wrap({ t: 'patch', x: 1, y: 2 }),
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
      { t: 'swap' }, { t: 'ready', on: true }, { t: 'ready', on: false }, { t: 'open', node: 'p_dial' }, { t: 'hands', h: 1, m: 0 }, { t: 'hands', h: 12, m: 55 }, { t: 'hands', h: 4, m: 10 },
      { t: 'rosette', i: 0 }, { t: 'rosette', i: 3 }, { t: 'stash', item: 'heart' }, { t: 'stash', item: null }, { t: 'lab' }, { t: 'index', code: '1408' }, { t: 'index', code: '0000' },
      { t: 'pin', node: 'a_rx1', on: true }, { t: 'pin', node: 'a_rx1', on: false }, { t: 'mark', suspect: 'doctor', mark: 0 }, { t: 'mark', suspect: 'doctor', mark: 2 }, { t: 'hint' },
      { t: 'final', on: true }, { t: 'answer', q: 'who', option: 'doctor' }, { t: 'lock', on: false }, { t: 'again', on: true },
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
    expect(plausibleGame(CASE, g)).toBe(true);
    const mut = (f: (x: GameState) => void): GameState => {
      const c = JSON.parse(JSON.stringify(g)) as GameState;
      f(c);
      return c;
    };
    const bads: unknown[] = [
      null, 7, [], {}, mut((x) => { (x as unknown as { v: number }).v = 2; }), mut((x) => { (x as unknown as { phase: string }).phase = 'setup'; }),
      mut((x) => { x.caseId = 'another-case'; }),
      mut((x) => { x.sides = ['past', 'past']; }),
      mut((x) => { (x as unknown as { sides: unknown }).sides = ['past']; }),
      mut((x) => { (x as unknown as { opened: unknown }).opened = 'abc'; }),
      mut((x) => { (x as unknown as { opened: unknown }).opened = [{ id: 'nope', seq: 1 }]; }),
      mut((x) => { (x as unknown as { pins: unknown }).pins = [{ id: 'nope', seq: 1 }]; }),
      mut((x) => { (x as unknown as { hands: unknown }).hands = null; }),
      mut((x) => { (x as unknown as { rosettes: unknown }).rosettes = {}; }),
      mut((x) => { (x as unknown as { drawer: unknown }).drawer = 1; }),
      mut((x) => { (x as unknown as { hints: unknown }).hints = [{ milestone: 'nope', level: 1 }]; }),
    ];
    for (const b of bads) expect(plausibleGame(CASE, b), JSON.stringify(b)?.slice(0, 60)).toBe(false);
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
    const nodeIds = CASE.nodes.map((n) => n.id);
    const junk = (depth = 0): unknown => {
      const k = Math.floor(rng() * 9);
      if (k === 0) return null;
      if (k === 1) return Math.floor(rng() * 200) - 100;
      if (k === 2) return rng() < 0.5;
      if (k === 3) return 'x'.repeat(Math.floor(rng() * 40));
      if (k === 4) return rng() * 1e12;
      if (k === 5 && depth < 3) return Array.from({ length: Math.floor(rng() * 4) }, () => junk(depth + 1));
      if (k === 6 && depth < 3) return Object.fromEntries(Array.from({ length: Math.floor(rng() * 4) }, () => [pick(['t', 'on', 'node', 'i', 'h', 'm', 'item', 'code', 'name', 'token', 'intent', 'v']), junk(depth + 1)]));
      if (k === 7) return pick(['create', 'join', 'rejoin', 'intent', 'leave', 'pong', 'hello', 'open', 'hands', 'ready', 'again']);
      return undefined;
    };
    const randomIntent = (): unknown => {
      const t = pick(['ready', 'ready', 'swap', 'open', 'open', 'open', 'hands', 'hands', 'rosette', 'rosette', 'rosette', 'stash', 'lab', 'index', 'pin', 'mark', 'hint', 'final', 'answer', 'lock', 'again']);
      const on = rng() < 0.7;
      switch (t) {
        case 'swap': case 'lab': case 'hint': return { t };
        case 'ready': case 'final': case 'lock': case 'again': return { t, on };
        case 'open': return { t, node: pick(nodeIds) };
        case 'hands': return { t, h: 1 + Math.floor(rng() * 12), m: 5 * Math.floor(rng() * 12) };
        case 'rosette': return { t, i: Math.floor(rng() * 4) };
        case 'stash': return { t, item: pick(['heart', 'valer', 'mint', null]) };
        case 'index': return { t, code: pick(['1408', '2175', '2693', '1187', '0000', '1234']) };
        case 'pin': return { t, node: pick(nodeIds), on };
        case 'mark': return { t, suspect: pick(CASE.suspects.map((x) => x.id)), mark: Math.floor(rng() * 3) };
        default: { const q = pick(CASE.questions); return { t, q: q.id, option: pick(q.options).id }; }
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
        expect(plausibleGame(CASE, g)).toBe(true);
        for (const seat of [0, 1] as Seat[]) expect(() => viewFor(CASE, g, seat)).not.toThrow();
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
