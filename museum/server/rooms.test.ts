import { describe, expect, it } from 'vitest';
import { plausibleGame } from '../src/engine/plausible.ts';
import { legalIntents } from '../src/engine/rules.ts';
import { viewFor } from '../src/engine/view.ts';
import type { GameState, GameView, Intent, Seat } from '../src/shared/types.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS } from '../src/shared/wire.ts';
import { ABANDONED_MS, cleanName, parseFrame, parseIntent, Rooms } from './rooms.ts';
import { driveFake, FakeClient } from './testkit.ts';

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function setup(homeCode: string | null = null, seed = 7) {
  const clock = { t: 1_000_000 };
  const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(seed), homeCode, seed });
  return { rooms, clock, tick: () => { clock.t += 100; } };
}

/** A room with two seated clients, in the setup of the first night. */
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
const game = (c: FakeClient): GameView => c.view()!.game!;
/** Through setup and intro into the first turn. */
function intoPlay(a: FakeClient, b: FakeClient): void {
  for (const i of [{ t: 'ready', on: true }, { t: 'start' }] as Intent[]) for (const c of [a, b]) intent(c, i);
}
/** The one on turn and the other. */
const mover = (a: FakeClient, b: FakeClient): [FakeClient, FakeClient] => (game(a).turn === 0 ? [a, b] : [b, a]);

describe('create / join', () => {
  it('creates a room with a 4-letter code and a 24-hex token', () => {
    const { a } = started();
    expect(a.code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{4}$`));
    expect(a.token).toMatch(/^[0-9a-f]{24}$/);
    expect(a.seat).toBe(0);
  });

  it('a room with somebody in it stands before a room whose people have all gone, and the order follows the connections', () => {
    const { rooms } = setup();
    const old = new FakeClient(rooms);
    old.send({ t: 'create', name: 'Учора' });
    old.view();
    old.close();
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня' });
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
    expect(lobby.frames[0]).toEqual({ t: 'welcome', app: 'museum-hub', v: 1 });
    expect(lobby.last('rooms')?.open).toEqual([]);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня' });
    a.view();
    expect(lobby.last('rooms')?.open).toEqual([{ code: a.code, name: 'Аня', live: true }]);
    new FakeClient(rooms).send({ t: 'join', code: a.code.toLowerCase(), name: 'Б' });
    expect(lobby.last('rooms')?.open).toEqual([]);
  });

  it('a lobby room has no game; the second seat opens the setup and each seat gets its own `you`', () => {
    const s = setup();
    const a = new FakeClient(s.rooms);
    a.send({ t: 'create', name: 'Аня' });
    expect(a.view()!.game).toBeNull();
    const b = new FakeClient(s.rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    expect(b.view()).not.toBeNull();
    expect(b.seat).toBe(1);
    expect(a.view()!.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    expect(game(a)).toMatchObject({ phase: 'setup', you: 0 });
    expect(game(b)).toMatchObject({ phase: 'setup', you: 1 });
  });

  it('answers no_room, room_full and limit_reached', () => {
    const { rooms, a } = started();
    const c = new FakeClient(rooms);
    c.send({ t: 'join', code: 'ZZZZ', name: 'x' });
    expect(c.lastRejected()).toBe('no_room');
    c.send({ t: 'join', code: a.code, name: 'x' });
    expect(c.lastRejected()).toBe('room_full');
    const { rooms: r2 } = setup(null, 3);
    for (let i = 0; i < WIRE_LIMITS.rooms; i++) new FakeClient(r2).send({ t: 'create', name: `p${i}` });
    const extra = new FakeClient(r2);
    extra.send({ t: 'create', name: 'late' });
    expect(extra.lastRejected()).toBe('limit_reached');
    expect(r2.stats().rooms).toBe(WIRE_LIMITS.rooms);
  });

  it('cleans names', () => {
    expect(cleanName('  Аня\u0000\u0007\n ')).toBe('Аня');
    expect(cleanName('')).toBe('Гість');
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
    const off = new Rooms({ store: null, random: lcg(5), homeCode: null });
    const d = new FakeClient(off);
    d.send({ t: 'create', name: 'd' });
    d.view();
    expect(d.code).toMatch(/^[A-Z]{4}$/);
  });
});

describe('seats: leave, takeover, rejoin', () => {
  it('a disconnected seat can be taken over with a new token and the night stays', () => {
    const { rooms, a, b } = started();
    intoPlay(a, b);
    const before = game(a);
    const oldToken = b.token;
    b.close();
    const x = new FakeClient(rooms);
    x.send({ t: 'join', code: a.code, name: 'Нова' });
    expect(x.last('seated')).toMatchObject({ seat: 1 });
    expect(x.view()!.game).toMatchObject({ phase: 'play', you: 1, seq: before.seq });
    expect(x.token).not.toBe(oldToken);
    const y = new FakeClient(rooms);
    y.send({ t: 'rejoin', code: a.code, token: oldToken });
    expect(y.lastRejected()).toBe('bad_token');
  });

  it('leave frees the seat; a room with both seats free is deleted', () => {
    const { rooms, a, b } = started();
    const tokenB = b.token;
    b.send({ t: 'leave' });
    expect(a.view()!.seats[1]).toBeNull();
    const x = new FakeClient(rooms);
    x.send({ t: 'rejoin', code: a.code, token: tokenB });
    expect(x.lastRejected()).toBe('bad_token');
    a.send({ t: 'leave' });
    expect(rooms.stats().rooms).toBe(0);
  });

  it('rejoin replaces the old socket, keeps the seat, and both see each other again', () => {
    const { rooms, a, b } = started();
    const a2 = new FakeClient(rooms);
    a2.send({ t: 'rejoin', code: a.code.toLowerCase(), token: a.token });
    expect(a2.last('seated')).toMatchObject({ seat: 0, token: a.token });
    expect(a.killed).toBe(true);
    a.close();   // the old socket's late close must not mark the seat away
    expect(b.view()!.seats[0]).toEqual({ name: 'Аня', connected: true });
    b.close();
    expect(a2.view()!.seats[1]).toEqual({ name: 'Богдан', connected: false });
    const b2 = new FakeClient(rooms);
    b2.send({ t: 'rejoin', code: a.code, token: b.token });
    expect(a2.view()!.seats[1]!.connected).toBe(true);
    expect(b2.view()!.seats.map((s) => s?.connected)).toEqual([true, true]);
  });
});

describe('intents', () => {
  it('rejects intents outside a room and before there is a game', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    intent(x, { t: 'end' });
    expect(x.lastRejected()).toBe('not_in_room');
    x.send({ t: 'create', name: 'a' });
    intent(x, { t: 'end' });
    expect(x.lastRejected()).toBe('bad_phase');
  });

  it('answers with the engine error and changes nothing; an accepted one reaches both', () => {
    const { a, b, tick } = started();
    intoPlay(a, b);
    tick();
    const [mv, other] = mover(a, b);
    const rev = a.view()!.rev;
    intent(other, { t: 'end' });
    expect(other.lastRejected()).toBe('not_your_turn');
    intent(mv, { t: 'again' });
    expect(mv.lastRejected()).toBe('bad_phase');
    intent(mv, { t: 'buy', slot: 3 });
    expect(mv.lastRejected()).toBe('no_coins');
    expect(a.view()!.rev).toBe(rev);
    intent(mv, legalIntents(game(mv), mv.seat!)[0]);
    expect(a.view()!.rev).toBe(rev + 1);
    expect(b.view()!.rev).toBe(rev + 1);
  });

  it('both seats get the same picture apart from `you` and `yourTurn`, and never the seed, the generator or who sleeps', () => {
    const { rooms, a, b, tick } = started();
    let checked = 0;
    for (let n = 0; n < 60; n++) {
      driveFake([a, b], 1, tick);
      const strip = (g: GameView): object => ({ ...g, you: 0, yourTurn: false });
      expect(strip(game(a))).toEqual(strip(game(b)));
      for (const c of [a, b]) {
        const text = JSON.stringify(c.view());
        for (const secret of ['"seed"', '"rs"', '"queue"']) expect(text).not.toContain(secret);
      }
      checked++;
    }
    expect(checked).toBe(60);
    expect((rooms.snapshot()[0].game as GameState).phase).toBe('play');
  });

  it('plays a whole night to its result and goes on to the next setup', () => {
    const { a, b, tick } = started();
    intent(a, { t: 'level', level: 'easy' });
    expect(driveFake([a, b], Infinity, tick)).toBeGreaterThan(20);
    expect(game(a).phase).toBe('won');
    expect(game(b).last).toEqual(game(a).last);
    intent(b, { t: 'again' });
    expect(game(a)).toMatchObject({ phase: 'setup', setup: { night: 2 } });
    expect(game(a).last).not.toBeNull();   // the result stays through the next setup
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
    clock.t += 7100;
    rooms.tick();
    expect(x.killed).toBe(true);
    expect(y.killed).toBe(false);
  });

  it('drops a room in setup after 10 minutes away and a running night after 24 h', () => {
    const { rooms, clock, a, b } = started();
    a.close();
    b.close();
    clock.t += ABANDONED_MS + 1000;
    rooms.tick();
    expect(rooms.stats().rooms).toBe(0);
    const s = started();
    intoPlay(s.a, s.b);
    s.a.close();
    s.b.close();
    s.clock.t += 3 * 3600 * 1000;
    s.rooms.tick();
    expect(s.rooms.stats().rooms).toBe(1);
    s.clock.t += 22 * 3600 * 1000;
    s.rooms.tick();
    expect(s.rooms.stats().rooms).toBe(0);
  });

  it('rate limits: burst 40, 20/s, one warning per second', () => {
    const { rooms, clock } = setup();
    const x = new FakeClient(rooms);
    for (let i = 0; i < 100; i++) x.send({ t: 'pong' });
    expect(x.frames.filter((f) => f.t === 'rejected' && f.error === 'rate_limited').length).toBe(1);
    clock.t += 5000;
    x.send({ t: 'create', name: 'ok' });
    expect(x.last('seated')).toBeDefined();
  });
});

describe('frame validation', () => {
  it('rejects malformed frames with bad_frame', () => {
    const { rooms } = setup();
    const x = new FakeClient(rooms);
    const wrap = (i: unknown): string => JSON.stringify({ t: 'intent', intent: i });
    const bad: unknown[] = [
      'not json', '[]', 'null', '7', '{}', '{"t":"nope"}', '{"t":"create"}', '{"t":"create","name":5}', '{"t":"create","name":"a","extra":1}',
      '{"t":"join","code":1,"name":"x"}', '{"t":"rejoin","code":"ABCD"}', '{"t":"intent"}', '{"t":"leave","x":1}', '{"t":"hello"}',
      wrap({ t: 'nope' }), wrap({ t: 'night' }), wrap({ t: 'night', night: 0 }), wrap({ t: 'night', night: 7 }), wrap({ t: 'night', night: '1' }),
      wrap({ t: 'level', level: 'x' }), wrap({ t: 'keeper', who: 'kit' }), wrap({ t: 'ready' }), wrap({ t: 'ready', on: 1 }),
      wrap({ t: 'start', x: 1 }), wrap({ t: 'end', on: true }), wrap({ t: 'again', on: true }),
      wrap({ t: 'play', card: 1, pick: 0 }), wrap({ t: 'play', card: -1, pick: 0, hall: null }), wrap({ t: 'play', card: 10000, pick: 0, hall: null }),
      wrap({ t: 'play', card: 1.5, pick: 0, hall: null }), wrap({ t: 'play', card: 1, pick: 2, hall: null }), wrap({ t: 'play', card: 1, pick: 0, hall: 'roam' }),
      wrap({ t: 'toss', card: 1, pick: 0, hall: undefined }), wrap({ t: 'calm', at: 'attic' }), wrap({ t: 'take' }), wrap({ t: 'buy', slot: -1 }), wrap({ t: 'buy', slot: '0' }),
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
    x.send({ t: 'hello', v: 2 });
    expect(x.lastRejected()).toBe('bad_version');
    expect(x.killed).toBe(true);
  });

  it('accepts every well-formed frame and intent, edges included', () => {
    const intents: Intent[] = [
      { t: 'night', night: 1 }, { t: 'night', night: 6 }, { t: 'level', level: 'hard' }, { t: 'keeper', who: 'tymko' }, { t: 'ready', on: false }, { t: 'start' },
      { t: 'play', card: 0, pick: 1, hall: 'home' }, { t: 'play', card: 9999, pick: 0, hall: null }, { t: 'playAll' }, { t: 'calm', at: 'roam' }, { t: 'take', at: 'antiq' },
      { t: 'buy', slot: 3 }, { t: 'end' }, { t: 'toss', card: 4, pick: 0, hall: 'nature' }, { t: 'stop' }, { t: 'again' },
    ];
    for (const i of intents) expect(parseIntent(i)).toEqual(i);
    const ok = [
      { t: 'hello', v: 1 }, { t: 'create', name: 'x' }, { t: 'join', code: 'ABCD', name: 'x' }, { t: 'rejoin', code: 'ABCD', token: 'ab' },
      ...intents.map((i) => ({ t: 'intent', intent: i })), { t: 'leave' }, { t: 'pong' },
    ];
    for (const f of ok) expect(parseFrame(JSON.stringify(f))).toEqual(f);
  });
});

describe('fuzz', () => {
  it('survives random frames and legal moves and keeps every saved game valid', () => {
    const rng = lcg(2024);
    const clock = { t: 5_000_000 };
    const rooms = new Rooms({ store: null, now: () => clock.t, random: lcg(99) });
    const clients: FakeClient[] = [];
    const codes: string[] = ['AAAA'];
    const tokens: string[] = ['x'];
    const pick = <T,>(xs: T[]): T => xs[Math.floor(rng() * xs.length)];
    const check = (): void => {
      expect(rooms.stats().rooms).toBeLessThanOrEqual(WIRE_LIMITS.rooms);
      for (const r of rooms.snapshot()) {
        if (r.game === null) continue;
        expect(plausibleGame(r.game)).toBe(true);
        for (const seat of [0, 1] as Seat[]) expect(() => viewFor(r.game as GameState, seat)).not.toThrow();
      }
    };
    let sawPlay = false;
    for (let i = 0; i < 6000; i++) {
      clock.t += Math.floor(rng() * 120);
      if (clients.length < 3 || (clients.length < 8 && rng() < 0.005)) clients.push(new FakeClient(rooms));
      const c = pick(clients);
      const r = rng();
      const g = c.view()?.game;
      if (r < 0.004) {
        c.close();
        clients.splice(clients.indexOf(c), 1);
      } else if (r < 0.02) rooms.tick();
      else if (r < 0.05) c.conn.receive(pick(['{', 'null', '{"t":"intent","intent":{"t":"buy","slot":99}}', '{"t":"nope"}']));
      else if (r < 0.09) c.send({ t: 'create', name: pick(['a', 'b', '']) });
      else if (r < 0.2) c.send({ t: 'join', code: pick(codes), name: 'j' });
      else if (r < 0.23) c.send({ t: 'rejoin', code: pick(codes), token: pick(tokens) });
      else if (r < 0.235) c.send({ t: 'leave' });
      else if (g) {
        const legal = legalIntents(g, g.you).filter((x) => x.t !== 'stop' || rng() < 0.05);
        if (legal.length > 0) intent(c, pick(legal));
      }
      for (const cl of clients) {
        if (cl.view()?.game?.phase === 'play') sawPlay = true;
        if (cl.frames.length > 100) cl.frames = cl.frames.slice(-10);
        if (cl.code && !codes.includes(cl.code)) codes.push(cl.code);
        if (cl.token && !tokens.includes(cl.token)) tokens.push(cl.token);
      }
      if (i % 500 === 499) check();
    }
    check();
    expect(sawPlay).toBe(true);
  });
});
