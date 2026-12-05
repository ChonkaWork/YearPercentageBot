import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { randomRound2 } from '../src/engine2/index.ts';
import { mulberry32 } from '../src/shared/rng.ts';
import type { Game2State } from '../src/shared/types2.ts';
import { parseFrame, Rooms } from './rooms.ts';
import { RoomStore, parseSavedRoom } from './store.ts';
import { FakeClient, TEST_PAIRS } from './testkit.ts';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

const game = (c: FakeClient): Game2State => c.view()?.game as unknown as Game2State;

const clock = { t: 1_000_000 };
function room(exp?: { rivers: boolean; lakes: boolean }, store: RoomStore | null = null) {
  const rooms = new Rooms({ store, now: () => clock.t, random: mulberry32(5), pairs: TEST_PAIRS });
  const a = new FakeClient(rooms);
  a.send({ t: 'create', name: 'Аня', rules: 'night', ...(exp ? { exp } : {}) });
  a.view();
  const b = new FakeClient(rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return { rooms, a, b };
}

describe('night rooms with expansions', () => {
  it('parses the create frame strictly: exp only as two booleans, and only when something is on', () => {
    const f = (exp: unknown) => parseFrame(JSON.stringify({ t: 'create', name: 'А', rules: 'night', exp }));
    expect(f({ rivers: true, lakes: false })).toEqual({ t: 'create', name: 'А', rules: 'night', exp: { rivers: true, lakes: false } });
    expect(f({ rivers: false, lakes: false })).toEqual({ t: 'create', name: 'А', rules: 'night' });
    expect(f({ rivers: 1, lakes: true })).toEqual({ t: 'create', name: 'А', rules: 'night' });
    expect(f('both')).toEqual({ t: 'create', name: 'А', rules: 'night' });
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'А' }))).toEqual({ t: 'create', name: 'А' });
  });

  it('plays the room with the creator\'s expansions: both players see them in the game, and a rematch keeps them', () => {
    const { a, b } = room({ rivers: true, lakes: true });
    for (const c of [a, b]) {
      expect(game(c).expansions).toEqual({ rivers: true, lakes: true });
      expect(game(c).dice.rivers).toHaveLength(2);
      expect(game(c).dice.lakes).toHaveLength(2);
    }
    const plain = room();
    expect(game(plain.a).expansions).toEqual({ rivers: false, lakes: false });
    expect(game(plain.a).dice.rivers).toBeUndefined();
    // a player joining cannot change the expansions: the frame has no field for it, and a pax room ignores a stray exp
    const pax = new Rooms({ store: null, random: mulberry32(6), pairs: TEST_PAIRS });
    const p = new FakeClient(pax);
    p.send({ t: 'create', name: 'Аня', exp: { rivers: true, lakes: true } });
    expect(p.view()?.rules).toBeUndefined();
  });

  it('a rematch is played with the same expansions, over six rounds', () => {
    const { a, b } = room({ rivers: true, lakes: true });
    for (let guard = 0; guard < 40 && game(a).phase !== 'over'; guard++) {
      for (const [c, seat] of [[a, 0], [b, 1]] as const) {
        clock.t += 5000;                           // the hub rate-limits a burst of frames
        for (const intent of randomRound2(game(c), seat)) c.send({ t: 'intent2', intent });
      }
    }
    expect(game(a).phase).toBe('over');
    expect(game(a).round).toBe(6);
    a.send({ t: 'rematch' });
    b.send({ t: 'rematch' });
    expect(game(a).phase).toBe('place');
    expect(game(a).round).toBe(1);
    expect(game(a).expansions).toEqual({ rivers: true, lakes: true });
    expect(game(b).dice.lakes).toHaveLength(2);
  });

  it('lists the expansions of an open room', () => {
    const rooms = new Rooms({ store: null, random: mulberry32(8), pairs: TEST_PAIRS });
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', rules: 'night', exp: { rivers: false, lakes: true } });
    a.view();
    const watcher = new FakeClient(rooms);
    const open = watcher.last('rooms')?.open ?? [];
    expect(open.find((r) => r.code === a.code)?.exp).toEqual({ rivers: false, lakes: true });
    const other = new FakeClient(rooms);
    other.send({ t: 'create', name: 'Боря', rules: 'night' });
    other.view();
    expect(watcher.last('rooms')?.open.find((r) => r.code === other.code)?.exp).toBeUndefined();
  });

  it('saves the expansions with the room and restores them (also from a file that has only the game)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'chuh-exp-'));
    dirs.push(dir);
    const store = new RoomStore(dir, { debounceMs: 0, log: () => {} });
    const { rooms, a } = room({ rivers: true, lakes: false }, store);
    store.flush();
    const saved = store.load();
    expect(saved).toHaveLength(1);
    expect(saved[0].exp).toEqual({ rivers: true, lakes: false });
    rooms.dispose?.();
    const again = new Rooms({ store, random: mulberry32(5), pairs: TEST_PAIRS });
    const c = new FakeClient(again);
    c.send({ t: 'rejoin', code: a.code, token: a.token });
    expect(game(c).expansions).toEqual({ rivers: true, lakes: false });
    // a file without the field (an older build) reads as both off; its game decides when it has one
    expect(parseSavedRoom({ ...saved[0], exp: undefined })?.exp).toBeUndefined();
    expect(parseSavedRoom({ ...saved[0], exp: { rivers: 'x', lakes: true } })?.exp).toBeUndefined();
  });
});
