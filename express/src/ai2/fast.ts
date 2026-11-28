// Allocation-light board analysis for the bots of «Нічний рейс» (PLAN-V2 5.1). Mirrors engine2 `analyze2`, `longestLine`,
// `canPlace2` and `questProgress` (cross-checked in `fast.test.ts`) on mutable typed arrays, so a search can place and remove
// pieces cheaply. Imports `shared` and `engine2` only.
import { CASTLE_CELLS } from '../shared/constants2';
import { mulberry32 } from '../shared/rng';
import type { Layout2, Placed2, QuestId } from '../shared/types2';
import { isStationKind, KINDS2, orientsOf, shapeOf, slotOfPlace, TUNING2, netPoints } from '../engine2';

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
const STATION_KIND = new Uint8Array(NK);
KINDS2.forEach((k, ki) => {
  STATION_KIND[ki] = isStationKind(k) ? 1 : 0;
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
const CASTLE = new Uint8Array(49);
for (const c of CASTLE_CELLS) CASTLE[c] = 1;
const POP = new Uint8Array(1024);
for (let i = 1; i < 1024; i++) POP[i] = POP[i >> 1] + (i & 1);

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
  slotOf: Record<string, number>;
}
const FL_CACHE = new WeakMap<Layout2, FastLayout>();
export function fastLayout(layout: Layout2): FastLayout {
  let fl = FL_CACHE.get(layout);
  if (fl) return fl;
  const bnet = new Int8Array(49 * 4), slotCell = new Int8Array(10), slotSide = new Int8Array(10), slotNet = new Int8Array(10);
  layout.exits.forEach((e, s) => {
    bnet[e.cell * 4 + e.side] = e.net === 'rail' ? 1 : 2;
    slotCell[s] = e.cell; slotSide[s] = e.side; slotNet[s] = e.net === 'rail' ? 1 : 2;
  });
  const slotOf: Record<string, number> = {};
  for (const p of ['platform', 'hogsmeade', 'cauldron', 'privet', 'burrow', 'quidditch'] as const) slotOf[p] = slotOfPlace(layout, p);
  fl = { layout, bnet, slotCell, slotSide, slotNet, slotOf };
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

/** The placing rule of PLAN-V2 2.5 on a working board. */
export function okAt(w: Work, si: number, cell: number): boolean {
  if (w.shp[cell] >= 0) return false;
  const bnet = w.fl.bnet;
  let linked = false;
  for (let d = 0; d < 4; d++) {
    const net = FACING[si * 4 + d];
    if (net === 0) continue;
    const bn = bnet[cell * 4 + d];
    if (bn !== 0) { if (bn !== net) return false; linked = true; }
    const n = NB[cell * 4 + d];
    if (n < 0) continue;
    const s2 = w.shp[n];
    if (s2 < 0) continue;
    const back = FACING[s2 * 4 + ((d + 2) & 3)];
    if (back === 0) continue;
    if (back !== net) return false;
    linked = true;
  }
  return linked;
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
  litCount = 0;
  litCell = new Uint8Array(49);
  loose = 0;
  loosePerm = 0;
  cycles = 0;
  exitRoot = new Int16Array(10);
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
      if (g < 0 || !((km[si * 2 + g] >> d) & 1)) continue;
      const n = NB[c * 4 + d];
      if (n < 0) continue;
      const s2 = shp[n];
      if (s2 < 0) { loose++; open++; continue; }
      const back = (d + 2) & 3;
      const f2 = FACING[s2 * 4 + back];
      if (f2 === 0) { loose++; perm++; continue; }
      if (f2 !== FACING[si * 4 + d]) continue;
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
  an.cycles = edges - nodes + nRoots;
  const { slotCell, slotSide, slotNet } = w.fl;
  for (let s = 0; s < 10; s++) {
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
  let lit = 0;
  an.litCell.fill(0);
  for (const c of CASTLE_CELLS) {
    for (let g = 0; g < 2; g++) {
      const id = c * 2 + g;
      if (on[id] && mask[root[id]] !== 0) { lit++; an.litCell[c] = 1; break; }
    }
  }
  an.litCount = lit;
}

export const popcount = (m: number): number => POP[m & 1023];

// ---------------------------------------------------------------- longest line

const HAS = new Uint8Array(49);
const THR = new Uint8Array(49 * 4);
const VISITED = new Uint8Array(49);
const STACK = new Int8Array(64);
let bestLen = 0, expansions = 0, stopped = false, totalCells = 0, bestPath: Int8Array = new Int8Array(64), capLeft = 0;

function dfs(cell: number, entry: number, depth: number): void {
  expansions++;
  if (depth > bestLen) {
    bestLen = depth;
    for (let i = 0; i < depth; i++) bestPath[i] = STACK[i];
    if (bestLen === totalCells) { stopped = true; return; }
  }
  if (expansions >= capLeft) { stopped = true; return; }
  const outs = entry < 0 ? HAS[cell] : THR[cell * 4 + entry];
  for (let d = 0; d < 4; d++) {
    if (!((outs >> d) & 1)) continue;
    const n = NB[cell * 4 + d];
    if (n < 0 || VISITED[n] || !((HAS[n] >> ((d + 2) & 3)) & 1)) continue;
    VISITED[n] = 1; STACK[depth] = n;
    dfs(n, (d + 2) & 3, depth + 1);
    VISITED[n] = 0;
    if (stopped) return;
  }
}

/** Number of expansions of the last `longestFast` call. */
export const lastExpansionsFast = (): number => expansions;

/** Length of the longest line of `net` (1 rail, 2 road); the cells (travel order) land in `out`. Bounded by `cap` expansions. */
export function longestFast(w: Work, net: number, cap: number, out: Int8Array): number {
  HAS.fill(0);
  totalCells = 0;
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
    if (any) totalCells++;
  }
  bestLen = 0; expansions = 0; stopped = false; capLeft = cap; bestPath = out;
  for (let c = 0; c < 49 && !stopped; c++) {
    if (!HAS[c]) continue;
    VISITED[c] = 1; STACK[0] = c;
    dfs(c, -1, 1);
    VISITED[c] = 0;
  }
  return bestLen;
}

// ---------------------------------------------------------------- quest progress

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const dist = (a: number, b: number): number => Math.abs((a % 7) - (b % 7)) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7));

/** Per-evaluation scratch shared by quest progress and the evaluator. */
export class QuestScratch {
  an = new FastAnalysis();
  rail = new Int8Array(64);
  road = new Int8Array(64);
  railLen = -1;
  roadLen = -1;
  cap = 200000;
  reset(): void { this.railLen = -1; this.roadLen = -1; }
}
export function lens(w: Work, qs: QuestScratch): void {
  if (qs.railLen < 0) qs.railLen = longestFast(w, 1, qs.cap, qs.rail);
  if (qs.roadLen < 0) qs.roadLen = longestFast(w, 2, qs.cap, qs.road);
}

const anOnly = new FastAnalysis();

function pairProgress(w: Work, an: FastAnalysis, a: string, b: string): { done: boolean; v: number } {
  const sa = w.fl.slotOf[a], sb = w.fl.slotOf[b];
  const ca = an.exitRoot[sa], cb = an.exitRoot[sb];
  if (ca >= 0 && ca === cb) return { done: true, v: 1 };
  let best = 12;
  const anchors = (c: number, slot: number, out: number[]): void => {
    if (c < 0) { out.push(w.fl.slotCell[slot]); return; }
    for (let i = 0; i < w.n; i++) {
      const cell = w.cells[i];
      if ((an.on[cell * 2] && an.root[cell * 2] === c) || (an.on[cell * 2 + 1] && an.root[cell * 2 + 1] === c)) out.push(cell);
    }
  };
  const xs: number[] = [], ys: number[] = [];
  anchors(ca, sa, xs); anchors(cb, sb, ys);
  for (const x of xs) for (const y of ys) best = Math.min(best, dist(x, y));
  const near = clamp(1 - best / 10, 0, 1);
  return { done: false, v: (ca >= 0 ? 0.2 : 0) + (cb >= 0 ? 0.2 : 0) + 0.5 * near };
}

function evalQuestFast(id: QuestId, w: Work, an: FastAnalysis, qs: QuestScratch): { done: boolean; v: number } {
  const N = TUNING2.QUEST_N;
  switch (id) {
    case 'express': analyzeFast(w, anOnly, 1); return pairProgress(w, anOnly, 'platform', 'hogsmeade');
    case 'nightBus': analyzeFast(w, anOnly, 2); return pairProgress(w, anOnly, 'cauldron', 'privet');
    case 'crossTown': return pairProgress(w, an, 'burrow', 'quidditch');
    case 'fiveStops': {
      let best = 0;
      for (let i = 0; i < an.nRoots; i++) best = Math.max(best, POP[an.mask[an.roots[i]]]);
      return { done: best >= N.fiveStops, v: 0.9 * best / N.fiveStops };
    }
    case 'fourSides': {
      let best = 0, done = false;
      for (let i = 0; i < an.nRoots; i++) {
        const m = an.mask[an.roots[i]];
        let sides = 0;
        for (let s = 0; s < 10; s++) if ((m >> s) & 1) sides |= 1 << w.fl.slotSide[s];
        const k = POP[sides];
        best = Math.max(best, k);
        if (POP[m] >= 2 && k === 4) done = true;
      }
      return { done, v: 0.9 * best / 4 };
    }
    case 'heart': {
      const si = w.shp[24];
      if (si < 0) return { done: false, v: 0 };
      const station = STATION_KIND[kindOfSi(si)] === 1;
      const lit = an.litCell[24] === 1;
      return { done: station && lit, v: 0.3 + (station ? 0.3 : 0) + (lit ? 0.3 : 0) };
    }
    case 'threeTransfers': {
      const dirty = looseCells(w);
      let clean = 0, open = 0;
      for (let i = 0; i < w.n; i++) {
        const c = w.cells[i];
        if (STATION_KIND[kindOfSi(w.shp[c])]) { if (dirty[c]) open++; else clean++; }
      }
      return { done: clean >= N.threeTransfers, v: 0.9 * Math.min(1, (clean + 0.4 * open) / N.threeTransfers) };
    }
    case 'ring': {
      // largest component by distinct cells
      let big = 0;
      for (let i = 0; i < an.nRoots; i++) {
        const r = an.roots[i];
        let cnt = 0;
        for (let k = 0; k < w.n; k++) {
          const c = w.cells[k];
          const r0 = an.on[c * 2] ? an.root[c * 2] : -1, r1 = an.on[c * 2 + 1] ? an.root[c * 2 + 1] : -1;
          if (r0 === r || r1 === r) cnt++;
        }
        big = Math.max(big, cnt);
      }
      return { done: an.cycles > 0, v: 0.9 * Math.min(1, big / 8) };
    }
    case 'tidy': {
      const done = w.n >= N.tidyPieces && an.loose === 0;
      return { done, v: 0.6 * Math.min(1, w.n / N.tidyPieces) + 0.3 * Math.max(0, 1 - an.loose / 6) };
    }
    case 'longBoth': {
      lens(w, qs);
      const a = qs.railLen, b = qs.roadLen;
      return { done: a >= N.longBoth && b >= N.longBoth, v: 0.95 * (Math.min(a, N.longBoth) + Math.min(b, N.longBoth)) / (2 * N.longBoth) };
    }
  }
}

const LOOSE_CELLS = new Uint8Array(49);
function looseCells(w: Work): Uint8Array {
  LOOSE_CELLS.fill(0);
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i], si = w.shp[c];
    for (let d = 0; d < 4; d++) {
      if (FACING[si * 4 + d] === 0) continue;
      const n = NB[c * 4 + d];
      if (n < 0) continue;
      const s2 = w.shp[n];
      if (s2 < 0 || FACING[s2 * 4 + ((d + 2) & 3)] === 0) LOOSE_CELLS[c] = 1;
    }
  }
  return LOOSE_CELLS;
}

/** `questProgress` of the engine on a working board (`an` = `analyzeFast(w, an, 0)` of the same board). */
export function progressFast(id: QuestId, w: Work, an: FastAnalysis, qs: QuestScratch): number {
  const r = evalQuestFast(id, w, an, qs);
  return r.done ? 1 : clamp(r.v, 0, 0.95);
}
export function fulfilledFast(id: QuestId, w: Work, an: FastAnalysis, qs: QuestScratch): boolean {
  return evalQuestFast(id, w, an, qs).done;
}
