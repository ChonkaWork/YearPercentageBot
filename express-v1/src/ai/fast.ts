// Allocation-light board analysis for the bots. Mirrors engine `analyze` / `orderProgress` (tested against them),
// but works on mutable typed arrays so that a search can place and remove pieces cheaply.
import { GRID } from '../shared/constants';
import type { BoardState, Color, MapDef, OrderId, PieceKind, Rot } from '../shared/types';
import { PIECE_KINDS, exitMask, groupsOf } from '../engine/pieces';
import { TUNING } from '../engine/tuning';

export const CELLS = GRID * GRID;
export const KIND_IDX: Record<PieceKind, number> = {} as Record<PieceKind, number>;
PIECE_KINDS.forEach((k, i) => { KIND_IDX[k] = i; });
const NK = PIECE_KINDS.length;
const K_HALT = KIND_IDX.halt, K_BRIDGE = KIND_IDX.bridge, K_TS = KIND_IDX.tunnelS, K_TC = KIND_IDX.tunnelC;
const K_SWITCH = KIND_IDX.switch, K_CROSS = KIND_IDX.cross;

/** EXIT[k*4+r] = exit bitmask, GM[(k*4+r)*2+g] = group bitmask, GOF[(k*4+r)*4+d] = group index holding exit d or -1. */
export const EXIT = new Uint8Array(NK * 4);
const GM = new Uint8Array(NK * 8);
const GOF = new Int8Array(NK * 16).fill(-1);
for (let k = 0; k < NK; k++) {
  for (let r = 0; r < 4; r++) {
    EXIT[k * 4 + r] = exitMask(PIECE_KINDS[k], r as Rot);
    const gs = groupsOf(PIECE_KINDS[k], r as Rot);
    gs.forEach((g, gi) => {
      for (const d of g) { GM[(k * 4 + r) * 2 + gi] |= 1 << d; GOF[(k * 4 + r) * 4 + d] = gi; }
    });
  }
}
const OPP = [2, 3, 0, 1];
export const COLOR_IDX: Record<Color, number> = { r: 0, g: 1, b: 2, y: 3 };

export interface FastMap {
  map: MapDef;
  terrain: Uint8Array;     // 0 plain, 1 lake, 2 forest
  hub: Uint8Array;         // station or depot
  stationIdx: Int8Array;   // index into map.stations, or -1
  nb: Int8Array;           // CELLS*4, -1 off board
  depot: number;
  hog: number;
  stCells: number[];
  stColour: number[];
  colourCells: [number, number][];
}
const FM_CACHE = new WeakMap<MapDef, FastMap>();
export function fastMap(map: MapDef): FastMap {
  let fm = FM_CACHE.get(map);
  if (fm) return fm;
  const terrain = new Uint8Array(CELLS), hub = new Uint8Array(CELLS), stationIdx = new Int8Array(CELLS).fill(-1);
  const nb = new Int8Array(CELLS * 4).fill(-1);
  for (let c = 0; c < CELLS; c++) {
    const ch = map.rows[Math.floor(c / GRID)]?.[c % GRID] ?? '.';
    terrain[c] = ch === '~' ? 1 : ch === '^' ? 2 : 0;
    const x = c % GRID, y = Math.floor(c / GRID);
    if (y > 0) nb[c * 4] = c - GRID;
    if (x < GRID - 1) nb[c * 4 + 1] = c + 1;
    if (y < GRID - 1) nb[c * 4 + 2] = c + GRID;
    if (x > 0) nb[c * 4 + 3] = c - 1;
  }
  const stCells: number[] = [], stColour: number[] = [];
  const colourCells: [number, number][] = [[-1, -1], [-1, -1], [-1, -1], [-1, -1]];
  let hog = -1;
  map.stations.forEach((s, i) => {
    hub[s.cell] = 1; stationIdx[s.cell] = i;
    stCells.push(s.cell); stColour.push(COLOR_IDX[s.color]);
    const cc = colourCells[COLOR_IDX[s.color]];
    if (cc[0] < 0) cc[0] = s.cell; else cc[1] = s.cell;
    if (s.place === 'hogwarts') hog = s.cell;
  });
  hub[map.depot] = 1;
  fm = { map, terrain, hub, stationIdx, nb, depot: map.depot, hog, stCells, stColour, colourCells };
  FM_CACHE.set(map, fm);
  return fm;
}

/** Mutable board. Pieces are removed in LIFO order only (`pop`). */
export class Work {
  kind = new Int8Array(CELLS).fill(-1);
  rot = new Uint8Array(CELLS);
  floo = new Uint8Array(CELLS);
  willow = new Uint8Array(CELLS);
  cells = new Int16Array(CELLS);
  n = 0;
  floos = new Int16Array(8);
  nf = 0;
  constructor(public fm: FastMap) {}
  static from(fm: FastMap, board: BoardState): Work {
    const w = new Work(fm);
    for (const p of board.pieces) w.push(p.cell, KIND_IDX[p.kind], p.rot);
    for (const c of board.floo) w.pushFloo(c);
    for (const c of board.willows) w.willow[c] = 1;
    return w;
  }
  clone(): Work {
    const o = new Work(this.fm);
    o.kind.set(this.kind); o.rot.set(this.rot); o.floo.set(this.floo); o.willow.set(this.willow);
    o.cells.set(this.cells); o.n = this.n; o.floos.set(this.floos); o.nf = this.nf;
    return o;
  }
  push(cell: number, k: number, r: number): void {
    this.kind[cell] = k; this.rot[cell] = r; this.cells[this.n++] = cell;
  }
  pop(): void {
    const c = this.cells[--this.n];
    this.kind[c] = -1;
  }
  pushFloo(cell: number): void { this.floo[cell] = 1; this.floos[this.nf++] = cell; }
  popFloo(): void { this.floo[this.floos[--this.nf]] = 0; }
}

/** open[c] = sides d of empty cell c whose neighbour is a hub or a piece with an exit facing c. */
export function computeOpen(w: Work, open: Uint8Array): void {
  const { nb, hub } = w.fm;
  for (let c = 0; c < CELLS; c++) {
    if (w.kind[c] >= 0 || hub[c]) { open[c] = 0; continue; }
    let m = 0;
    for (let d = 0; d < 4; d++) {
      const n = nb[c * 4 + d];
      if (n < 0) continue;
      if (hub[n] || (w.kind[n] >= 0 && (EXIT[w.kind[n] * 4 + w.rot[n]] & (1 << OPP[d])))) m |= 1 << d;
    }
    open[c] = m;
  }
}

/** Terrain rule of 1.4 for placing kind k on an empty cell. */
export function terrainOk(w: Work, k: number, cell: number): boolean {
  const t = w.fm.terrain[cell];
  if (k === K_TS || k === K_TC) return t === 2 || t === 0;
  if (w.willow[cell]) return false;
  if (k === K_BRIDGE) return t === 1 || t === 0;
  return t === 0;
}

export interface FastAnalysis {
  vis: Uint8Array;         // node reached from the depot (+ Floo stations); node = cell*2 + group
  cellN: Uint8Array;       // cell is in N (hub, or some piece group)
  stationsInN: number;
  deliveringMask: number;  // bit per colour
  delivering: number;
  halts: number;
  piecesInN: number;
  loose: number;
  looseCell: Uint8Array;
}
export function newAnalysis(): FastAnalysis {
  return { vis: new Uint8Array(CELLS * 2), cellN: new Uint8Array(CELLS), stationsInN: 0, deliveringMask: 0, delivering: 0,
    halts: 0, piecesInN: 0, loose: 0, looseCell: new Uint8Array(CELLS) };
}

const STACK = new Int16Array(CELLS * 2 + 8);

/** Flood over group nodes. `starts` are node ids; cell `blocked` is never entered (-1 = none). */
export function flood(w: Work, vis: Uint8Array, starts: ArrayLike<number>, nStarts: number, blocked: number): void {
  const { nb, hub } = w.fm;
  let sp = 0;
  for (let i = 0; i < nStarts; i++) {
    const s = starts[i];
    if (!vis[s]) { vis[s] = 1; STACK[sp++] = s; }
  }
  while (sp > 0) {
    const node = STACK[--sp];
    const c = node >> 1, gi = node & 1;
    const isHub = hub[c] === 1;
    const km = isHub ? 15 : GM[(w.kind[c] * 4 + w.rot[c]) * 2 + gi];
    for (let d = 0; d < 4; d++) {
      if (!(km & (1 << d))) continue;
      const n = nb[c * 4 + d];
      if (n < 0 || n === blocked) continue;
      let to = -1;
      if (hub[n]) {
        if (!isHub) to = n * 2;
      } else if (w.kind[n] >= 0) {
        const gj = GOF[(w.kind[n] * 4 + w.rot[n]) * 4 + OPP[d]];
        if (gj >= 0) to = n * 2 + gj;
      }
      if (to >= 0 && !vis[to]) { vis[to] = 1; STACK[sp++] = to; }
    }
  }
}

const START = new Int16Array(16);

export function analyzeFast(w: Work, out: FastAnalysis, withFloo = true): void {
  const { fm } = w;
  out.vis.fill(0);
  START[0] = fm.depot * 2;
  let ns = 1;
  if (withFloo) for (let i = 0; i < w.nf; i++) START[ns++] = w.floos[i] * 2;
  flood(w, out.vis, START, ns, -1);
  const vis = out.vis;
  out.stationsInN = 0; out.halts = 0; out.piecesInN = 0; out.loose = 0;
  out.looseCell.fill(0);
  for (let i = 0; i < fm.stCells.length; i++) if (vis[fm.stCells[i] * 2]) out.stationsInN++;
  out.cellN.fill(0);
  out.cellN[fm.depot] = 1;
  for (const c of fm.stCells) if (vis[c * 2]) out.cellN[c] = 1;
  const { nb, hub } = fm;
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i];
    const k = w.kind[c];
    if (vis[c * 2] || vis[c * 2 + 1]) {
      out.cellN[c] = 1; out.piecesInN++;
      if (k === K_HALT) out.halts++;
    }
    const m = EXIT[k * 4 + w.rot[c]];
    for (let d = 0; d < 4; d++) {
      if (!(m & (1 << d))) continue;
      const n = nb[c * 4 + d];
      let ok = false;
      if (n >= 0) ok = hub[n] === 1 || (w.kind[n] >= 0 && (EXIT[w.kind[n] * 4 + w.rot[n]] & (1 << OPP[d])) !== 0);
      if (!ok) { out.loose++; out.looseCell[c] = 1; }
    }
  }
  let mask = 0, cnt = 0;
  for (let col = 0; col < 4; col++) {
    const [a, b] = fm.colourCells[col];
    if (a >= 0 && b >= 0 && vis[a * 2] && vis[b * 2]) { mask |= 1 << col; cnt++; }
  }
  out.deliveringMask = mask; out.delivering = cnt;
}

const DIST = new Float32Array(CELLS);
const QUEUE = new Int16Array(CELLS * 8);
export const INF = 999;

/** need[c] (PLAN 4.1): cheapest walk from c to N; empty plain 1, empty lake/forest/willow 3, other pieces 0, stations 0. */
export function computeNeed(w: Work, cellN: Uint8Array, out: Float32Array = DIST, pieceCost = 0, plainCost = 1, terrainCost = 3): Float32Array {
  const { nb, hub, terrain } = w.fm;
  let qh = 0, qt = 0;
  for (let c = 0; c < CELLS; c++) {
    if (cellN[c]) { out[c] = 0; QUEUE[qt++] = c; } else out[c] = INF;
  }
  const QM = QUEUE.length;
  qt %= QM;
  let inQ = qt - qh;
  while (inQ > 0) {
    const n = QUEUE[qh]; qh = (qh + 1) % QM; inQ--;
    // stepping onto n costs cost(n); relax each neighbour c: need[c] <= cost(n) + need[n]
    let cn: number;
    if (cellN[n] || hub[n]) cn = 0;
    else if (w.kind[n] >= 0) cn = pieceCost;
    else cn = terrain[n] === 0 && !w.willow[n] ? plainCost : terrainCost;
    const base = cn + out[n];
    for (let d = 0; d < 4; d++) {
      const c = nb[n * 4 + d];
      if (c < 0) continue;
      if (base < out[c]) {
        out[c] = base;
        QUEUE[(qh + inQ) % QM] = c; inQ++;
      }
    }
  }
  return out;
}

/** Order progress on prepared analysis; same formulas as engine `orderProgress` (tested to match). */
export interface ProgressScratch { track: FastAnalysis; hasTrack: boolean }
const SCR_VIS = new Uint8Array(CELLS * 2);
const ATT = new Int16Array(4);
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const frac = (n: number, of: number): number => clamp01(n / of);
const manhattan = (a: number, b: number): number =>
  Math.abs((a % GRID) - (b % GRID)) + Math.abs(Math.floor(a / GRID) - Math.floor(b / GRID));

export function progressFast(id: OrderId, w: Work, an: FastAnalysis): number {
  const fm = w.fm;
  let fulfilled = false, raw = 0;
  switch (id) {
    case 'twoLines': fulfilled = an.delivering >= TUNING.ORDER_N.twoLines; raw = frac(an.delivering, TUNING.ORDER_N.twoLines); break;
    case 'fourColours': fulfilled = an.delivering >= 4; raw = frac(an.delivering, 4); break;
    case 'sixStations': fulfilled = an.stationsInN >= TUNING.ORDER_N.sixStations; raw = frac(an.stationsInN, TUNING.ORDER_N.sixStations); break;
    case 'twoBridges': case 'twoTunnels': {
      let n = 0;
      for (let i = 0; i < w.n; i++) {
        const c = w.cells[i], k = w.kind[c];
        if (!an.vis[c * 2]) continue;
        if (id === 'twoBridges' ? (k === K_BRIDGE && fm.terrain[c] === 1) : ((k === K_TS || k === K_TC) && (fm.terrain[c] === 2 || w.willow[c]))) n++;
      }
      const need = id === 'twoBridges' ? TUNING.ORDER_N.twoBridges : TUNING.ORDER_N.twoTunnels;
      fulfilled = n >= need; raw = frac(n, need); break;
    }
    case 'junctions': {
      let full = 0, partial = 0;
      for (let i = 0; i < w.n; i++) {
        const c = w.cells[i], k = w.kind[c];
        if ((k === K_SWITCH || k === K_CROSS) && an.vis[c * 2]) { if (an.looseCell[c]) partial++; else full++; }
      }
      fulfilled = full >= TUNING.ORDER_N.junctions; raw = frac(full + 0.5 * partial, TUNING.ORDER_N.junctions); break;
    }
    case 'longLine': fulfilled = an.piecesInN >= TUNING.ORDER_LONG_N; raw = frac(an.piecesInN, TUNING.ORDER_LONG_N); break;
    case 'threeHalts': fulfilled = an.halts >= TUNING.ORDER_N.threeHalts; raw = frac(an.halts, TUNING.ORDER_N.threeHalts); break;
    case 'tidy': {
      const ok = an.loose <= 1;
      fulfilled = an.piecesInN >= TUNING.ORDER_TIDY_N && ok;
      raw = frac(an.piecesInN, TUNING.ORDER_TIDY_N) * (ok ? 1 : 0.7); break;
    }
    case 'square': {
      let best = 0;
      for (const s of fm.stCells) {
        let sides = 0;
        for (let d = 0; d < 4; d++) {
          const n = fm.nb[s * 4 + d];
          if (n >= 0 && w.kind[n] >= 0 && (EXIT[w.kind[n] * 4 + w.rot[n]] & (1 << OPP[d])) && an.cellN[n]) sides++;
        }
        if (sides > best) best = sides;
      }
      fulfilled = best >= 3; raw = frac(best, 3); break;
    }
    case 'directHogwarts': {
      let vis = an.vis;
      if (w.nf > 0) { vis = SCR_VIS; vis.fill(0); START[0] = fm.depot * 2; flood(w, vis, START, 1, -1); }
      if (vis[fm.hog * 2]) { fulfilled = true; raw = 1; break; }
      let best = 2 * (GRID - 1);
      for (let c = 0; c < CELLS; c++) if (vis[c * 2] || vis[c * 2 + 1]) { const m = manhattan(c, fm.hog); if (m < best) best = m; }
      raw = 0.9 * (1 - best / (2 * (GRID - 1))); break;
    }
    case 'hogwartsLoop': {
      let na = 0;
      for (let d = 0; d < 4; d++) {
        const n = fm.nb[fm.hog * 4 + d];
        if (n < 0 || w.kind[n] < 0) continue;
        const gi = GOF[(w.kind[n] * 4 + w.rot[n]) * 4 + OPP[d]];
        if (gi >= 0) ATT[na++] = n * 2 + gi;
      }
      for (let i = 0; i < na - 1 && !fulfilled; i++) {
        SCR_VIS.fill(0);
        START[0] = ATT[i];
        flood(w, SCR_VIS, START, 1, fm.hog);
        for (let j = i + 1; j < na; j++) if (SCR_VIS[ATT[j]]) { fulfilled = true; break; }
      }
      raw = fulfilled ? 1 : na >= 2 ? 0.6 : na === 1 ? 0.3 : 0; break;
    }
    default: break;
  }
  return fulfilled ? 1 : Math.min(0.95, clamp01(raw));
}
