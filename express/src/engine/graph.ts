import type { BoardState, Color, Dir, MapDef, PlacedPiece } from '../shared/types';
import { CELLS, mapIndex, neighbour, pieceGrid } from './board';
import { exitConnected } from './legal';
import { exitMask, groupIndexOf, groupsOf, opposite } from './pieces';

export interface Analysis {
  network: boolean[];
  groupInN(cell: number, groupIndex: number): boolean;
  stationsInN: number[];
  delivering: Color[];
  haltsInN: number;
  piecesInN: number;
  looseEnds: { cell: number; dir: Dir }[];
  cycles: number;
}

export const COLORS: Color[] = ['r', 'g', 'b', 'y'];

/** Connection graph of 1.6 (track edges only; Floo edges are listed separately). */
export interface Graph {
  nodeCount: number;
  /** First node of each cell (-1 = no node). Stations/depot have one node, pieces one per group. */
  base: number[];
  cellOfNode: number[];
  /** Undirected track edges (a < b not guaranteed), each once. */
  edges: [number, number][];
  /** adj[node] = list of { to, dir } where dir is the side of the node's cell the edge leaves by. */
  adj: { to: number; dir: Dir }[][];
  grid: (PlacedPiece | null)[];
  depotNode: number;
  /** Station cells with a fireplace (valid stations only). */
  flooCells: number[];
}

/** `omit`: a cell whose node is left out of the graph (used by hogwartsLoop). */
export function buildGraph(map: MapDef, board: BoardState, omit = -1): Graph {
  const mi = mapIndex(map);
  const grid = pieceGrid(board);
  const base: number[] = new Array(CELLS).fill(-1);
  const cellOfNode: number[] = [];
  let n = 0;
  for (let c = 0; c < CELLS; c++) {
    if (c === omit) continue;
    if (mi.station[c] || mi.depot === c) {
      base[c] = n++;
      cellOfNode.push(c);
    } else if (grid[c]) {
      base[c] = n;
      const gs = groupsOf(grid[c]!.kind, grid[c]!.rot).length;
      for (let i = 0; i < gs; i++) { cellOfNode.push(c); n++; }
    }
  }
  const edges: [number, number][] = [];
  const adj: { to: number; dir: Dir }[][] = Array.from({ length: n }, () => []);
  const add = (a: number, b: number, da: Dir, db: Dir): void => {
    edges.push([a, b]);
    adj[a].push({ to: b, dir: da });
    adj[b].push({ to: a, dir: db });
  };
  for (let c = 0; c < CELLS; c++) {
    const p = grid[c];
    if (!p || base[c] < 0) continue;
    const gs = groupsOf(p.kind, p.rot);
    for (let gi = 0; gi < gs.length; gi++) {
      for (const d of gs[gi]) {
        const nb = neighbour(c, d);
        if (nb === null || base[nb] < 0) continue;
        const a = base[c] + gi;
        if (mi.station[nb] || mi.depot === nb) {
          add(a, base[nb], d, opposite(d));
        } else {
          const q = grid[nb];
          if (!q || nb < c) continue; // each piece-piece edge once (from the lower cell)
          const gj = groupIndexOf(q.kind, q.rot, opposite(d));
          if (gj >= 0) add(a, base[nb] + gj, d, opposite(d));
        }
      }
    }
  }
  const flooCells = board.floo.filter((c) => mi.station[c] && base[c] >= 0);
  for (const a of adj) a.sort((x, y) => x.dir - y.dir);
  return { nodeCount: n, base, cellOfNode, edges, adj, grid, depotNode: base[mi.depot], flooCells };
}

export class UnionFind {
  parent: Int32Array;
  constructor(n: number) {
    this.parent = new Int32Array(n);
    for (let i = 0; i < n; i++) this.parent[i] = i;
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]];
      x = this.parent[x];
    }
    return x;
  }
  union(a: number, b: number): boolean {
    const ra = this.find(a), rb = this.find(b);
    if (ra === rb) return false;
    this.parent[ra] = rb;
    return true;
  }
}

export function analyze(map: MapDef, board: BoardState, opts?: { floo?: boolean }): Analysis {
  const mi = mapIndex(map);
  const g = buildGraph(map, board);
  const track = new UnionFind(g.nodeCount);
  for (const [a, b] of g.edges) track.union(a, b);
  let components = 0;
  for (let i = 0; i < g.nodeCount; i++) if (track.find(i) === i) components++;
  const cycles = g.edges.length - g.nodeCount + components;

  const uf = new UnionFind(g.nodeCount);
  for (let i = 0; i < g.nodeCount; i++) uf.parent[i] = track.parent[i];
  if (opts?.floo !== false) for (const c of g.flooCells) uf.union(g.base[c], g.depotNode);
  const nRoot = uf.find(g.depotNode);
  const inN = (node: number): boolean => uf.find(node) === nRoot;

  const network: boolean[] = new Array(CELLS).fill(false);
  const stationsInN: number[] = [];
  let haltsInN = 0, piecesInN = 0;
  const looseEnds: { cell: number; dir: Dir }[] = [];
  for (let c = 0; c < CELLS; c++) {
    if (g.base[c] < 0) continue;
    const p = g.grid[c];
    if (!p) {
      network[c] = inN(g.base[c]);
      if (network[c] && mi.station[c]) stationsInN.push(c);
      continue;
    }
    const gs = groupsOf(p.kind, p.rot);
    let any = false;
    for (let gi = 0; gi < gs.length; gi++) if (inN(g.base[c] + gi)) any = true;
    network[c] = any;
    if (any) {
      piecesInN++;
      if (p.kind === 'halt') haltsInN++;
    }
    const mask = exitMask(p.kind, p.rot);
    for (let d = 0; d < 4; d++) {
      if (mask & (1 << d) && !exitConnected(mi, g.grid, c, d as Dir)) looseEnds.push({ cell: c, dir: d as Dir });
    }
  }
  const delivering: Color[] = COLORS.filter((col) => {
    const ss = map.stations.filter((s) => s.color === col);
    return ss.length === 2 && ss.every((s) => g.base[s.cell] >= 0 && inN(g.base[s.cell]));
  });
  return {
    network,
    groupInN: (cell, gi) => {
      const p = g.grid[cell];
      if (!p || gi < 0 || gi >= groupsOf(p.kind, p.rot).length) return false;
      return inN(g.base[cell] + gi);
    },
    stationsInN,
    delivering,
    haltsInN,
    piecesInN,
    looseEnds,
    cycles,
  };
}
