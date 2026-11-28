import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/shared/rng.ts';
import type { Game2State, Intent2 } from '../src/shared/types2.ts';
import type { RoomView, S2C } from '../src/shared/wire.ts';
import { cleanName, parseFrame, Rooms } from './rooms.ts';
import type { ServerRuleset } from './rulesets.ts';
import type { RoomStore, SavedRoom } from './store.ts';
import { parseSavedRoom } from './store.ts';
import { FakeClient, TEST_PAIRS } from './testkit.ts';

/** A tiny stand-in for the night engine (V1 lands in parallel): 2 rounds, then sealed, then over. */
interface Fake extends Game2State { marks: number[]; viewer?: number }
const fakeNight: ServerRuleset<Fake, Intent2> = {
  id: 'night',
  newGame: (o) => ({ v: 2, rules: 'night', seed: o.seed, round: 1, phase: 'place', marks: [0, 0], players: [{ done: false, ready: false }, { done: false, ready: false }] } as unknown as Fake),
  apply(g, seat, intent) {
    const s: Fake = JSON.parse(JSON.stringify(g));
    const p = s.players[seat] as unknown as { done: boolean; ready: boolean };
    if (intent.t === 'act' && s.phase === 'place' && !p.done) s.marks[seat] += 1;
    else if (intent.t === 'done' && s.phase === 'place' && !p.done) {
      p.done = true;
      if (s.players.every((x) => (x as unknown as { done: boolean }).done)) {
        for (const x of s.players) (x as unknown as { done: boolean }).done = false;
        if (s.round === 2) s.phase = 'sealed'; else s.round += 1;
      }
    } else if (intent.t === 'ready' && s.phase === 'sealed') {
      p.ready = true;
      if (s.players.every((x) => (x as unknown as { ready: boolean }).ready)) s.phase = 'over';
    } else return { ok: false, error: 'wrong_phase' };
    return { ok: true, state: s };
  },
  redact: (g, seat) => ({ ...g, marks: g.phase === 'place' ? g.marks.map((m, i) => (i === seat ? m : -1)) : g.marks, viewer: seat }),
  encode: (g) => JSON.stringify(g),
  decode: (t) => { try { const g = JSON.parse(t) as Fake; return g.v === 2 ? g : null; } catch { return null; } },
  isOver: (g) => g.phase === 'over',
  parseIntent: (x) => x as Intent2,
};

function setup(seed = 7, store: RoomStore | null = null) {
  const clock = { t: 1_000_000 };
  const rooms = new Rooms({ store, now: () => clock.t, random: mulberry32(seed), pairs: TEST_PAIRS, rulesets: { night: fakeNight } });
  return { rooms, clock };
}
function pair(rules?: 'night', seed = 7) {
  const s = setup(seed);
  const a = new FakeClient(s.rooms);
  a.send({ t: 'create', name: 'Аня', ...(rules ? { rules } : {}) });
  a.view();
  const b = new FakeClient(s.rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return { ...s, a, b };
}
const game2 = (c: FakeClient): Fake => c.view()?.game as unknown as Fake;
const send2 = (c: FakeClient, intent: Intent2): void => c.send({ t: 'intent2', intent });

describe('night rooms', () => {
  it('create with rules night makes a night room that starts when the second player joins', () => {
    const { a, b } = pair('night');
    expect(a.view()?.rules).toBe('night');
    expect(b.view()?.rules).toBe('night');
    expect(game2(a).v).toBe(2);
    expect(game2(b).v).toBe(2);
  });

  it('create without rules makes a pax room whose frames carry no rules key', () => {
    const { a, b, rooms } = pair();
    for (const c of [a, b]) {
      const v = c.view() as RoomView;
      expect(v.rules).toBeUndefined();
      expect(v.game?.v).toBe(1);
    }
    const raw: string[] = [];
    const c = rooms.connect((f) => raw.push(f), () => {});
    c.receive(JSON.stringify({ t: 'create', name: 'X' }));
    c.receive(JSON.stringify({ t: 'rematch' }));
    expect(raw.join('\n')).not.toContain('rules');
    expect(raw.join('\n')).not.toContain('night');
    expect(JSON.stringify(rooms.snapshot())).not.toContain('rules');
  });

  it('lists rules only on night rooms in the open-room list', () => {
    const { rooms } = setup();
    const n = new FakeClient(rooms);
    n.send({ t: 'create', name: 'Н', rules: 'night' });
    const p = new FakeClient(rooms);
    p.send({ t: 'create', name: 'П' });
    const watcher = new FakeClient(rooms);
    const open = (watcher.last('rooms') as Extract<S2C, { t: 'rooms' }>).open;
    expect(open).toHaveLength(2);
    const byName = Object.fromEntries(open.map((r) => [r.name, r]));
    expect(byName['Н'].rules).toBe('night');
    expect('rules' in byName['П']).toBe(false);
    expect(JSON.stringify(watcher.last('rooms'))).not.toContain('"rules":"pax"');
  });

  it('rejects intent2 in a pax room and intent in a night room, changing nothing', () => {
    const px = pair();
    const before = JSON.stringify(px.rooms.snapshot());
    px.a.send({ t: 'intent2', intent: { t: 'done' } });
    expect(px.a.lastRejected()).toBe('bad_intent');
    expect(JSON.stringify(px.rooms.snapshot()).replace(/"savedAt":\d+/g, '')).toBe(before.replace(/"savedAt":\d+/g, ''));
    const nt = pair('night');
    const rev = nt.a.view()?.rev;
    nt.a.send({ t: 'intent', intent: { t: 'done' } });
    expect(nt.a.lastRejected()).toBe('bad_intent');
    expect(nt.a.view()?.rev).toBe(rev);
    expect(game2(nt.a).marks).toEqual([0, -1]);
  });

  it('malformed intent2 frames are bad_frame', () => {
    expect(parseFrame(JSON.stringify({ t: 'intent2', intent: { t: 'act', action: { t: 'die' } } }))).toBeNull();
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'a', rules: 'bogus' }))).toEqual({ t: 'create', name: 'a' });
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'a', rules: 'night' }))).toEqual({ t: 'create', name: 'a', rules: 'night' });
  });

  it('plays a scripted game to over; each client receives its own redacted state', () => {
    const { a, b } = pair('night');
    send2(a, { t: 'act', action: { t: 'die', die: 0, kind: 'railS', cell: 2, rot: 0, flip: false } });
    expect(game2(a).marks).toEqual([1, -1]);
    expect(game2(b).marks).toEqual([-1, 0]);
    expect(game2(a).viewer).toBe(0);
    expect(game2(b).viewer).toBe(1);
    for (let r = 0; r < 2; r++) { send2(a, { t: 'done' }); send2(b, { t: 'done' }); }
    expect(game2(a).phase).toBe('sealed');
    send2(a, { t: 'ready' });
    expect(game2(a).phase).toBe('sealed');
    send2(b, { t: 'ready' });
    expect(game2(a).phase).toBe('over');
    expect(game2(b).phase).toBe('over');
  });

  it('rematch in a night room starts a new game with a different seed', () => {
    const { a, b } = pair('night');
    const seed0 = game2(a).seed;
    for (let r = 0; r < 2; r++) { send2(a, { t: 'done' }); send2(b, { t: 'done' }); }
    send2(a, { t: 'ready' }); send2(b, { t: 'ready' });
    a.send({ t: 'rematch' });
    expect(game2(a).phase).toBe('over');
    b.send({ t: 'rematch' });
    expect(game2(a).phase).toBe('place');
    expect(game2(a).seed).not.toBe(seed0);
    expect(a.view()?.rules).toBe('night');
    expect(a.view()?.gamesPlayed).toBe(1);
  });

  it('saves and restores a night room, and a pre-change pax file restores as pax', () => {
    const { a, rooms } = pair('night');
    send2(a, { t: 'act', action: { t: 'die', die: 0, kind: 'railS', cell: 2, rot: 0, flip: false } });
    const saved = rooms.snapshot();
    expect(saved[0].rules).toBe('night');
    const text = JSON.stringify(saved[0]);
    const store = { load: (): SavedRoom[] => [parseSavedRoom(JSON.parse(text)) as SavedRoom], save() {}, remove() {} } as unknown as RoomStore;
    const again = setup(7, store);
    const c = new FakeClient(again.rooms);
    c.send({ t: 'rejoin', code: saved[0].code, token: saved[0].seats[0]?.token });
    expect(c.view()?.rules).toBe('night');
    expect((c.view()?.game as unknown as Fake).marks).toEqual([1, -1]);

    const px = pair();
    const old = JSON.parse(JSON.stringify(px.rooms.snapshot()[0])) as Record<string, unknown>;
    delete old.rules;
    const pstore = { load: (): SavedRoom[] => [parseSavedRoom(old) as SavedRoom], save() {}, remove() {} } as unknown as RoomStore;
    const restored = setup(7, pstore);
    const d = new FakeClient(restored.rooms);
    d.send({ t: 'rejoin', code: old.code, token: (old.seats as { token: string }[])[1].token });
    expect(d.view()?.rules).toBeUndefined();
    expect(d.view()?.game?.v).toBe(1);
  });

  it('survives 20000 random frames including random intent2 bodies', () => {
    const { rooms } = setup(3);
    const rng = mulberry32(99);
    const clients = [new FakeClient(rooms), new FakeClient(rooms), new FakeClient(rooms)];
    const pick = <T,>(xs: T[]): T => xs[Math.floor(rng() * xs.length)];
    const junk = (): unknown => pick<unknown>([null, 1, -3, 'x', true, [], {}, 49, 'railS', 'kingsX', 'a'.repeat(300)]);
    const intent2 = (): unknown => pick([
      { t: 'done' }, { t: 'ready' }, { t: 'undo' }, { t: 'reset' }, { t: junk() },
      { t: 'act', action: { t: pick(['die', 'special', junk()]), die: pick([0, 1, 2, 3, 9, junk()]), kind: pick(['railS', 'stC', 'via', 'kingsX', 'zz', junk()]),
        cell: pick([0, 24, 48, 49, -1, junk()]), rot: pick([0, 3, 4, junk()]), flip: pick([true, false, junk()]) } },
    ]);
    for (let i = 0; i < 20000; i++) {
      const c = pick(clients);
      const t = pick(['create', 'join', 'rejoin', 'intent2', 'intent2', 'intent', 'rematch', 'leave', 'hello', 'zzz']);
      const frame: Record<string, unknown> = { t };
      if (t === 'create') { frame.name = pick(['a', 'Б', junk()]); frame.rules = pick(['night', 'pax', junk(), undefined]); }
      if (t === 'join') { frame.code = pick(['1111', junk(), cleanName('')]); frame.name = junk(); }
      if (t === 'rejoin') { frame.code = junk(); frame.token = junk(); }
      if (t === 'intent2') frame.intent = intent2();
      if (t === 'intent') frame.intent = junk();
      if (t === 'hello') frame.v = 1;
      if (rng() < 0.05) c.conn.receive(junk());
      else c.send(frame);
      if (i % 5000 === 0) rooms.tick();
    }
    expect(rooms.stats().sockets).toBe(3);
  });
});
