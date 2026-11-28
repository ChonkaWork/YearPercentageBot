// Test helpers for the engine2 tests (and `randomRound2`, re-exported from random.ts). Imports vitest: never import this
// file from production code (use `randomRound2` from the index).
import { afterAll, beforeAll } from 'vitest';
import type { Dir, Rot, Seat } from '../shared/types';
import type { Game2State, Kind2, Layout2, Net, PlaceId2, Placed2, Player2, QuestId } from '../shared/types2';
import { dirBetween } from './board';
import { canonOrient, exitsOf2, orientsOf } from './pieces';
import { applyTuning2, TUNING2 } from './tuning';
import { fixtureLayout, PLACE_NET } from './layout';
import { newGame2 } from './game';

export { randomRound2 } from './random';

/** The engine tests state the rules with the numbers of PLAN-V2 4.2; run them on those numbers whatever V4 tuned. */
export function usePlanDefaults2(): void {
  let saved = '';
  beforeAll(() => {
    saved = JSON.stringify(TUNING2);
    applyTuning2({
      NET_SCALE: [0, 0, 2, 5, 8, 12, 16, 21, 27, 33, 40], LINE_POINT: 1, RIBBON: 3, RIBBON_TIE: 1, RIBBON_MIN: 4,
      CASTLE_CELL: 1, CASTLE_FULL: 2, QUEST_FIRST: 6, QUEST_SECOND: 3,
      QUEST_N: { fiveStops: 5, threeTransfers: 3, tidyPieces: 12, longBoth: 6 }, LOOSE2: 1,
      SPECIALS_PER_ROUND: 1, SPECIALS_PER_GAME: 3,
      RAIL_WEIGHTS: { railS: 3, railC: 3, railT: 2 }, ROAD_WEIGHTS: { roadS: 3, roadC: 3, roadT: 2 },
      FREE_WEIGHTS: { S: 3, C: 3, T: 2 }, MAGIC2_WEIGHTS: { stS: 3, stC: 3, via: 2, owl: 1, wand: 1 },
    });
  });
  afterAll(() => { applyTuning2(JSON.parse(saved)); });
}

/** `[kind, cell, rot, flip?, round?]` -> canonical placed piece. */
export type PieceSpec = [Kind2, number, Rot] | [Kind2, number, Rot, boolean] | [Kind2, number, Rot, boolean, number];
export function piecesOf(specs: PieceSpec[]): Placed2[] {
  return specs.map(([kind, cell, rot, flip = false, round = 1]) => {
    const c = canonOrient(kind, rot, flip);
    return { cell, kind, rot: c.rot, flip: c.flip, round };
  });
}

/** A game on the fixture layout with the given boards, for scoring and quest tests. */
export function gameWith(boards: [Placed2[], Placed2[]], o: { layout?: Layout2; quests?: [QuestId, QuestId, QuestId];
  questsDone?: [Player2['questsDone'], Player2['questsDone']]; seed?: number } = {}): Game2State {
  const g = newGame2({ seed: o.seed ?? 1, layout: o.layout ?? fixtureLayout(), quests: o.quests ?? ['express', 'fiveStops', 'heart'] });
  const players = g.players.map((p, i) => ({ ...p, pieces: boards[i], questsDone: o.questsDone?.[i] ?? {} })) as [Player2, Player2];
  return { ...g, players };
}

export const dirName = (d: Dir): string => 'NESW'[d];
export const seats: Seat[] = [0, 1];

export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}

/** Fixture layout with some slots re-assigned to other places of the same net (for named-exit quests). */
export function layoutWith(places: Record<number, PlaceId2>, base: Layout2 = fixtureLayout()): Layout2 {
  return { exits: base.exits.map((e, s) => (places[s] ? { ...e, place: places[s], net: PLACE_NET[places[s]] } : e)) };
}

/** A single-group piece whose exits are exactly `exits` (search over the eight basic and transfer kinds). */
export function pieceFor(cell: number, exits: Partial<Record<Dir, Net>>, round = 1): Placed2 {
  const want = Object.entries(exits).map(([d, n]) => `${d}${n}`).sort().join(',');
  for (const kind of ['railS', 'railC', 'railT', 'roadS', 'roadC', 'roadT', 'stS', 'stC'] as Kind2[]) {
    for (const o of orientsOf(kind)) {
      const g = exitsOf2(kind, o.rot, o.flip);
      if (g.length === 1 && g[0].map((e) => `${e.dir}${e.net}`).sort().join(',') === want) return { cell, kind, rot: o.rot, flip: o.flip, round };
    }
  }
  throw new Error(`no piece for ${want}`);
}

/** The 24 border cells, clockwise from the north-west corner. */
export const RING: number[] = [0, 1, 2, 3, 4, 5, 6, 13, 20, 27, 34, 41, 48, 47, 46, 45, 44, 43, 42, 35, 28, 21, 14, 7];

/**
 * A closed loop of 24 pieces round the border that joins all ten exits of `layout` in one network: a transfer
 * (`stS`) sits between every two neighbouring exits of different nets.
 */
export function ringPieces(layout: Layout2 = fixtureLayout()): Placed2[] {
  const n = RING.length;
  const idx = (cell: number): number => RING.indexOf(cell);
  const sorted = layout.exits.slice().sort((a, b) => idx(a.cell) - idx(b.cell));
  const edgeNet: Net[] = new Array(n).fill('rail');
  for (let k = 0; k < sorted.length; k++) {
    const a = sorted[k], b = sorted[(k + 1) % sorted.length];
    const ia = idx(a.cell);
    let ib = idx(b.cell);
    if (ib <= ia) ib += n;
    const mid = a.net === b.net ? ib : ia + Math.ceil((ib - ia) / 2);
    for (let e = ia; e < ib; e++) edgeNet[e % n] = e < mid ? a.net : b.net;
  }
  return RING.map((cell, i) => {
    const exits: Partial<Record<Dir, Net>> = {};
    exits[dirBetween(cell, RING[(i + 1) % n]) as Dir] = edgeNet[i];
    exits[dirBetween(cell, RING[(i + n - 1) % n]) as Dir] = edgeNet[(i + n - 1) % n];
    for (const e of layout.exits) if (e.cell === cell) exits[e.side] = e.net;
    return pieceFor(cell, exits);
  });
}

/** The part of the ring from the exit of slot `from` to the exit of slot `from + k - 1` (mod 10): a network of `k` exits. */
export function ringArc(from: number, k: number, layout: Layout2 = fixtureLayout()): Placed2[] {
  const all = ringPieces(layout);
  const a = RING.indexOf(layout.exits[from].cell), b = RING.indexOf(layout.exits[(from + k - 1) % 10].cell);
  const out: Placed2[] = [];
  for (let i = a; ; i = (i + 1) % RING.length) {
    out.push(all[i]);
    if (i === b) break;
  }
  return out;
}

/** Horizontal or vertical straight line of one net starting at `cell`. */
export function lineOf(net: Net, cell: number, len: number, horizontal: boolean): Placed2[] {
  const step = horizontal ? 1 : 7;
  return Array.from({ length: len }, (_, i) => piecesOf([[net === 'rail' ? 'railS' : 'roadS', cell + i * step, horizontal ? 1 : 0]])[0]);
}

/** Closed square loop of 12 rail pieces (corners at 8, 11, 32, 29): no loose end, one cycle, no exit. */
export function squareLoop(): Placed2[] {
  return piecesOf([['railC', 8, 1], ['railS', 9, 1], ['railS', 10, 1], ['railC', 11, 2], ['railS', 18, 0], ['railS', 25, 0],
    ['railC', 32, 3], ['railS', 31, 1], ['railS', 30, 1], ['railC', 29, 0], ['railS', 22, 0], ['railS', 15, 0]]);
}

/** Rail serpentine from the west exit (slot 7) through all nine castle cells; `center` replaces the piece on cell 24. */
export function serpentine(center: Kind2 = 'railS', rot: Rot = 1): Placed2[] {
  return piecesOf([['railS', 35, 1], ['railC', 36, 3], ['railC', 29, 1], ['railS', 30, 1], ['railS', 31, 1], ['railC', 32, 3],
    ['railC', 25, 2], [center, 24, rot], ['railC', 23, 0], ['railC', 16, 1], ['railS', 17, 1], ['railS', 18, 1]]);
}

/** Rail line from slot 7 (cell 35) east and down to slot 5 (cell 46): a network of two rail exits. */
export function railTwo(): Placed2[] {
  return piecesOf([['railS', 35, 1], ['railS', 36, 1], ['railS', 37, 1], ['railS', 38, 1], ['railC', 39, 2], ['railS', 46, 0]]);
}
/** Rail exit slot 7 and road exit slot 8 joined by the transfer `stS` on cell 28. */
export function transferTwo(): Placed2[] {
  return piecesOf([['railC', 35, 3], ['stS', 28, 2], ['roadC', 21, 2]]);
}
/** `kingsX` on cell 35 joining slot 7 (rail), slot 8 (road, north arm) and slot 5 (rail, east arm). */
export function kingsThree(): Placed2[] {
  return piecesOf([['kingsX', 35, 0], ['roadS', 28, 0], ['roadC', 21, 2], ['railS', 36, 1], ['railS', 37, 1], ['railS', 38, 1],
    ['railC', 39, 2], ['railS', 46, 0]]);
}
