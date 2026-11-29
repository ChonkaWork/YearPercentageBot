import { GRID } from '../shared/constants';
import { TUNING } from './tuning';
import { shuffle } from '../shared/rng';
import type { BoardState, Dir, MapDef, OrderId } from '../shared/types';
import { hogwartsCell, mapIndex, neighbour } from './board';
import { UnionFind, analyze, buildGraph } from './graph';
import { exitMask, groupIndexOf, opposite } from './pieces';

/** The pool a game draws from. longLine, square and twoLines were taken out by the balance tuning (4.4: too easy to miss at any
 *  threshold; docs/DEVIATIONS.md). Their evaluators below stay, so old saves and tests that name them keep working. */
export const ORDER_IDS: OrderId[] = ['fourColours', 'sixStations', 'directHogwarts', 'hogwartsLoop',
  'twoBridges', 'twoTunnels', 'junctions', 'threeHalts', 'tidy'];

/** Orders of one group are never drawn together (1.8). */
export const ORDER_GROUP: Partial<Record<OrderId, 'A' | 'B'>> = {
  twoLines: 'A', fourColours: 'A', sixStations: 'A', directHogwarts: 'B', hogwartsLoop: 'B',
};

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const frac = (n: number, of: number): number => clamp01(n / of);

/** Manhattan distance between two cells. */
const manhattan = (a: number, b: number): number =>
  Math.abs((a % GRID) - (b % GRID)) + Math.abs(Math.floor(a / GRID) - Math.floor(b / GRID));

interface Eval { fulfilled: boolean; raw: number }

function directHogwarts(map: MapDef, board: BoardState): Eval {
  const h = hogwartsCell(map);
  const g = buildGraph(map, board);
  const uf = new UnionFind(g.nodeCount);
  for (const [a, b] of g.edges) uf.union(a, b);
  const root = uf.find(g.depotNode);
  if (h >= 0 && uf.find(g.base[h]) === root) return { fulfilled: true, raw: 1 };
  let best = 2 * (GRID - 1);
  for (let c = 0; c < GRID * GRID; c++) {
    if (g.base[c] < 0) continue;
    for (let i = g.base[c]; i < g.nodeCount && g.cellOfNode[i] === c; i++) {
      if (uf.find(i) === root) best = Math.min(best, manhattan(c, h));
    }
  }
  return { fulfilled: false, raw: 0.9 * (1 - best / (2 * (GRID - 1))) };
}

function hogwartsLoop(map: MapDef, board: BoardState): Eval {
  const h = hogwartsCell(map);
  const g = buildGraph(map, board, h);
  const uf = new UnionFind(g.nodeCount);
  for (const [a, b] of g.edges) uf.union(a, b);
  const attached: number[] = []; // node ids of pieces attached to Hogwarts, one per side
  for (let d = 0; d < 4; d++) {
    const n = neighbour(h, d as Dir);
    if (n === null) continue;
    const p = g.grid[n];
    if (!p || g.base[n] < 0) continue;
    const gi = groupIndexOf(p.kind, p.rot, opposite(d as Dir));
    if (gi >= 0) attached.push(g.base[n] + gi);
  }
  for (let i = 0; i < attached.length; i++) {
    for (let j = i + 1; j < attached.length; j++) {
      if (uf.find(attached[i]) === uf.find(attached[j])) return { fulfilled: true, raw: 1 };
    }
  }
  return { fulfilled: false, raw: attached.length >= 2 ? 0.6 : attached.length === 1 ? 0.3 : 0 };
}

function evaluate(id: OrderId, map: MapDef, board: BoardState): Eval {
  switch (id) {
    case 'directHogwarts': return directHogwarts(map, board);
    case 'hogwartsLoop': return hogwartsLoop(map, board);
    default: break;
  }
  const a = analyze(map, board);
  const mi = mapIndex(map);
  const done = (n: number, of: number): Eval => ({ fulfilled: n >= of, raw: frac(n, of) });
  switch (id) {
    case 'twoLines': return done(a.delivering.length, TUNING.ORDER_N.twoLines);
    case 'fourColours': return done(a.delivering.length, 4);
    case 'sixStations': return done(a.stationsInN.length, TUNING.ORDER_N.sixStations);
    case 'twoBridges':
      return done(board.pieces.filter((p) => p.kind === 'bridge' && mi.terrain[p.cell] === 'lake' && a.network[p.cell]
        && a.groupInN(p.cell, 0)).length, TUNING.ORDER_N.twoBridges);
    case 'twoTunnels':
      return done(board.pieces.filter((p) => (p.kind === 'tunnelS' || p.kind === 'tunnelC')
        && (mi.terrain[p.cell] === 'forest' || board.willows.includes(p.cell)) && a.groupInN(p.cell, 0)).length, TUNING.ORDER_N.twoTunnels);
    case 'junctions': {
      const loose = new Set(a.looseEnds.map((l) => l.cell));
      const js = board.pieces.filter((p) => (p.kind === 'switch' || p.kind === 'cross') && a.groupInN(p.cell, 0));
      const full = js.filter((p) => !loose.has(p.cell)).length;
      const partial = js.length - full;
      return { fulfilled: full >= TUNING.ORDER_N.junctions, raw: frac(full + 0.5 * partial, TUNING.ORDER_N.junctions) };
    }
    case 'longLine': return done(a.piecesInN, TUNING.ORDER_LONG_N);
    case 'threeHalts': return done(a.haltsInN, TUNING.ORDER_N.threeHalts);
    case 'tidy': {
      const ok = a.looseEnds.length <= 1;
      return { fulfilled: a.piecesInN >= TUNING.ORDER_TIDY_N && ok, raw: frac(a.piecesInN, TUNING.ORDER_TIDY_N) * (ok ? 1 : 0.7) };
    }
    case 'square': {
      let best = 0;
      const grid = buildGraph(map, board).grid;
      for (const s of map.stations) {
        let sides = 0;
        for (let d = 0; d < 4; d++) {
          const n = neighbour(s.cell, d as Dir);
          const p = n === null ? null : grid[n];
          if (p && (exitMask(p.kind, p.rot) & (1 << opposite(d as Dir))) && a.network[p.cell]) sides++;
        }
        best = Math.max(best, sides);
      }
      return done(best, 3);
    }
    default: return { fulfilled: false, raw: 0 };
  }
}

export function orderFulfilled(id: OrderId, map: MapDef, board: BoardState): boolean {
  return evaluate(id, map, board).fulfilled;
}

/** In [0,1]; exactly 1 when fulfilled, below 0.95 otherwise. */
export function orderProgress(id: OrderId, map: MapDef, board: BoardState): number {
  const e = evaluate(id, map, board);
  return e.fulfilled ? 1 : Math.min(0.95, clamp01(e.raw));
}

export function drawOrders(rng: () => number): [OrderId, OrderId, OrderId] {
  const out: OrderId[] = [];
  const groups = new Set<string>();
  for (const id of shuffle(rng, ORDER_IDS)) {
    const grp = ORDER_GROUP[id];
    if (grp && groups.has(grp)) continue;
    if (grp) groups.add(grp);
    out.push(id);
    if (out.length === 3) break;
  }
  return out as [OrderId, OrderId, OrderId];
}
