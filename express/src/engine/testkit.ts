// Test helpers for the engine tests (not imported by production code).
import { afterAll, beforeAll } from 'vitest';
import { GRID } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import type {
  Action, BoardState, Dice, GameState, Intent, MapDef, MapPair, PieceKind, PlaceId, PlayerState, Rot, Seat,
} from '../shared/types';
import { exitMask } from './pieces';
import { applyIntent, newGame } from './game';
import { TUNING, applyTuning } from './tuning';
import { legalActions, legalWillowCells } from './legal';
import type { DieIndex } from './legal';

/**
 * Test cells. The engine tests were written for the 7x7 board with cells numbered x + 7y. The board is now GRID x GRID (8x8), so the fixtures keep
 * that drawing as the top-left 7x7 window and `T(c)` converts such a "T-cell" into a real board index (same x and y). `mapOf`, `boardOf`, `H`, `V`
 * and the `T*` helpers below take T-cells; everything the engine returns is a real index. The new edge (column and row 7) is covered by
 * `edge8.test.ts`.
 */
export const T = (c: number): number => (c % 7) + GRID * Math.floor(c / 7);
/** Inverse of `T` for cells inside the 7x7 window (used to compare engine output with T-cell literals). */
export const unT = (c: number): number => (c % GRID) + 7 * Math.floor(c / GRID);
/** An intent whose cells are T-cells, converted to board indices. */
export function tIntent(i: Intent): Intent {
  if (i.t === 'willow') return { ...i, cell: T(i.cell) };
  if (i.t === 'act' && (i.action.t === 'piece' || i.action.t === 'floo')) return { ...i, action: { ...i.action, cell: T(i.action.cell) } } as Intent;
  return i;
}
export const TS = (cs: readonly number[]): number[] => cs.map(T);

const PLACE_LIST: PlaceId[] = ['hogwarts', 'hogsmeade', 'diagon', 'burrow', 'hagrid', 'shack', 'godric', 'gringotts',
  'cauldron', 'quidditch', 'honeydukes', 'privet'];

/** Map from a sparse {cell: char} override list; '.' elsewhere. Chars: D depot, r g b y stations, ~ lake, ^ forest. */
export function mapOf(chars: Record<number, string>, o: { hogwarts?: number; id?: string } = {}): MapDef {
  const cells: string[] = new Array(GRID * GRID).fill('.');
  for (const [c, ch] of Object.entries(chars)) cells[T(Number(c))] = ch;
  const rows: string[] = [];
  for (let y = 0; y < GRID; y++) rows.push(cells.slice(y * GRID, y * GRID + GRID).join(''));
  const stationCells = cells.map((ch, i) => ('rgby'.includes(ch) ? i : -1)).filter((i) => i >= 0);
  const hog = o.hogwarts !== undefined ? T(o.hogwarts) : stationCells[0];
  const others = PLACE_LIST.slice(1);
  const stations = stationCells.map((cell) => ({
    cell,
    color: cells[cell] as 'r' | 'g' | 'b' | 'y',
    place: cell === hog ? ('hogwarts' as PlaceId) : (others.shift() as PlaceId),
  }));
  return { id: o.id ?? 'tm', rows, stations, depot: cells.indexOf('D') };
}

/** Full valid map used by the game-level tests. */
export const STD_CHARS: Record<number, string> = {
  0: 'D', 3: 'r', 6: 'b', 8: '~', 9: '~', 14: 'g', 17: '^', 18: '^', 20: 'y', 28: 'y', 31: '~', 34: 'g', 36: '^', 42: 'b', 48: 'r',
};
export const stdMap = (id = 'sa'): MapDef => mapOf(STD_CHARS, { id });
export const stdPair = (): MapPair => ({ id: 'std', a: stdMap('sa'), b: stdMap('sb') });

/** Map of the order tests: depot 21, r 23+9, g 25+11, b 27+13, y 37+39, hogwarts 23. */
export const ORD_CHARS: Record<number, string> = {
  21: 'D', 23: 'r', 9: 'r', 25: 'g', 11: 'g', 27: 'b', 13: 'b', 37: 'y', 39: 'y',
};
export const ordMap = (extra: Record<number, string> = {}, o: { hogwarts?: number } = {}): MapDef =>
  mapOf({ ...ORD_CHARS, ...extra }, { hogwarts: o.hogwarts ?? 23 });

export type Spec = [PieceKind, number, Rot];
export const H = (cell: number, kind: PieceKind = 'straight'): Spec => [kind, cell, 1];
export const V = (cell: number, kind: PieceKind = 'straight'): Spec => [kind, cell, 0];
export function boardOf(specs: Spec[], extra: Partial<BoardState> = {}): BoardState {
  return {
    pieces: specs.map(([kind, cell, rot]) => ({ cell: T(cell), kind, rot, round: 1 })),
    ...extra, floo: TS(extra.floo ?? []), willows: TS(extra.willows ?? []),
  };
}

export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}

export function clone<T>(o: T): T {
  return JSON.parse(JSON.stringify(o)) as T;
}

/** rotation whose exits include `d` */
export function rotWith(kind: PieceKind, d: number): Rot {
  for (const r of [0, 1, 2, 3] as Rot[]) if (exitMask(kind, r) & (1 << d)) return r;
  return 0;
}

export function game(o: { seed?: number } = {}): GameState {
  return newGame({ seed: o.seed ?? 1, pair: stdPair(), swap: false });
}

export function findSeed(pred: (magicOfRound1: Dice['magic']) => boolean, from = 1): number {
  for (let s = from; s < from + 10000; s++) {
    const g = newGame({ seed: s, pair: stdPair(), swap: false });
    if (pred(g.dice.magic)) return s;
  }
  throw new Error('no seed');
}

/** Place-phase state with chosen dice. */
export function withDice(g: GameState, dice: Dice): GameState {
  return { ...g, dice, phase: 'place' };
}

export function withBoard(g: GameState, seat: Seat, board: BoardState): GameState {
  const players = [g.players[0], g.players[1]] as [PlayerState, PlayerState];
  players[seat] = { ...players[seat], board };
  return { ...g, players };
}

export function must(g: GameState, seat: Seat, intent: Intent): GameState {
  const r = applyIntent(g, seat, intent);
  if (!r.ok) throw new Error(`intent ${JSON.stringify(intent)} failed: ${r.error}`);
  return r.state;
}

/** Marks dice 0..2 and the magic die as used with fake pending actions so that `done` is accepted (round-flow tests). */
export function readyToFinish(g: GameState): GameState {
  const fake: Action[] = [0, 1, 2, 3].map((die) => ({ t: 'piece', die: die as DieIndex, kind: 'straight', cell: T(48), rot: 0 }) as Action);
  const players = g.players.map((p) => ({ ...p, pending: fake })) as [PlayerState, PlayerState];
  return { ...g, players, phase: 'place' };
}

/** Finishes the current round for both seats using the fake-pending trick. */
export function finishRound(g: GameState): GameState {
  let s = readyToFinish(g);
  s = must(s, 0, { t: 'done' });
  return must(s, 1, { t: 'done' });
}

/** Plays a random legal turn for one seat (places each usable die at random, sometimes undoing), then done. */
export function randomTurn(g: GameState, seat: Seat, rng: () => number, check?: (before: GameState) => void): GameState {
  let s = g;
  const step = (i: Intent): GameState => {
    check?.(s);
    const r = applyIntent(s, seat, i);
    if (!r.ok) throw new Error(`unexpected ${r.error} for ${JSON.stringify(i)}`);
    return r.state;
  };
  for (let guard = 0; guard < 40; guard++) {
    if (rng() < 0.12 && s.players[seat].pending.length > 0) {
      s = step({ t: rng() < 0.5 ? 'undo' : 'reset' });
      continue;
    }
    const unused = ([0, 1, 2, 3] as DieIndex[]).filter((d) => legalActions(s, seat, d).length > 0);
    if (unused.length === 0) return step({ t: 'done' });
    const d = unused[Math.floor(rng() * unused.length)];
    const acts = legalActions(s, seat, d);
    s = step({ t: 'act', action: acts[Math.floor(rng() * acts.length)] });
  }
  throw new Error('random turn did not finish');
}

/** One random game from newGame to phase over. */
export function randomGame(seed: number, check?: (before: GameState) => void): GameState {
  const rng = mulberry32(seed * 7919 + 13);
  let g = newGame({ seed, pair: stdPair(), swap: seed % 2 === 1 });
  for (let guard = 0; guard < 200 && g.phase !== 'over'; guard++) {
    if (g.phase === 'willow') {
      for (const seat of [0, 1] as Seat[]) {
        const cells = legalWillowCells(g, seat === 0 ? 1 : 0);
        if (g.phase === 'willow' && g.players[seat].willowPick === null && cells.length) {
          check?.(g);
          g = must(g, seat, { t: 'willow', cell: cells[Math.floor(rng() * cells.length)] });
        }
      }
      continue;
    }
    const order: Seat[] = rng() < 0.5 ? [0, 1] : [1, 0];
    for (const seat of order) g = randomTurn(g, seat, rng, check);
  }
  if (g.phase !== 'over') throw new Error('game did not finish');
  return g;
}

/** The engine tests state the rules with the numbers of PLAN section 1; run them on those numbers whatever WS2 tuned. */
export function usePlanDefaults(): void {
  let saved = '';
  beforeAll(() => {
    saved = JSON.stringify(TUNING);
    applyTuning({
      DELIVERY: 3, HALT: 1, ORDER_FIRST: 8, ORDER_SECOND: 4, LOOSE_END: 1, ORDER_LONG_N: 14, ORDER_TIDY_N: 10,
      ORDER_N: { twoLines: 2, sixStations: 6, twoBridges: 2, twoTunnels: 2, junctions: 2, threeHalts: 3 },
      TRACK_WEIGHTS: { straight: 3, curve: 3, switch: 2, halt: 2, cross: 1, dcurve: 1 },
    });
  });
  afterAll(() => { applyTuning(JSON.parse(saved)); });
}
