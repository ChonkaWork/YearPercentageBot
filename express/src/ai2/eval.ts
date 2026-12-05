// Board evaluation for the bots (classic rules): my estimated final total from my own board in round r.
import { ROUNDS2 } from '../shared/constants2';
import type { Seat } from '../shared/types';
import type { Game2State } from '../shared/types2';
import { SPECIALS_PER_GAME } from '../shared/constants2';
import { netPoints, roundsOf } from '../engine2';
import {
  FACING, FastAnalysis, GOF, LineScratch, NB, Work, analyzeFast, fastLayout, lakeMin, lens, popcount, riverValue,
} from './fast';
import { DEFAULT_WEIGHTS2 } from './weights';
import type { Weights2 } from './weights';

/** What does not change while one player plans one round. */
export interface EvalCtx {
  round: number;
  /** Rounds left after this one. */
  L: number;
  w: Weights2;
  /** Specials I have used before this round's plan. */
  specialsUsed: number;
  salt: number;
  /** Expansions of the game: the river and lake terms are evaluated only when on. */
  rivers: boolean;
  lakes: boolean;
}

const QS = new LineScratch();
QS.cap = 1500;
const D_RAIL = new Int16Array(49), D_ROAD = new Int16Array(49);
const QUEUE = new Uint8Array(64);
const INF = 999;
const NEED = new Int16Array(98);
const tr: number[] = [], td: number[] = [];

export function evalCtx(g: Game2State, seat: Seat, w: Weights2 = DEFAULT_WEIGHTS2): EvalCtx {
  const me = g.players[seat];
  // specials already placed this round count as used in the baseline of `evalWork`'s spExtra, so subtract this round's
  const placedNow = me.pending.filter((a) => a.t === 'special').length;
  const total = roundsOf(g);
  return {
    // a 6-round game uses the last six entries of the per-round tables: its last round is as late as the 7th of the base game
    round: g.round + (ROUNDS2 - total), L: total - g.round, w,
    rivers: g.expansions.rivers, lakes: g.expansions.lakes,
    specialsUsed: me.specialsUsed.length - placedNow,
    salt: (Math.imul(g.seed | 0, 0x9e3779b1) ^ Math.imul(g.round * 2 + seat + 1, 0x85ebca6b)) | 0,
  };
}

const AN = new FastAnalysis();

/** BFS over empty cells from the given source cells; sources count 1, each step one more. */
function bfs(w: Work, srcs: number[], dist: Int16Array): void {
  dist.fill(INF);
  let head = 0, tail = 0;
  for (const s of srcs) if (dist[s] === INF) { dist[s] = 1; QUEUE[tail++] = s; }
  while (head < tail) {
    const c = QUEUE[head++];
    for (let d = 0; d < 4; d++) {
      const n = NB[c * 4 + d];
      if (n < 0 || w.shp[n] >= 0 || dist[n] !== INF) continue;
      dist[n] = dist[c] + 1;
      QUEUE[tail++] = n;
    }
  }
}

/** Network potential: the value of joining the other components and bare exits to my best network. */
function potential(w: Work, an: FastAnalysis, ctx: EvalCtx): number {
  const wt = ctx.w;
  const best = an.bestRoot;
  if (best < 0) return 0;
  const slotMask = 4095;
  const bestK = popcount(an.mask[best] & slotMask);
  if (bestK === 0) return 0;
  tr.length = 0; td.length = 0;
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i], si = w.shp[c];
    for (let g = 0; g < 2; g++) {
      const id = c * 2 + g;
      if (!an.on[id] || an.root[id] !== best) continue;
      for (let d = 0; d < 4; d++) {
        if (GOF[si * 4 + d] !== g) continue;
        const n = NB[c * 4 + d];
        const f = FACING[si * 4 + d];
        if (n < 0 || w.shp[n] >= 0 || f > 2) continue;
        (f === 1 ? tr : td).push(n);
      }
    }
  }
  if (tr.length === 0 && td.length === 0) return 0;
  bfs(w, tr, D_RAIL);
  bfs(w, td, D_ROAD);
  const tc = wt.transferCost;
  const horizon = wt.piecesPerRound * (ctx.L + 0.5);
  const needAt = (n: number, net: number): number => (net === 1 ? Math.min(D_RAIL[n], D_ROAD[n] + tc) : Math.min(D_ROAD[n], D_RAIL[n] + tc));
  let total = 0;
  const base = netPoints(bestK);
  const add = (k: number, need: number): void => {
    if (k <= 0 || need >= INF) return;
    const gain = netPoints(bestK + k) - base;
    total += wt.future * gain * Math.max(0, 1 - need / horizon);
  };
  // other components: cheapest open end
  for (let i = 0; i < an.nRoots; i++) NEED[an.roots[i]] = INF;
  for (let i = 0; i < w.n; i++) {
    const c = w.cells[i], si = w.shp[c];
    for (let g = 0; g < 2; g++) {
      const id = c * 2 + g;
      if (!an.on[id]) continue;
      const r = an.root[id];
      if (r === best || (an.mask[r] & slotMask) === 0) continue;
      for (let d = 0; d < 4; d++) {
        if (GOF[si * 4 + d] !== g) continue;
        const n = NB[c * 4 + d];
        if (n < 0 || w.shp[n] >= 0 || FACING[si * 4 + d] > 2) continue;
        const nd = needAt(n, FACING[si * 4 + d]);
        if (nd < NEED[r]) NEED[r] = nd;
      }
    }
  }
  for (let i = 0; i < an.nRoots; i++) {
    const r = an.roots[i];
    if (r !== best && NEED[r] < INF) add(popcount(an.mask[r] & slotMask), NEED[r]);
  }
  // bare exits
  for (let s = 0; s < 12; s++) {
    if (an.exitRoot[s] >= 0 || !((slotMask >> s) & 1)) continue;
    const c = w.fl.slotCell[s];
    if (w.shp[c] >= 0) continue;
    add(1, needAt(c, w.fl.slotNet[s]));
  }
  return total;
}

/** Open line ends: ends of the line (cells in `path`) that can still grow. */
function lineOpenEnds(w: Work, net: number, path: Int8Array, len: number): number {
  if (len === 0) return 0;
  const endOpen = (idx: number): number => {
    const c = path[idx], si = w.shp[c];
    let entry = -1;
    if (len > 1) {
      const nbCell = idx === 0 ? path[1] : path[len - 2];
      for (let d = 0; d < 4; d++) if (NB[c * 4 + d] === nbCell) entry = d;
    }
    for (let d = 0; d < 4; d++) {
      if (d === entry || FACING[si * 4 + d] !== net) continue;
      if (entry >= 0 && GOF[si * 4 + d] !== GOF[si * 4 + entry]) continue;
      const n = NB[c * 4 + d];
      if (n >= 0 && w.shp[n] < 0) return 1;
    }
    return 0;
  };
  return len === 1 ? endOpen(0) : endOpen(0) + endOpen(len - 1);
}

/** Value of a working board for the context's round; `spExtra` specials were placed in the current plan. */
export function evalWork(w: Work, ctx: EvalCtx, spExtra: number): number {
  const wt = ctx.w, L = ctx.L, round = ctx.round;
  const an = AN;
  analyzeFast(w, an, 0);
  let total = (wt.net ?? 1) * an.netPts;
  if (wt.future !== 0) total += potential(w, an, ctx);

  // longest rail and road
  QS.reset();
  if (wt.line !== 0 || wt.lineOpen !== 0) {
    lens(w, QS);
    const rl = QS.railLen, dl = QS.roadLen;
    total += wt.line * (rl + dl);
    if (wt.lineOpen !== 0) total += wt.lineOpen * (lineOpenEnds(w, 1, QS.rail, rl) + lineOpenEnds(w, 2, QS.road, dl)) * Math.min(L, 3);
  }

  // centre
  total += wt.centre * an.centreCount;

  // expansions
  if (ctx.rivers) total += wt.river * riverValue(w, wt.riverEdge * Math.min(L, 2) / 2);   // a path with one end at the edge may still reach the other: not in the last round
  if (ctx.lakes) total += wt.lake * lakeMin(w);

  // errors: an end facing an empty cell can still be closed, so it costs less early on
  const wl = wt.loose[Math.min(round, wt.loose.length - 1)];
  total -= wl * (an.loose - an.loosePerm) + Math.max(1, wl) * an.loosePerm;

  // specials held
  if (!wt.noSpecials) total += wt.specialHold * Math.max(0, Math.min(SPECIALS_PER_GAME - ctx.specialsUsed - spExtra, L));

  if (wt.mobility !== 0 && round <= 5) total += wt.mobility * Math.min(an.openEnds, 6);

  if (wt.noise !== 0) {
    let h = Math.imul(w.h1 ^ ctx.salt, 0x85ebca6b) ^ w.h2;
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    h ^= h >>> 13;
    total += wt.noise * (((h >>> 0) / 4294967296) * 2 - 1);
  }
  return total;
}

/** The value of seat's current board in the current round. */
export function evaluate2(g: Game2State, seat: Seat, w: Weights2 = DEFAULT_WEIGHTS2): number {
  const work = Work.from(fastLayout(g.layout), g.players[seat].pieces);
  const ctx = evalCtx(g, seat, w);
  return evalWork(work, ctx, 0);
}
