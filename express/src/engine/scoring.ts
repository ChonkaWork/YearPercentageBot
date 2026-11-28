import { DELIVERY, HALT, LOOSE_END, ORDER_FIRST, ORDER_SECOND } from '../shared/constants';
import type { FinalScore, GameState, RoundScore, Seat } from '../shared/types';
import { analyze } from './graph';

/**
 * Pure. Order points use both players' `ordersDone`: an order whose `ordersDone` equals the current round for this seat
 * pays ORDER_FIRST unless the opponent finished it in an earlier round (then ORDER_SECOND).
 * Call after `ordersDone` of both seats was updated for the round (as endRound does).
 */
export function scoreRound(g: GameState, seat: Seat): RoundScore {
  const p = g.players[seat];
  const opp = g.players[seat === 0 ? 1 : 0];
  const a = analyze(g.maps[seat], p.board);
  const deliveries = a.delivering.length * DELIVERY;
  const halts = a.haltsInN * HALT;
  const orders: { id: typeof g.orders[number]; points: number }[] = [];
  for (const id of g.orders) {
    if (p.ordersDone[id] !== g.round) continue;
    const theirs = opp.ordersDone[id];
    orders.push({ id, points: theirs !== undefined && theirs < g.round ? ORDER_SECOND : ORDER_FIRST });
  }
  const total = deliveries + halts + orders.reduce((s, o) => s + o.points, 0);
  return { round: g.round, deliveries, colours: a.delivering, halts, orders, total };
}

export function finalScore(g: GameState, seat: Seat): FinalScore {
  const p = g.players[seat];
  const rounds = p.rounds.reduce((s, r) => s + r.total, 0);
  const looseEnds = analyze(g.maps[seat], p.board).looseEnds.length * LOOSE_END;
  return { rounds, looseEnds, total: Math.max(0, rounds - looseEnds) };
}

/** Winner by 1.7: total, then colours delivering, fewer loose ends, more pieces in N, else a shared win. */
export function decideWinner(g: GameState): Seat | 'tie' {
  const f = [finalScore(g, 0), finalScore(g, 1)];
  if (f[0].total !== f[1].total) return f[0].total > f[1].total ? 0 : 1;
  const a = [analyze(g.maps[0], g.players[0].board), analyze(g.maps[1], g.players[1].board)];
  if (a[0].delivering.length !== a[1].delivering.length) return a[0].delivering.length > a[1].delivering.length ? 0 : 1;
  if (a[0].looseEnds.length !== a[1].looseEnds.length) return a[0].looseEnds.length < a[1].looseEnds.length ? 0 : 1;
  if (a[0].piecesInN !== a[1].piecesInN) return a[0].piecesInN > a[1].piecesInN ? 0 : 1;
  return 'tie';
}
