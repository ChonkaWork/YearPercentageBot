// Board evaluation for the bots (PLAN-V2 5.1): my estimated final total from my own board in round r.
import { ROUNDS2 } from '../shared/constants2';
import type { Seat } from '../shared/types';
import type { Game2State, QuestId } from '../shared/types2';
import { netPoints, redactFor2, TUNING2 } from '../engine2';
import {
  FACING, FastAnalysis, GOF, NB, QuestScratch, Work, analyzeFast, fastLayout, lens, longestFast, popcount, progressFast,
} from './fast';
import { DEFAULT_WEIGHTS2 } from './weights';
import type { Weights2 } from './weights';

/** What does not change while one player plans one round. */
export interface EvalCtx {
  round: number;
  /** Rounds left after this one. */
  L: number;
  w: Weights2;
  /** My unfulfilled quests with the reward of fulfilling them now. */
  quests: { id: QuestId; reward: number }[];
  /** The opponent's longest rail and road on the visible (redacted) board. */
  oppRail: number;
  oppRoad: number;
  /** Specials I have used before this round's plan. */
  specialsUsed: number;
  salt: number;
}

const QS = new QuestScratch();
QS.cap = 1500;
const D_RAIL = new Int16Array(49), D_ROAD = new Int16Array(49);
const QUEUE = new Uint8Array(64);
const MARK = new Uint8Array(49);
const INF = 999;
const NEED = new Int16Array(98);
const tr: number[] = [], td: number[] = [];

export function evalCtx(g: Game2State, seat: Seat, w: Weights2 = DEFAULT_WEIGHTS2): EvalCtx {
  const me = g.players[seat], opp = g.players[seat === 0 ? 1 : 0];
  const quests: EvalCtx['quests'] = [];
  for (const id of g.quests) {
    if (me.questsDone[id] !== undefined) continue;
    quests.push({ id, reward: opp.questsDone[id] !== undefined ? TUNING2.QUEST_SECOND : TUNING2.QUEST_FIRST });
  }
  // The opponent's board as I can see it (this round's pieces of theirs are hidden).
  const view = redactFor2(g, seat).players[seat === 0 ? 1 : 0];
  const fl = fastLayout(g.layout);
  const ow = Work.from(fl, view.pieces);
  const tmp = new Int8Array(64);
  const oppRail = longestFast(ow, 1, 4000, tmp), oppRoad = longestFast(ow, 2, 4000, tmp);
  // specials already placed this round count as used in the baseline of `evalWork`'s spExtra, so subtract this round's
  const placedNow = me.pending.filter((a) => a.t === 'special').length;
  return {
    round: g.round, L: ROUNDS2 - g.round, w, quests, oppRail, oppRoad,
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

const RAIL_SLOTS = (w: Work): number => {
  let m = 0;
  for (let s = 0; s < 10; s++) if (w.fl.slotNet[s] === 1) m |= 1 << s;
  return m;
};

/** Network potential: the value of joining the other components and bare exits to my best network. */
function potential(w: Work, an: FastAnalysis, ctx: EvalCtx): number {
  const wt = ctx.w;
  const best = an.bestRoot;
  if (best < 0) return 0;
  const railOnly = wt.railOnly === true;
  const slotMask = railOnly ? RAIL_SLOTS(w) : 1023;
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
        if (n < 0 || w.shp[n] >= 0) continue;
        (FACING[si * 4 + d] === 1 ? tr : td).push(n);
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
        if (n < 0 || w.shp[n] >= 0) continue;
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
  for (let s = 0; s < 10; s++) {
    if (an.exitRoot[s] >= 0 || !((slotMask >> s) & 1)) continue;
    const c = w.fl.slotCell[s];
    if (w.shp[c] >= 0) continue;
    add(1, needAt(c, w.fl.slotNet[s]));
  }
  return total;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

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

  // lines and ribbons
  QS.reset();
  const needLines = wt.line !== 0 || wt.lineOpen !== 0 || wt.ribbon !== 0 || ctx.quests.some((q) => q.id === 'longBoth');
  if (needLines) {
    lens(w, QS);
    const rl = QS.railLen, dl = QS.roadLen;
    const railOnly = wt.railOnly === true;
    total += wt.line * (rl + (railOnly ? 0 : dl));
    if (wt.lineOpen !== 0) {
      const o = lineOpenEnds(w, 1, QS.rail, rl) + (railOnly ? 0 : lineOpenEnds(w, 2, QS.road, dl));
      total += wt.lineOpen * o * Math.min(L, 3);
    }
    if (wt.ribbon !== 0) {
      const rib = (mine: number, opp: number): number => (mine < TUNING2.RIBBON_MIN - L ? 0 : wt.ribbon * TUNING2.RIBBON * clamp(0.5 + (mine - opp) / 4, 0, 1));
      total += rib(rl, ctx.oppRail);
      if (!railOnly) total += rib(dl, ctx.oppRoad);
    }
  }

  // castle
  if (wt.castle !== 0 || wt.castleReach !== 0) {
    total += wt.castle * TUNING2.CASTLE_CELL * an.litCount;
    if (an.litCount === 9) total += wt.castle * TUNING2.CASTLE_FULL;
    else if (wt.castleReach !== 0) {
      MARK.fill(0);
      let reach = 0;
      for (let i = 0; i < w.n; i++) {
        const c = w.cells[i], si = w.shp[c];
        for (let d = 0; d < 4; d++) {
          const g = GOF[si * 4 + d];
          if (g < 0) continue;
          const n = NB[c * 4 + d];
          if (n < 0 || w.shp[n] >= 0 || MARK[n]) continue;
          if (n < 16 || n > 32) continue;
          const x = n % 7, y = (n - x) / 7;
          if (x < 2 || x > 4 || y < 2 || y > 4) continue;
          if (an.mask[an.root[c * 2 + g]] === 0) continue;
          MARK[n] = 1; reach++;
        }
      }
      total += wt.castleReach * reach;
    }
  }

  // quests
  if (wt.quest !== 0) {
    for (const q of ctx.quests) {
      const p = progressFast(q.id, w, an, QS);
      total += wt.quest * q.reward * p * p;
    }
  }

  // loose ends: ends facing an occupied cell's blank side can never be closed
  const wl = wt.loose[Math.min(round, wt.loose.length - 1)];
  total -= TUNING2.LOOSE2 * (wl * (an.loose - an.loosePerm) + Math.max(1, wl) * an.loosePerm);

  // specials held
  if (!wt.noSpecials) total += wt.specialHold * Math.max(0, Math.min(TUNING2.SPECIALS_PER_GAME - ctx.specialsUsed - spExtra, L));

  if (wt.mobility !== 0 && round <= 5) total += wt.mobility * Math.min(an.openEnds, 6);

  if (wt.noise !== 0) {
    let h = Math.imul(w.h1 ^ ctx.salt, 0x85ebca6b) ^ w.h2;
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    h ^= h >>> 13;
    total += wt.noise * (((h >>> 0) / 4294967296) * 2 - 1);
  }
  return total;
}

/** `evaluate2(g, seat, w)` of PLAN-V2 5.1: the value of seat's current board in the current round. */
export function evaluate2(g: Game2State, seat: Seat, w: Weights2 = DEFAULT_WEIGHTS2): number {
  const work = Work.from(fastLayout(g.layout), g.players[seat].pieces);
  const ctx = evalCtx(g, seat, w);
  return evalWork(work, ctx, 0);
}
