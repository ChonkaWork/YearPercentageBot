// Reference tests of the engine (docs/PLAN.md 13.1). Extend, do not delete.
import { describe, expect, it } from 'vitest';
import { layoutOf, RULES } from '../content/rules.ts';
import { rng } from '../shared/rng.ts';
import { COLORS, type Board, type Color, type GameState, type Intent, type Seat } from '../shared/types.ts';
import { applyIntent, legalIntents, newGame, resultOf, tileCensus } from './engine.ts';
import { bonusOf, emptyBoard, floorPenalty, freeCols, legalShelves, previewPick, rowCompletable, scoreAt, sumCount, wallCol } from './rules.ts';
import { viewFor } from './view.ts';

const R = RULES;
const G: Color = 'green', O: Color = 'ochre', T: Color = 'terra', B: Color = 'cobalt', C: Color = 'cream';
const _ = null;

function conserved(s: GameState): void {
  const c = tileCensus(s);
  for (const k of COLORS) expect(c[k], `tiles of ${k}`).toBe(R.perColor);
}
/** Puts everything on the table back into the bag and deals exactly these trays (and this middle) from it. */
function rig(s: GameState, trays: Color[][], center: Color[] = []): GameState {
  const n: GameState = JSON.parse(JSON.stringify(s));
  for (const t of n.trays) n.bag.push(...t);
  for (const k of COLORS) { for (let i = 0; i < n.center[k]; i++) n.bag.push(k); n.center[k] = 0; }
  const take = (k: Color): Color => { const i = n.bag.indexOf(k); if (i < 0) throw new Error(`rig: no ${k} left`); n.bag.splice(i, 1); return k; };
  n.trays = trays.map((t) => t.map(take));
  while (n.trays.length < R.trays) n.trays.push([]);
  for (const k of center) { take(k); n.center[k] += 1; }
  conserved(n);
  return n;
}
function must(s: GameState, seat: Seat, intent: Intent): GameState {
  const r = applyIntent(R, s, seat, intent, 1000);
  if (!r.ok) throw new Error(`rejected: ${r.error} ${JSON.stringify(intent)}`);
  conserved(r.state);
  return r.state;
}
function err(s: GameState, seat: Seat, intent: Intent): string {
  const r = applyIntent(R, s, seat, intent, 1000);
  return r.ok ? 'ok' : r.error;
}
function wallOf(rows: (Color | null)[][]): (Color | null)[][] { return rows.map((r) => r.slice()); }
/** Moves tiles from the bag onto a board's wall and shelves, keeping the count right. */
function give(s: GameState, seat: Seat, set: { wall?: [number, number, Color][]; shelves?: [number, Color, number][]; score?: number }): GameState {
  const n: GameState = JSON.parse(JSON.stringify(s));
  const take = (k: Color): void => { const i = n.bag.indexOf(k); if (i < 0) throw new Error(`give: no ${k} left`); n.bag.splice(i, 1); };
  const b: Board = n.players[seat];
  for (const [r, c, k] of set.wall ?? []) { take(k); b.wall[r][c] = k; }
  for (const [i, k, cnt] of set.shelves ?? []) { for (let j = 0; j < cnt; j++) take(k); b.shelves[i] = { color: k, n: cnt }; }
  if (set.score !== undefined) b.score = set.score;
  conserved(n);
  return n;
}

describe('the stove layout', () => {
  it('has every kind once in each row, each column and each diagonal', () => {
    const L = R.layout;
    for (let i = 0; i < 5; i++) {
      expect(new Set(L[i]).size).toBe(5);
      expect(new Set(L.map((row) => row[i])).size).toBe(5);
    }
    expect(new Set(L.map((row, i) => row[i])).size).toBe(5);
    expect(new Set(L.map((row, i) => row[4 - i])).size).toBe(5);
  });
  it('is not the plain one-step shift, and equal kinds never touch, not even by a corner', () => {
    const L = R.layout;
    expect(L).not.toEqual(layoutOf(1));
    expect(L).not.toEqual(layoutOf(4));
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 5 && cc >= 0 && cc < 5) expect(L[rr][cc]).not.toBe(L[r][c]);
    }
  });
  it('is written out', () => {
    expect(R.layout).toEqual([
      [G, O, T, B, C],
      [T, B, C, G, O],
      [C, G, O, T, B],
      [O, T, B, C, G],
      [B, C, G, O, T],
    ]);
    expect(wallCol(R, 2, O)).toBe(2);          // the flower in the heart of the stove
  });
});

describe('scoring a tile (hand-checked)', () => {
  it('a lone tile is 1', () => {
    expect(scoreAt(wallOf([[_, _, _, _, _], [_, _, G, _, _], [_, _, _, _, _], [_, _, _, _, _], [_, _, _, _, _]]), 1, 2)).toEqual({ h: 1, v: 1, points: 1 });
  });
  it('joining a row of two is 3; a gap breaks the run', () => {
    const w = wallOf([[G, O, T, _, C], [_, _, _, _, _], [_, _, _, _, _], [_, _, _, _, _], [_, _, _, _, _]]);
    expect(scoreAt(w, 0, 2)).toEqual({ h: 3, v: 1, points: 3 });
    expect(scoreAt(w, 0, 4)).toEqual({ h: 1, v: 1, points: 1 });
  });
  it('one neighbour to the side and one above is 2 + 2', () => {
    const w = wallOf([[_, O, _, _, _], [T, B, _, _, _], [_, _, _, _, _], [_, _, _, _, _], [_, _, _, _, _]]);
    expect(scoreAt(w, 1, 1)).toEqual({ h: 2, v: 2, points: 4 });
  });
  it('the middle of a cross of five is 3 + 3; only a column is its length', () => {
    const w = wallOf([[_, _, T, _, _], [_, B, C, G, _], [_, _, O, _, _], [_, _, _, _, _], [_, _, B, _, _]]);
    expect(scoreAt(w, 1, 2)).toEqual({ h: 3, v: 3, points: 6 });
    expect(scoreAt(w, 3, 2)).toEqual({ h: 1, v: 5, points: 5 });
  });
  it('the last tile of a full row and a full column is 5 + 5', () => {
    const w = wallOf([[G, O, T, B, C], [_, _, C, _, _], [_, _, O, _, _], [_, _, B, _, _], [_, _, G, _, _]]);
    expect(scoreAt(w, 0, 2).points).toBe(10);
  });
  it('shard penalties add up 1, 1, 2, 2, 2, 3, 3', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9].map((n) => floorPenalty(R, n))).toEqual([0, 1, 2, 4, 6, 8, 11, 14, 14]);
  });
  it('end bonuses: 2 a row, 7 a column, 10 a kind', () => {
    const L = R.layout;
    expect(bonusOf(R, L.map((r) => r.slice()))).toEqual({ rows: 5, cols: 5, colors: 5, points: 95 });
    const w = L.map((r, i) => r.map((k, c) => (i === 0 || c === 0 || k === G ? k : null)));
    expect(bonusOf(R, w)).toEqual({ rows: 1, cols: 1, colors: 1, points: 19 });
  });
});

describe('setup', () => {
  it('deals five trays of four from a bag of a hundred', () => {
    const s = newGame(R, 7);
    expect(s.trays.length).toBe(5);
    expect(s.trays.every((t) => t.length === 4)).toBe(true);
    expect(s.bag.length).toBe(80);
    expect(sumCount(s.center)).toBe(0);
    expect(s.rooster).toBe('center');
    expect(s.round).toBe(1);
    expect(s.turn).toBe(s.first);
    conserved(s);
  });
  it('is decided by the seed', () => {
    expect(newGame(R, 7)).toEqual(newGame(R, 7));
    expect(newGame(R, 7).trays).not.toEqual(newGame(R, 8).trays);
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => newGame(R, seed).first));
    expect(firsts.size).toBe(2);
  });
});

describe('a pick', () => {
  const base = rig(newGame(R, 1, { first: 0 }), [[G, G, O, T], [B, B, B, C], [G, O, T, B], [C, C, C, C], [O, O, T, T]]);
  it('takes every tile of the kind, pushes the rest of the tray to the middle', () => {
    const s = must(base, 0, { t: 'pick', from: 0, color: G, to: 1 });
    expect(s.trays[0]).toEqual([]);
    expect(s.center).toEqual({ green: 0, ochre: 1, terra: 1, cobalt: 0, cream: 0 });
    expect(s.players[0].shelves[1]).toEqual({ color: G, n: 2 });
    expect(s.players[0].floor).toEqual([]);
    expect(s.turn).toBe(1);
    expect(s.log[s.log.length - 1]).toMatchObject({ k: 'pick', seat: 0, from: 0, color: G, n: 2, to: 1, placed: 2, broke: 0, spilled: 0, rooster: false, pushed: [O, T] });
  });
  it('breaks what does not fit', () => {
    const s = must(base, 0, { t: 'pick', from: 1, color: B, to: 0 });
    expect(s.players[0].shelves[0]).toEqual({ color: B, n: 1 });
    expect(s.players[0].floor).toEqual([B, B]);
  });
  it('may go straight to the shards', () => {
    const s = must(base, 0, { t: 'pick', from: 3, color: C, to: 'floor' });
    expect(s.players[0].floor).toEqual([C, C, C, C]);
    expect(s.players[0].shelves.every((x) => x.n === 0)).toBe(true);
  });
  it('the first pick from the middle brings the rooster, which takes the first free shard slot', () => {
    let s = must(base, 0, { t: 'pick', from: 0, color: G, to: 1 });       // middle: O T
    s = must(s, 1, { t: 'pick', from: 'center', color: O, to: 0 });
    expect(s.rooster).toBe(1);
    expect(s.players[1].floor).toEqual(['rooster']);
    expect(s.players[1].shelves[0]).toEqual({ color: O, n: 1 });
    expect(s.center.ochre).toBe(0);
    s = must(s, 0, { t: 'pick', from: 'center', color: T, to: 0 });       // the rooster is gone: nothing comes along
    expect(s.players[0].floor).toEqual([]);
  });
  it('the rooster lands before the tiles of the same pick', () => {
    let s = rig(newGame(R, 1, { first: 0 }), [[G, G, O, T]], [B, B, B]);
    s = must(s, 0, { t: 'pick', from: 'center', color: B, to: 0 });
    expect(s.players[0].floor).toEqual(['rooster', B, B]);
  });
  it('is refused with the right reason', () => {
    expect(err(base, 1, { t: 'pick', from: 0, color: G, to: 1 })).toBe('not_your_turn');
    expect(err(base, 0, { t: 'pick', from: 7, color: G, to: 1 })).toBe('no_source');
    expect(err(base, 0, { t: 'pick', from: 0, color: C, to: 1 })).toBe('no_tiles');
    expect(err(base, 0, { t: 'pick', from: 'center', color: G, to: 1 })).toBe('no_tiles');
    expect(err(base, 0, { t: 'pick', from: 0, color: G, to: 5 })).toBe('bad_target');
    expect(err(base, 0, { t: 'place', row: 0, col: 0 })).toBe('bad_phase');
    expect(err(base, 0, { t: 'again', on: true })).toBe('bad_phase');
    const held = give(base, 0, { shelves: [[1, O, 1], [0, T, 1]], wall: [[2, wallCol(R, 2, G), G]] });
    expect(err(held, 0, { t: 'pick', from: 0, color: G, to: 1 })).toBe('shelf_color');
    expect(err(held, 0, { t: 'pick', from: 0, color: T, to: 0 })).toBe('shelf_full');
    expect(err(held, 0, { t: 'pick', from: 0, color: G, to: 2 })).toBe('row_has');
    expect(legalShelves(R, held.players[0], G)).toEqual([3, 4]);
    expect(legalShelves(R, held.players[0], O)).toEqual([1, 2, 3, 4]);
  });
  it('tiles past the seventh shard slot go to the box free of charge', () => {
    let s = rig(newGame(R, 1, { first: 0 }), [[C, C, C, C], [B, B, B, B], [G, G, G, O]]);
    s = must(s, 0, { t: 'pick', from: 0, color: C, to: 'floor' });
    s = must(s, 1, { t: 'pick', from: 2, color: G, to: 2 });
    const before = s.box.cobalt;
    s = must(s, 0, { t: 'pick', from: 1, color: B, to: 'floor' });
    expect(s.players[0].floor).toEqual([C, C, C, C, B, B, B]);
    expect(s.box.cobalt).toBe(before + 1);
    expect(s.log[s.log.length - 1]).toMatchObject({ k: 'pick', broke: 3, spilled: 1 });
  });
  it('with all seven slots taken the rooster still names the next opener but costs nothing', () => {
    let s = rig(newGame(R, 1, { first: 0 }), [[C, C, C, C], [B, B, B, B], [G, G, G, O]]);
    s = must(s, 0, { t: 'pick', from: 0, color: C, to: 'floor' });
    s = must(s, 1, { t: 'pick', from: 2, color: G, to: 2 });               // middle: O
    s = must(s, 0, { t: 'pick', from: 1, color: B, to: 'floor' });         // 7 shards
    s = must(s, 1, { t: 'pick', from: 'center', color: O, to: 'floor' });  // the rooster goes to seat 1; the round ends
    expect(s.round).toBe(2);
    expect(s.first).toBe(1);
    const floors = s.log.filter((e) => e.k === 'floor');
    expect(floors.find((e) => e.seat === 0)).toMatchObject({ tiles: 7, rooster: false, penalty: 14, lost: 0, score: 0 });
    expect(floors.find((e) => e.seat === 1)).toMatchObject({ tiles: 1, rooster: true, penalty: 2 });
  });
});

describe('the end of a round', () => {
  it('sets one tile per full shelf, top to bottom, scores it, boxes the rest and keeps unfinished shelves', () => {
    let s = rig(newGame(R, 3, { first: 0 }), [[G, G, O, O], [T, T, T, C]]);
    s = give(s, 0, { wall: [[0, wallCol(R, 0, O), O]], shelves: [[2, B, 2]], score: 5 });
    s = must(s, 0, { t: 'pick', from: 0, color: G, to: 0 });               // 1 on the shelf, 1 broken; middle: O O
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 2 });               // full shelf of 3; middle: O O C
    s = must(s, 0, { t: 'pick', from: 'center', color: O, to: 1 });        // rooster + full shelf of 2
    const boxBefore = { ...s.box };
    s = must(s, 1, { t: 'pick', from: 'center', color: C, to: 4 });
    expect(s.round).toBe(2);
    const p0 = s.players[0], p1 = s.players[1];
    // seat 0: G at row 0 next to O (col 0 and 1): 2 points; O at row 1 col 4, alone: 1; shards: G + rooster = 2
    expect(p0.wall[0][wallCol(R, 0, G)]).toBe(G);
    expect(p0.wall[1][wallCol(R, 1, O)]).toBe(O);
    expect(p0.score).toBe(5 + 2 + 1 - 2);
    expect(p0.gained).toBe(3);
    expect(p0.lost).toBe(2);
    expect(p0.shelves[2]).toEqual({ color: B, n: 2 });                     // unfinished: stays
    expect(p0.shelves[0]).toEqual({ color: null, n: 0 });
    expect(p0.floor).toEqual([]);
    // seat 1: T at row 2: 1 point; the cream tile waits on shelf 4
    expect(p1.score).toBe(1);
    expect(p1.shelves[4]).toEqual({ color: C, n: 1 });
    // the box got: 1 ochre and 2 terra left over from full shelves, 1 broken green
    expect(s.box.ochre - boxBefore.ochre).toBe(1);
    expect(s.box.terra - boxBefore.terra).toBe(2);
    expect(s.box.green - boxBefore.green).toBe(1);
    expect(s.first).toBe(0);                                               // seat 0 held the rooster
    expect(s.turn).toBe(0);
    expect(s.rooster).toBe('center');
    expect(s.trays.every((t) => t.length === 4)).toBe(true);
    const kinds = s.log.filter((e) => e.round === 1).map((e) => e.k);
    expect(kinds).toEqual(['round', 'pick', 'pick', 'pick', 'pick', 'tile', 'tile', 'tile', 'floor']);
  });
  it('the score never goes below zero', () => {
    let s = rig(newGame(R, 3, { first: 0 }), [[G, G, G, G], [T, T, T, T]]);
    s = give(s, 0, { score: 3 });
    s = must(s, 0, { t: 'pick', from: 0, color: G, to: 'floor' });
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 3 });
    expect(s.players[0].score).toBe(0);
    expect(s.players[0].lost).toBe(3);
    expect(s.log.find((e) => e.k === 'floor')).toMatchObject({ penalty: 6, lost: 3, score: 0 });
  });
  it('when nobody took the rooster the same player opens again', () => {
    let s = rig(newGame(R, 3, { first: 1 }), [[G, G, G, G], [T, T, T, T]]);
    s = must(s, 1, { t: 'pick', from: 0, color: G, to: 3 });
    s = must(s, 0, { t: 'pick', from: 1, color: T, to: 3 });
    expect(s.round).toBe(2);
    expect(s.first).toBe(1);
  });
});

describe('the end of the game', () => {
  function lastRow(seed: number): GameState {
    // seat 0 has four tiles in row 0 and needs the cream one
    let s = rig(newGame(R, seed, { first: 0 }), [[C, C, O, O], [T, T, T, B]]);
    s = give(s, 0, { wall: [[0, 0, G], [0, 1, O], [0, 2, T], [0, 3, B]], score: 20 });
    return s;
  }
  it('a full horizontal row ends the game after the round, then the bonuses are added', () => {
    let s = lastRow(5);
    s = must(s, 0, { t: 'pick', from: 0, color: C, to: 0 });               // 1 on the shelf, 1 broken; middle: O O
    expect(s.lastRound).toBe(false);
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 2 });
    s = must(s, 0, { t: 'pick', from: 'center', color: O, to: 'floor' });  // rooster + 2 ochre
    s = must(s, 1, { t: 'pick', from: 'center', color: B, to: 0 });
    expect(s.phase).toBe('done');
    expect(s.lastRound).toBe(true);
    // seat 0: 20 + 5 (row of five) - (1 + 1 + 2 + 2 = 6 for C, rooster, O, O) + 2 (row bonus) = 21
    expect(s.players[0].score).toBe(21);
    // seat 1: cobalt at row 0 col 3: 1; terra at row 2 col 3: alone on its row, two rows down: 1 -> 2 points
    expect(s.players[1].score).toBe(2);
    const res = resultOf(R, s);
    expect(res.winner).toBe(0);
    expect(res.decidedBy).toBe('points');
    expect(res.rounds).toBe(1);
    expect(res.scores[0]).toMatchObject({ score: 21, gained: 5, lost: 6, tiles: 5, bonus: { rows: 1, cols: 0, colors: 0, points: 2 } });
    expect(s.log.filter((e) => e.k === 'last').length).toBe(1);
    expect(s.log.filter((e) => e.k === 'bonus').length).toBe(2);
    expect(viewFor(R, s, 1).result).toEqual(res);
    expect(legalIntents(R, s, 0)).toEqual([]);
  });
  it('equal points: more full rows wins; equal again: both win', () => {
    let s = lastRow(5);
    s = must(s, 0, { t: 'pick', from: 0, color: C, to: 0 });
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 2 });
    s = must(s, 0, { t: 'pick', from: 'center', color: O, to: 'floor' });
    s = must(s, 1, { t: 'pick', from: 'center', color: B, to: 0 });
    const tied: GameState = JSON.parse(JSON.stringify(s));
    tied.players[1].score = 21;
    expect(resultOf(R, tied)).toMatchObject({ winner: 0, decidedBy: 'rows' });
    for (let c = 0; c < 5; c++) tied.players[1].wall[4][c] = R.layout[4][c];
    expect(resultOf(R, tied)).toMatchObject({ winner: null, decidedBy: 'draw' });
  });
  it('a rematch needs both, deals anew, keeps the variant and lets the loser open', () => {
    let s = lastRow(5);
    s = must(s, 0, { t: 'pick', from: 0, color: C, to: 0 });
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 2 });
    s = must(s, 0, { t: 'pick', from: 'center', color: O, to: 'floor' });
    s = must(s, 1, { t: 'pick', from: 'center', color: B, to: 0 });
    s = must(s, 0, { t: 'again', on: true });
    expect(s.phase).toBe('done');
    expect(s.again).toEqual([true, false]);
    s = must(s, 1, { t: 'again', on: true });
    expect(s.phase).toBe('draft');
    expect(s.game).toBe(1);
    expect(s.first).toBe(1);
    expect(s.round).toBe(1);
    expect(s.players[0].score).toBe(0);
    expect(s.free).toBe(false);
  });
});

describe('the free stove', () => {
  it('asks for a column, refuses a taken one and a column that has the kind', () => {
    let s = rig(newGame(R, 9, { first: 0, free: true }), [[G, G, G, O], [T, T, T, T]]);
    s = give(s, 0, { wall: [[0, 0, G], [1, 2, O], [3, 1, T]] });
    s = must(s, 0, { t: 'pick', from: 0, color: G, to: 2 });
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 0 });
    s = must(s, 0, { t: 'pick', from: 'center', color: O, to: 0 });
    // seat 1: one full shelf (T, row 0). seat 0: O on row 0, then G on row 2.
    expect(s.phase).toBe('wall');
    const v = viewFor(R, s, 0);
    expect(v.toPlace[0]).toEqual({ row: 0, color: O, cols: [1, 3, 4] });   // col 0 is taken, col 2 has an ochre
    expect(v.toPlace[1]).toEqual({ row: 0, color: T, cols: [0, 1, 2, 3, 4] });   // an empty stove
    expect(freeCols(s.players[0], 0, O)).toEqual([1, 3, 4]);
    expect(err(s, 0, { t: 'place', row: 0, col: 0 })).toBe('bad_col');
    expect(err(s, 0, { t: 'place', row: 0, col: 2 })).toBe('bad_col');
    expect(err(s, 0, { t: 'place', row: 2, col: 1 })).toBe('no_place');
    expect(err(s, 0, { t: 'pick', from: 0, color: G, to: 2 })).toBe('bad_phase');
    s = must(s, 0, { t: 'place', row: 0, col: 1 });                        // next to G: 2 points
    expect(s.players[0].wall[0][1]).toBe(O);
    expect(s.players[0].score).toBe(2);
    expect(viewFor(R, s, 0).toPlace[0]).toEqual({ row: 2, color: G, cols: [1, 2, 3, 4] });
    s = must(s, 0, { t: 'place', row: 2, col: 2 });                        // under the ochre of row 1: 2 points
    expect(s.phase).toBe('wall');                                          // still waits for seat 1
    expect(s.players[0].score).toBe(4);
    s = must(s, 1, { t: 'place', row: 0, col: 4 });
    expect(s.round).toBe(2);
    expect(s.players[0].score).toBe(4 - 1);                                // the rooster
    expect(s.players[1].score).toBe(0);                                    // 1 for the tile, but three terra broke: -4
    expect(s.players[1].gained).toBe(1);
  });
  it('sets the tile by itself when only one column is left, and breaks the shelf when none is', () => {
    let s = rig(newGame(R, 9, { first: 0, free: true }), [[G, G, O, O], [T, T, T, T]]);
    // row 0: only column 4 is empty; ochre: every column of row 1 is taken or already holds an ochre
    s = give(s, 0, { wall: [[0, 0, B], [0, 1, C], [0, 2, T], [0, 3, O], [1, 3, G], [2, 0, O], [3, 1, O], [4, 2, O], [1, 4, T], [2, 4, T]], score: 10 });
    s = must(s, 0, { t: 'pick', from: 0, color: G, to: 0 });               // 1 on the shelf, 1 broken
    s = must(s, 1, { t: 'pick', from: 1, color: T, to: 4 });
    s = must(s, 0, { t: 'pick', from: 'center', color: O, to: 1 });        // rooster; full shelf of 2 that has nowhere to go
    const p = s.players[0];
    expect(p.wall[0][4]).toBe(G);
    expect(p.wall[1].filter((t) => t === O).length).toBe(0);
    const tile = s.log.find((e) => e.k === 'tile' && e.seat === 0);
    expect(tile).toMatchObject({ row: 0, col: 4, h: 5, v: 3, points: 8, auto: true });
    expect(s.log.find((e) => e.k === 'dump')).toMatchObject({ seat: 0, row: 1, color: O, n: 2, broke: 2, spilled: 0 });
    // shards: G, rooster, O, O = 1 + 1 + 2 + 2 = 6; 10 + 8 - 6 = 12, and the game ends (row 0 is full): + 2
    expect(s.phase).toBe('done');
    expect(p.score).toBe(14);
  });
});

describe('a free stove painted into a corner', () => {
  it('knows when a row cannot be completed', () => {
    const b = emptyBoard(R);
    expect(rowCompletable(b, 0)).toBe(true);
    b.wall[0] = [G, O, T, B, null];           // lacks cream
    expect(rowCompletable(b, 0)).toBe(true);
    b.wall[3][4] = C;                         // ...but the only empty column already holds a cream
    expect(rowCompletable(b, 0)).toBe(false);
    expect(rowCompletable(b, 1)).toBe(true);
    // row 1 lacks two kinds and has two cells; both cells refuse terra
    b.wall[1] = [null, null, G, O, B]; b.wall[2][0] = T; b.wall[4][1] = T;
    expect(rowCompletable(b, 1)).toBe(false);
  });
  it('ends the game when no row of either stove can be completed', () => {
    const s = playTo(56, true);
    expect(s.phase).toBe('done');
    expect(s.log.some((e) => e.k === 'stuck')).toBe(true);
    expect(s.log.filter((e) => e.k === 'bonus').length).toBe(2);
  });
});

function playTo(seed: number, free: boolean): GameState {
  let s = newGame(R, seed, { free });
  const rnd = rng(seed + 99);
  let guard = 0;
  while (s.phase !== 'done') {
    if (++guard > 5000) throw new Error('endless');
    const seat: Seat = s.phase === 'draft' ? s.turn : (legalIntents(R, s, 0).length > 0 ? 0 : 1);
    const legal = legalIntents(R, s, seat);
    s = must(s, seat, legal[Math.floor(rnd() * legal.length)]);
  }
  return s;
}

describe('whole games', () => {
  function playRandom(seed: number, free: boolean): GameState {
    let s = newGame(R, seed, { free });
    const rnd = rng(seed + 99);
    let guard = 0;
    while (s.phase !== 'done') {
      if (++guard > 2000) throw new Error('endless');
      const seat: Seat = s.phase === 'draft' ? s.turn : (legalIntents(R, s, 0).length > 0 ? 0 : 1);
      const legal = legalIntents(R, s, seat);
      expect(legal.length).toBeGreaterThan(0);
      expect(legalIntents(R, s, seat === 0 ? 1 : 0).length === 0 || s.phase === 'wall').toBe(true);
      const intent = legal[Math.floor(rnd() * legal.length)];
      const board = s.players[seat];
      const preview = intent.t === 'pick' ? previewPick(R, s, board, intent.from, intent.color, intent.to) : null;
      const before = s;
      s = must(s, seat, intent);
      expect(before).toEqual(JSON.parse(JSON.stringify(before)));          // the input is not touched (and stays JSON-clean)
      if (preview) {
        const e = s.log.find((x) => x.seq === before.seq + 1);
        expect(e).toMatchObject({ k: 'pick', n: preview.n, placed: preview.placed, broke: preview.broke, spilled: preview.spilled, rooster: preview.rooster });
      }
      for (const p of s.players) {
        expect(p.score).toBeGreaterThanOrEqual(0);
        expect(p.floor.length).toBeLessThanOrEqual(7);
        p.shelves.forEach((sh, i) => { expect(sh.n).toBeLessThanOrEqual(R.shelves[i]); expect(sh.n === 0).toBe(sh.color === null); });
        for (let i = 0; i < 5; i++) {
          expect(new Set(p.wall[i].filter(Boolean)).size).toBe(p.wall[i].filter(Boolean).length);
          const col = p.wall.map((r) => r[i]).filter(Boolean);
          expect(new Set(col).size).toBe(col.length);
          if (!s.free) p.wall[i].forEach((t, c) => { if (t) expect(t).toBe(R.layout[i][c]); });
        }
      }
    }
    return s;
  }
  it('100 tiles stay 100 tiles through random games on both stoves; every game ends; previews match the engine', () => {
    let refills = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (const free of [false, true]) {
        const s = playRandom(seed, free);
        const res = resultOf(R, s);
        const stuck = s.log.some((e) => e.k === 'stuck');
        expect(stuck || s.players.some((p) => p.wall.some((row) => row.every((t) => t !== null)))).toBe(true);
        if (!free) expect(stuck).toBe(false);
        expect(res.scores[0].score).toBe(res.scores[0].gained - res.scores[0].lost + res.scores[0].bonus.points);
        if (s.seq > 0 && s.round > 5) refills += 1;
      }
    }
    expect(refills).toBeGreaterThan(0);          // random play is slow enough to empty the bag: the box was poured back
  });
  it('a view never carries the order of the bag, the seed or the generator', () => {
    const s = newGame(R, 11);
    const v = viewFor(R, s, 0) as unknown as Record<string, unknown>;
    expect(v.seed).toBeUndefined();
    expect(v.rs).toBeUndefined();
    expect(Array.isArray(v.bag)).toBe(false);
    expect(v.bagLeft).toBe(80);
    expect(sumCount(viewFor(R, s, 0).bag)).toBe(80);
    const a = viewFor(R, s, 0), b = viewFor(R, s, 1);
    expect({ ...a, you: 0, yourTurn: false }).toEqual({ ...b, you: 0, yourTurn: false });
    expect(a.yourTurn).not.toBe(b.yourTurn);
  });
  it('legalIntents works on a view as on the state', () => {
    const s = newGame(R, 12);
    expect(legalIntents(R, viewFor(R, s, s.turn), s.turn)).toEqual(legalIntents(R, s, s.turn));
  });
});
