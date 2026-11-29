import { describe, expect, it } from 'vitest';
import { tileOf, TILES } from '../content/tiles';
import { RULES } from '../shared/constants';
import type { GameState, Intent, Seat } from '../shared/types';
import { applyIntent, newGame, rematchOf, turnOf } from './engine';
import { gridOf, legalPlacements } from './land';
import { botStep, playOut, started } from './testutil';

const ok = (s: GameState, seat: Seat, i: Intent, now = 2000): GameState => {
  const r = applyIntent(s, seat, i, now);
  if (!r.ok) throw new Error(`refused: ${r.error}`);
  return r.state;
};
const err = (s: GameState, seat: Seat, i: Intent): string => {
  const r = applyIntent(s, seat, i, 2000);
  return r.ok ? 'ok' : r.error;
};

/** The first legal move of the seat on turn for the tile in slot `slot`. */
function placeSlot(s: GameState, slot: number): Intent {
  const seat = turnOf(s)!;
  const tile = tileOf(s.row[slot].tile);
  const p = legalPlacements(gridOf(s.lands[seat], tileOf), tile, RULES.size)[0];
  return p ? { t: 'place', tile: tile.id, x: p.x, y: p.y, dir: p.dir } : { t: 'drown', tile: tile.id };
}

describe('newGame', () => {
  it('deals 32 of 40 tiles, rows sorted by value, 8 unseen', () => {
    const s = newGame({ seed: 5 });
    expect(s.phase).toBe('setup');
    expect(s.round).toBe(0);
    const all = [...s.row.map((r) => r.tile), ...s.nextRow, ...s.deck];
    expect(all).toHaveLength(32);
    expect(new Set(all).size).toBe(32);
    expect(40 - all.length).toBe(8);
    expect(s.row).toHaveLength(4);
    expect(s.nextRow).toHaveLength(4);
    expect(s.deck).toHaveLength(24);
    const vals = (ids: string[]): number[] => ids.map((id) => tileOf(id).value);
    expect(vals(s.row.map((r) => r.tile))).toEqual(vals(s.row.map((r) => r.tile)).sort((a, b) => a - b));
    expect(vals(s.nextRow)).toEqual(vals(s.nextRow).sort((a, b) => a - b));
    expect(s.row.every((r) => r.by === null)).toBe(true);
    expect(all.every((id) => TILES.some((t) => t.id === id))).toBe(true);
  });

  it('is deterministic per seed and differs across seeds', () => {
    expect(newGame({ seed: 9 })).toEqual(newGame({ seed: 9 }));
    expect(newGame({ seed: 9 }).deck).not.toEqual(newGame({ seed: 10 }).deck);
  });

  it('chooses first from the seed unless given, and uses the snake order of round 1', () => {
    const seen = new Set<Seat>();
    for (let seed = 1; seed < 40; seed++) seen.add(newGame({ seed }).first);
    expect(seen.size).toBe(2);
    const a = newGame({ seed: 3, first: 1 });
    expect(a.first).toBe(1);
    expect(a.order).toEqual([1, 0, 0, 1]);
    expect(newGame({ seed: 3, first: 0 }).order).toEqual([0, 1, 1, 0]);
  });
});

describe('setup intents', () => {
  it('options clear both ready flags; both ready starts the game', () => {
    let s = newGame({ seed: 1 });
    s = ok(s, 0, { t: 'ready', on: true });
    expect(s.ready).toEqual([true, false]);
    s = ok(s, 1, { t: 'options', bonuses: false });
    expect(s.options.bonuses).toBe(false);
    expect(s.ready).toEqual([false, false]);
    s = ok(s, 0, { t: 'ready', on: true });
    s = ok(s, 0, { t: 'ready', on: false });
    expect(s.ready).toEqual([false, false]);
    s = ok(s, 0, { t: 'ready', on: true }, 777);
    s = ok(s, 1, { t: 'ready', on: true }, 888);
    expect(s.phase).toBe('play');
    expect(s.round).toBe(1);
    expect(s.pick).toBe(0);
    expect(s.startedAt).toBe(888);
    expect(turnOf(s)).toBe(s.first);
  });
  it('rejects intents outside their phase', () => {
    const setup = newGame({ seed: 1 });
    const play = started(1);
    expect(err(setup, 0, { t: 'again', on: true })).toBe('bad_phase');
    expect(err(setup, 0, { t: 'place', tile: setup.row[0].tile, x: 1, y: 0, dir: 0 })).toBe('bad_phase');
    expect(err(setup, 0, { t: 'drown', tile: setup.row[0].tile })).toBe('bad_phase');
    expect(err(play, 0, { t: 'ready', on: true })).toBe('bad_phase');
    expect(err(play, 0, { t: 'options', bonuses: false })).toBe('bad_phase');
    expect(err(play, 0, { t: 'again', on: true })).toBe('bad_phase');
    expect(err(setup, 0, { t: 'bogus' } as unknown as Intent)).toBe('bad_phase');
  });
});

describe('play intents', () => {
  const s0 = started(11, { first: 0 });
  const seat = turnOf(s0)!;

  it('checks the turn first', () => {
    expect(err(s0, (1 - seat) as Seat, placeSlot(s0, 0))).toBe('not_your_turn');
  });
  it('rejects a tile that is not in the row', () => {
    const missing = TILES.find((t) => !s0.row.some((r) => r.tile === t.id))!.id;
    expect(err(s0, seat, { t: 'place', tile: missing, x: 1, y: 0, dir: 0 })).toBe('no_tile');
    expect(err(s0, seat, { t: 'drown', tile: missing })).toBe('no_tile');
  });
  it('rejects a taken tile', () => {
    const s1 = ok(s0, seat, placeSlot(s0, 0));
    const taken = s0.row[0].tile;
    expect(err(s1, turnOf(s1)!, { t: 'place', tile: taken, x: 1, y: 0, dir: 0 })).toBe('no_tile');
  });
  it('rejects illegal and malformed spots', () => {
    const tile = s0.row[0].tile;
    expect(err(s0, seat, { t: 'place', tile, x: 0, y: 0, dir: 0 })).toBe('illegal_spot');         // the hut
    expect(err(s0, seat, { t: 'place', tile, x: 5, y: 5, dir: 0 })).toBe('illegal_spot');         // no contact
    expect(err(s0, seat, { t: 'place', tile, x: 1.5, y: 0, dir: 0 })).toBe('illegal_spot');
    expect(err(s0, seat, { t: 'place', tile, x: 99, y: 0, dir: 0 })).toBe('illegal_spot');
    expect(err(s0, seat, { t: 'place', tile, x: 1, y: 0, dir: 4 as 0 })).toBe('illegal_spot');
    expect(err(s0, seat, { t: 'place', tile, x: NaN, y: 0, dir: 0 })).toBe('illegal_spot');
  });
  it('refuses to drown a placeable tile', () => {
    expect(err(s0, seat, { t: 'drown', tile: s0.row[0].tile })).toBe('can_place');
  });
  it('place appends to the land, marks the slot, records last and bumps seq', () => {
    const intent = placeSlot(s0, 2);
    if (intent.t !== 'place') throw new Error('expected a placeable tile');
    const s1 = ok(s0, seat, intent);
    expect(s1.lands[seat]).toEqual([{ tile: intent.tile, x: intent.x, y: intent.y, dir: intent.dir, round: 1 }]);
    expect(s1.row[2].by).toBe(seat);
    expect(s1.pick).toBe(1);
    expect(s1.seq).toBe(s0.seq + 1);
    expect(s1.last).toEqual({ seq: s1.seq, seat, tile: intent.tile, slot: 2, placed: { x: intent.x, y: intent.y, dir: intent.dir } });
  });
  it('never mutates its input', () => {
    const before = JSON.stringify(s0);
    ok(s0, seat, placeSlot(s0, 1));
    err(s0, seat, { t: 'drown', tile: s0.row[0].tile });
    expect(JSON.stringify(s0)).toBe(before);
  });
  it('accepts drown when no legal spot exists, and claims the slot', () => {
    // Play random games until some drown happens; then check its effects.
    let found = false;
    for (let seed = 1; seed < 60 && !found; seed++) {
      let s = started(seed);
      while (s.phase === 'play' && !found) {
        const t = turnOf(s)!;
        const slot = s.row.findIndex((r) => r.by === null);
        const intent = placeSlot(s, slot);
        if (intent.t === 'drown') {
          const n = ok(s, t, intent);
          expect(n.drowned[t]).toEqual([intent.tile]);
          expect(n.lands[t]).toHaveLength(s.lands[t].length);
          expect(n.row[slot].by).toBe(t);
          expect(n.last?.placed).toBeNull();
          found = true;
        } else s = ok(s, t, intent);
      }
    }
    expect(found).toBe(true);
  });
});

describe('rounds', () => {
  it('next order comes from the row owners left to right; the next row becomes the row', () => {
    let s = started(21, { first: 0 });
    const nextRow = s.nextRow.slice();
    for (let k = 0; k < 4; k++) s = ok(s, turnOf(s)!, placeSlot(s, s.row.findIndex((r) => r.by === null)));
    expect(s.round).toBe(2);
    expect(s.pick).toBe(0);
    expect(s.order).toEqual([0, 1, 1, 0]);                 // slots taken left to right by 0, 1, 1, 0
    expect(s.row.map((r) => r.tile)).toEqual(nextRow);
    expect(s.row.every((r) => r.by === null)).toBe(true);
    expect(s.nextRow).toHaveLength(4);
    expect(s.deck).toHaveLength(20);
  });
  it('one seat can hold two picks in a row', () => {
    let s = started(22, { first: 0 });
    // order [0,1,1,0]: seat 0 takes slots 1 and 2... make seat 0 take slots 0,1 -> order [0,0,...]
    const take = (slot: number): void => { s = ok(s, turnOf(s)!, placeSlot(s, slot)); };
    take(3); take(0); take(1); take(2);                    // seat0:slot3, seat1:slot0, seat1:slot1, seat0:slot2
    expect(s.order).toEqual([1, 1, 0, 0]);
    expect(s.order.filter((x) => x === 0)).toHaveLength(2);
  });
  it('the last round has an empty nextRow and the game ends after pick 32', () => {
    let s = started(23);
    let picks = 0;
    while (s.phase === 'play') {
      if (s.round === 8) expect(s.nextRow).toEqual([]);
      s = botStep(s, ['toad', 'toad'], 9000 + picks);
      picks++;
    }
    expect(picks).toBe(32);
    expect(s.phase).toBe('done');
    expect(s.round).toBe(8);
    expect(s.finishedAt).toBeGreaterThan(0);
    expect(turnOf(s)).toBeNull();
    expect(s.lands[0].length + s.drowned[0].length).toBe(16);
    expect(s.lands[1].length + s.drowned[1].length).toBe(16);
  });
  it('each seat appears twice in every order', () => {
    let s = started(24);
    while (s.phase === 'play') {
      expect(s.order.filter((x) => x === 0)).toHaveLength(2);
      expect(s.order.filter((x) => x === 1)).toHaveLength(2);
      s = botStep(s, ['crone', 'toad'], 3000);
    }
  });
});

describe('rematch', () => {
  it('flips first, keeps options, bumps game', () => {
    const done = playOut(started(31, { first: 0, bonuses: false }), ['toad', 'toad']);
    const a = ok(ok(done, 0, { t: 'again', on: true }), 1, { t: 'again', on: true });
    expect(a.phase).toBe('done');
    expect(a.again).toEqual([true, true]);
    const next = rematchOf(a, 99);
    expect(next.phase).toBe('setup');
    expect(next.game).toBe(2);
    expect(next.first).toBe(1);
    expect(next.options.bonuses).toBe(false);
    expect(next.seed).toBe(99);
    expect(next.again).toEqual([false, false]);
    expect(next.lands).toEqual([[], []]);
  });
});
