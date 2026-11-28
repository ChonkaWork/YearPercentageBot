// Board evaluation for the bots (PLAN 4.1).
import { ROUNDS } from '../shared/constants';
import { TUNING } from '../engine/tuning';
import type { GameState, OrderId, Seat } from '../shared/types';
import { CELLS, INF, Work, analyzeFast, computeNeed, fastMap, newAnalysis, progressFast } from './fast';
import type { FastAnalysis } from './fast';
import { DEFAULT_WEIGHTS } from './weights';
import type { Weights } from './weights';

/** What does not change during one player's turn. */
export interface EvalCtx {
  round: number;
  /** Orders this seat has not fulfilled yet, with the reward of fulfilling them now. */
  orders: { id: OrderId; reward: number }[];
  w: Weights;
}

export function evalCtx(g: GameState, seat: Seat, w: Weights = DEFAULT_WEIGHTS): EvalCtx {
  const me = g.players[seat], opp = g.players[seat === 0 ? 1 : 0];
  const orders: EvalCtx['orders'] = [];
  for (const id of g.orders) {
    if (me.ordersDone[id] !== undefined) continue;
    orders.push({ id, reward: opp.ordersDone[id] !== undefined ? TUNING.ORDER_SECOND : TUNING.ORDER_FIRST });
  }
  return { round: g.round, orders, w };
}

const AN = newAnalysis();

/** Value of a working board for the context's round. Reuses module scratch buffers (not re-entrant, which is fine). */
export function evalWork(work: Work, ctx: EvalCtx, an: FastAnalysis = AN): number {
  const { w, round } = ctx;
  const fm = work.fm;
  const L = ROUNDS - round + 1;
  analyzeFast(work, an);
  const need = computeNeed(work, an.cellN, undefined, w.pieceCost, w.plainCost, w.terrainCost);
  const { vis } = an;
  let total = 0;
  for (let col = 0; col < 4; col++) {
    const [a, b] = fm.colourCells[col];
    if (a < 0 || b < 0) continue;
    const cv = w.colour[col === 0 ? 'r' : col === 1 ? 'g' : col === 2 ? 'b' : 'y'];
    if (cv === 0) continue;
    if (vis[a * 2] && vis[b * 2]) total += w.delivery * TUNING.DELIVERY * L * cv;
    else {
      const eta = Math.ceil((need[a] + need[b]) / w.piecesPerRound);
      total += w.future * TUNING.DELIVERY * Math.max(0, L - eta) * cv;
    }
  }
  total += w.halt * TUNING.HALT * an.halts * L;
  total -= w.loose[Math.min(round, w.loose.length - 1)] * TUNING.LOOSE_END * an.loose;
  for (const o of ctx.orders) {
    const p = progressFast(o.id, work, an);
    total += w.order * o.reward * p * p;
  }
  if (w.mobility !== 0) {
    let free = 0;
    for (let c = 0; c < CELLS && free < 6; c++) {
      if (work.kind[c] >= 0 || fm.hub[c] || fm.terrain[c] !== 0 || work.willow[c]) continue;
      for (let d = 0; d < 4; d++) {
        const n = fm.nb[c * 4 + d];
        if (n >= 0 && an.cellN[n]) { free++; break; }
      }
    }
    total += w.mobility * Math.min(6, free);
  }
  return total;
}

/** `evaluate(g, seat, w)` of PLAN 4.1: the value of seat's current board in the current round. */
export function evaluate(g: GameState, seat: Seat, w: Weights = DEFAULT_WEIGHTS): number {
  const work = Work.from(fastMap(g.maps[seat]), g.players[seat].board);
  return evalWork(work, evalCtx(g, seat, w));
}

/** Sum of need over stations not in N (willow targeting). */
export function totalNeed(work: Work): number {
  const an = newAnalysis();
  analyzeFast(work, an);
  const need = computeNeed(work, an.cellN);
  let s = 0;
  for (const c of work.fm.stCells) if (!an.cellN[c]) s += need[c] >= INF ? 50 : need[c];
  return s;
}
