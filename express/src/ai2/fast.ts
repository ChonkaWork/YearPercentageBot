// Allocation-light board analysis for the bots of «Нічний рейс» (classic rules). Mirrors engine2 `analyze2`, `longestLine`, `canPlace2`
// and `routeErrors` (cross-checked in `fast.test.ts`) on mutable typed arrays, so a search can place and remove pieces cheaply.
// Imports `shared` and `engine2` only.
import { CENTRE_CELLS } from '../shared/constants2';
import { mulberry32 } from '../shared/rng';
import type { Layout2, Placed2 } from '../shared/types2';
import { KINDS2, orientsOf, shapeOf, netPoints } from '../engine2';

export const NK = KINDS2.length;
export const KIDX: Record<string, number> = {};
KINDS2.forEach((k, i) => { KIDX[k] = i; });
const NSI = NK * 8;

/** Shape index of an orientation. */
export const siOf = (ki: number, rot: number, flip: number): number => ki * 8 + rot * 2 + flip;
export const kindOfSi = (si: number): number => si >> 3;
export const rotOfSi = (si: number): number => (si >> 1) & 3;
export const flipOfSi = (si: number): number => si & 1;

/** FACING[si*4+d]: 0 none, 1 rail, 2 road. GOF: group holding the exit on side d or -1. */
export const FACING = new Int8Array(NSI * 4);
export const GOF = new Int8Array(NSI * 4).fill(-1);
export const NGRP = new Uint8Array(NSI);
const GALL = new Uint8Array(NSI * 2);
const GRAIL = new Uint8Array(NSI * 2);
const GROAD = new Uint8Array(NSI * 2);
KINDS2.forEach((k, ki) => {
  for (let rot = 0; rot < 4; rot++) {
    for (let f = 0; f < 2; f++) {
      const si = siOf(ki, rot, f);
      const sh = shapeOf(k, rot as 0 | 1 | 2 | 3, f === 1);
      NGRP[si] = sh.groups.length;
      sh.groups.forEach((grp, g) => {
        for (const e of grp) {
          const code = e.net === 'rail' ? 1 : 2;
          FACING[si * 4 + e.dir] = code;
          GOF[si * 4 + e.dir] = g;
          GALL[si * 2 + g] |= 1 << e.dir;
          (code === 1 ? GRAIL : GROAD)[si * 2 + g] |= 1 << e.dir;
        }
      });
    }
  }
});

/** Distinct orientations (shape indices) of each kind, in the engine's `orientsOf` order. */
export const ORIENT_SI: number[][] = KINDS2.map((k, ki) => orientsOf(k).map((o) => siOf(ki, o.rot, o.flip ? 1 : 0)));

export const NB = new Int8Array(49 * 4).fill(-1);
for (let c = 0; c < 49; c++) {
  const x = c % 7, y = Math.floor(c / 7);
  if (y > 0) NB[c * 4] = c - 7;
  if (x < 6) NB[c * 4 + 1] = c + 1;
  if (y < 6) NB[c * 4 + 2] = c + 7;
  if (x > 0) NB[c * 4 + 3] = c - 1;
}
const CENTRE = new Uint8Array(49);
for (const c of CENTRE_CELLS) CENTRE[c] = 1;
const NSLOT = 12;
const POP = new Uint8Array(1 << NSLOT);
for (let i = 1; i < POP.length; i++) POP[i] = POP[i >> 1] + (i & 1);

// Zobrist keys (two independent 32-bit words) for the board hash.
const Z1 = new Int32Array(49 * NSI), Z2 = new Int32Array(49 * NSI);
{
  const r = mulberry32(0x5eed2);
  for (let i = 0; i < Z1.length; i++) { Z1[i] = (r() * 4294967296) | 0; Z2[i] = (r() * 4294967296) | 0; }
}

export interface FastLayout {
  layout: Layout2;
  /** Board exit net on (cell, side): 0 none. */
  bnet: Int8Array;
  slotCell: Int8Array;
  slotSide: Int8Array;
  slotNet: Int8Array;
}
const FL_CACHE = new WeakMap<Layout2, FastLayout>();
export function fastLayout(layout: Layout2): FastLayout {
  let fl = FL_CACHE.get(layout);
  if (fl) return fl;
  const bnet = new Int8Array(49 * 4), slotCell = new Int8Array(NSLOT), slotSide = new Int8Array(NSLOT), slotNet = new Int8Array(NSLOT);
  layout.exits.forEach((e, s) => {
    bnet[e.cell * 4 + e.side] = e.net === 'rail' ? 1 : 2;
    slotCell[s] = e.cell; slotSide[s] = e.side; slotNet[s] = e.net === 'rail' ? 1 : 2;
  });
  fl = { layout, bnet, slotCell, slotSide, slotNet };
  FL_CACHE.set(layout, fl);
  return fl;
}

/** Mutable board. Pieces are removed in LIFO order only (`pop`). */
export class Work {
  shp = new Int16Array(49).fill(-1);
  cells = new Uint8Array(49);
  n = 0;
  h1 = 0;
  h2 = 0;
  constructor(public fl: FastLayout) {}
  static from(fl: FastLayout, pieces: readonly Placed2[]): Work {
    const w = new Work(fl);
    for (const p of pieces) w.push(p.cell, siOf(KIDX[p.kind], p.rot, p.flip ? 1 : 0));
    return w;
  }
  clone(): Work {
    const o = new Work(this.fl);
    o.shp.set(this.shp); o.cells.set(this.cells); o.n = this.n; o.h1 = this.h1; o.h2 = this.h2;
    return o;
  }
  push(cell: number, si: number): void {
    this.shp[cell] = si; this.cells[this.n++] = cell;
    this.h1 ^= Z1[cell * NSI + si]; this.h2 ^= Z2[cell * NSI + si];
  }
  pop(): void {
    const c = this.cells[--this.n];
    const si = this.shp[c];
    this.h1 ^= Z1[c * NSI + si]; this.h2 ^= Z2[c * NSI + si];
    this.shp[c] = -1;
  }
}
export const zobrist = (cell: number, si: number): [number, number] => [Z1[cell * NSI + si], Z2[cell * NSI + si]];
export const zobristAt = (cell: number, si: number): number => cell * NSI + si;
export const Z1ARR = Z1, Z2ARR = Z2;

/** The placing rule on a working board: free cell, and one end joins an exit or a neighbour end of its own net. */
export function okAt(w: Work, si: number, cell: number): boolean {
  if (w.shp[cell] >= 0) return false;
  const bnet = w.fl.bnet;
  for (let d = 0; d < 4; d++) {
    const net = FACING[si * 4 + d];
    if (net === 0) continue;
    if (bnet[cell * 4 + d] === net) return true;
    const n = NB[cell * 4 + d];
    if (n < 0) continue;
    const s2 = w.shp[n];
    if (s2 >= 0 && FACING[s2 * 4 + ((d + 2) & 3)] === net) return true;
  }
  return false;
}

/** Empty cells that touch a piece or carry a board exit (the only cells a legal piece can go to). Returns the count. */
export function frontier(w: Work, out: Uint8Array): number {
  let k = 0;
  for (let c = 0; c < 49; c++) {
    if (w.shp[c] >= 0) continue;
    let ok = false;
    for (let d = 0; d < 4 && !ok; d++) {
      if (w.fl.bnet[c * 4 + d] !== 0) ok = true;
      else { const n = NB[c * 4 + d]; if (n >= 0 && w.shp[n] >= 0) ok = true; }
    }
    if (ok) out[k++] = c;
  }
  return k;
}

export const ROOT_NONE = -1;

export class FastAnalysis {
  parent = new Int16Array(98);
  on = new Uint8Array(98);
  /** Root of each present node (-1 when absent). */
  root = new Int16Array(98);
  /** Slot bitmask per root. */
  mask = new Int16Array(98);
  roots = new Int16Array(98);
  nRoots = 0;
  nodes = 0;
  edges = 0;
  /** Sum of network points of this board. */
  netPts = 0;
  /** Exit count of the largest component, and the root holding it (lowest root on ties; -1 when none). */
  bestRoot = -1;
  bestExits = 0;
  /** Filled cells of the centre. */
  centreCount = 0;
  /** Route errors as the board stands: ends facing an empty cell count (they can still be closed), `loosePerm` of them never can. */
  loose = 0;
  loosePerm = 0;
  exitRoot = new Int16Array(NSLOT);
  /** Open exits: exits (of present nodes) whose neighbour cell is on the board and empty. */
  openEnds = 0;
}
export const newAnalysis = (): FastAnalysis => new FastAnalysis();

/** `only`: 0 all, 1 rail-only graph, 2 road-only graph. */
export function analyzeFast(w: Work, an: FastAnalysis, only = 0): void {
  const km = only === 0 ? GALL : only === 1 ? GRAIL : GROAD;
  const { parent, on, root, mask } = an;
  const shp = w.shp;
  let nodes = 0;
  on.fill(0);
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i], si = shp[c];
    for (let g = 0; g < 2; g++) {
      const id = c * 2 + g;
      if (g < NGRP[si] && km[si * 2 + g] !== 0) { on[id] = 1; parent[id] = id; root[id] = -1; mask[id] = 0; nodes++; }
    }
  }
  const find = (a: number): number => {
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  };
  let edges = 0, loose = 0, perm = 0, open = 0;
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i], si = shp[c];
    for (let d = 0; d < 4; d++) {
      const g = GOF[si * 4 + d];
      if (g < 0) continue;
      const own = FACING[si * 4 + d];
      const inKm = ((km[si * 2 + g] >> d) & 1) === 1;
      const n = NB[c * 4 + d];
      if (n < 0) {
        const bn = w.fl.bnet[c * 4 + d];
        if (bn !== 0 && bn !== own && (only === 0 || own === only)) { loose++; perm++; }   // faces an exit of the other net
        continue;
      }
      if (!inKm) continue;
      const s2 = shp[n];
      if (s2 < 0) { loose++; open++; continue; }
      const back = (d + 2) & 3;
      const f2 = FACING[s2 * 4 + back];
      if (f2 !== own) { loose++; perm++; continue; }
      const g2 = GOF[s2 * 4 + back];
      if (!((km[s2 * 2 + g2] >> back) & 1)) continue;
      if (d === 1 || d === 2) edges++;
      const a = find(c * 2 + g), b = find(n * 2 + g2);
      if (a !== b) { if (a < b) parent[b] = a; else parent[a] = b; }
    }
  }
  let nRoots = 0;
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i];
    for (let g = 0; g < 2; g++) {
      const id = c * 2 + g;
      if (!on[id]) continue;
      const r = find(id);
      root[id] = r;
      if (r === id) an.roots[nRoots++] = r;
    }
  }
  an.nRoots = nRoots; an.nodes = nodes; an.edges = edges; an.loose = loose; an.loosePerm = perm; an.openEnds = open;
  const { slotCell, slotSide, slotNet } = w.fl;
  for (let s = 0; s < NSLOT; s++) {
    const c = slotCell[s], si = shp[c];
    an.exitRoot[s] = -1;
    if (si < 0 || FACING[si * 4 + slotSide[s]] !== slotNet[s]) continue;
    const g = GOF[si * 4 + slotSide[s]];
    if (!((km[si * 2 + g] >> slotSide[s]) & 1)) continue;
    const r = root[c * 2 + g];
    an.exitRoot[s] = r;
    mask[r] |= 1 << s;
  }
  let netPts = 0, bestRoot = -1, bestExits = 0;
  for (let i = 0; i < nRoots; i++) {
    const r = an.roots[i], k = POP[mask[r]];
    if (k >= 2) netPts += netPoints(k);
    if (k > bestExits || (k === bestExits && k > 0 && r < bestRoot)) { bestExits = k; bestRoot = r; }
  }
  an.netPts = netPts; an.bestRoot = bestRoot; an.bestExits = bestExits;
  let centre = 0;
  for (const c of CENTRE_CELLS) if (shp[c] >= 0) centre++;
  an.centreCount = centre;
}

export const popcount = (m: number): number => POP[m & ((1 << NSLOT) - 1)];

// ---------------------------------------------------------------- longest line

const HAS = new Uint8Array(49);          // bitmask of the sides of a cell that carry an end of the net
const THR = new Uint8Array(49 * 4);      // for an entry side: the other sides of the same group that carry the net
const JOIN = new Uint8Array(49);         // bitmask of sides joined to a matching end of the neighbour
const USED = new Uint8Array(49);         // bitmask of sides whose segment the trail already used
const COMP = new Int16Array(49);
const COMP_EDGES = new Int16Array(49);
const STACK = new Int8Array(128);
const FLOOD = new Uint8Array(49);
const ORDER = [0, 3, 1, 2];
let bestLen = 0, expansions = 0, stopped = false, capLeft = 0, bestPath: Int8Array = new Int8Array(128), usedCount = 0, limit = 0;

function dfs(cell: number, entry: number, depth: number): void {
  expansions++;
  const score = depth - (depth > 1 && cell === STACK[0] ? 1 : 0);   // a closed line counts its start cell once
  if (score > bestLen) {
    bestLen = score;
    for (let i = 0; i < score; i++) bestPath[i] = STACK[i];
  }
  if (bestLen === limit + 1) { stopped = true; return; }
  if (expansions >= capLeft) { stopped = true; return; }
  if (depth + (limit - usedCount) <= bestLen) return;
  const outs = entry < 0 ? 15 : THR[cell * 4 + entry];
  for (let k = 0; k < 4; k++) {
    const d = ORDER[k];
    if (!((outs >> d) & 1) || !((JOIN[cell] >> d) & 1) || ((USED[cell] >> d) & 1)) continue;
    const n = NB[cell * 4 + d], back = (d + 2) & 3;
    USED[cell] |= 1 << d; USED[n] |= 1 << back; usedCount++;
    STACK[depth] = n;
    dfs(n, back, depth + 1);
    USED[cell] &= ~(1 << d); USED[n] &= ~(1 << back); usedCount--;
    if (stopped) return;
  }
}

/** Number of expansions of the last `longestFast` call. */
export const lastExpansionsFast = (): number => expansions;

/**
 * Length (cell passages) of the longest trail of `net` (1 rail, 2 road), as `longestLine` of the engine; the cells (travel order)
 * land in `out`. Bounded by `cap` expansions.
 */
export function longestFast(w: Work, net: number, cap: number, out: Int8Array): number {
  HAS.fill(0); JOIN.fill(0); USED.fill(0); COMP.fill(-1);
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i], si = w.shp[c];
    let any = 0;
    for (let d = 0; d < 4; d++) {
      if (FACING[si * 4 + d] !== net) continue;
      any |= 1 << d;
      let outs = 0;
      for (let e = 0; e < 4; e++) if (e !== d && FACING[si * 4 + e] === net && GOF[si * 4 + e] === GOF[si * 4 + d]) outs |= 1 << e;
      THR[c * 4 + d] = outs;
    }
    HAS[c] = any;
  }
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i];
    for (let d = 0; d < 4; d++) {
      if (!((HAS[c] >> d) & 1)) continue;
      const n = NB[c * 4 + d];
      if (n >= 0 && ((HAS[n] >> ((d + 2) & 3)) & 1)) JOIN[c] |= 1 << d;
    }
  }
  let nComp = 0;
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i];
    if (!HAS[c] || COMP[c] >= 0) continue;
    let edges = 0, head = 0, tail = 0;
    FLOOD[tail++] = c; COMP[c] = nComp;
    while (head < tail) {
      const u = FLOOD[head++];
      for (let d = 0; d < 4; d++) {
        if (!((JOIN[u] >> d) & 1)) continue;
        edges++;
        const n = NB[u * 4 + d];
        if (COMP[n] < 0) { COMP[n] = nComp; FLOOD[tail++] = n; }
      }
    }
    COMP_EDGES[nComp++] = edges >> 1;
  }
  bestLen = 0; expansions = 0; capLeft = cap; bestPath = out;
  for (let c = 0; c < 49 && expansions < cap; c++) {
    if (!HAS[c]) continue;
    limit = COMP_EDGES[COMP[c]];
    if (limit + 1 <= bestLen) continue;
    stopped = false; usedCount = 0;
    STACK[0] = c;
    dfs(c, -1, 1);
  }
  return bestLen;
}

/** Per-evaluation scratch of the evaluator: the two longest lines, computed on demand. */
export class LineScratch {
  rail = new Int8Array(128);
  road = new Int8Array(128);
  railLen = -1;
  roadLen = -1;
  cap = 200000;
  reset(): void { this.railLen = -1; this.roadLen = -1; }
}
export function lens(w: Work, qs: LineScratch): void {
  if (qs.railLen < 0) qs.railLen = longestFast(w, 1, qs.cap, qs.rail);
  if (qs.roadLen < 0) qs.roadLen = longestFast(w, 2, qs.cap, qs.road);
}
