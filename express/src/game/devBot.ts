// A simple greedy player for the dev session and for `__chuh.playRound()` until WS5 points both at `src/ai`.
// Pure given the rng: for the current phase it returns the intents of one full turn (a willow pick, or every die and `done`).
import { analyze, applyIntent, hasLegalAction, legalActions, legalWillowCells, usedDice } from '../engine';
import type { Action, BoardState, GameState, Intent, MapDef, Seat } from '../shared/types';

const manhattan = (a: number, b: number): number => Math.abs((a % 7) - (b % 7)) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7));

function value(map: MapDef, board: BoardState): number {
  const a = analyze(map, board);
  let v = a.delivering.length * 40 + a.stationsInN.length * 8 + a.piecesInN * 2 + a.haltsInN * 4 - a.looseEnds.length * 1.2;
  const open = map.stations.filter((s) => !a.stationsInN.includes(s.cell)).map((s) => s.cell);
  if (open.length > 0) {
    let best = 12;
    a.network.forEach((inN, c) => {
      if (!inN) return;
      for (const o of open) best = Math.min(best, manhattan(c, o));
    });
    v -= best * 2;
  }
  return v;
}

export function botTurn(g: GameState, seat: Seat, rng: () => number): Intent[] {
  const other: Seat = seat === 0 ? 1 : 0;
  if (g.phase === 'willow') {
    if (g.players[seat].willowPick !== null) return [];
    const cells = legalWillowCells(g, other);
    return cells.length ? [{ t: 'willow', cell: cells[Math.floor(rng() * cells.length)] }] : [];
  }
  if (g.phase !== 'place' || g.players[seat].done) return [];
  const out: Intent[] = [];
  let s = g;
  for (let guard = 0; guard < 8; guard++) {
    const used = usedDice(s.players[seat], s.dice);
    let best: { a: Action; v: number } | null = null;
    for (let d = 0; d < 4; d++) {
      if (used[d] || !hasLegalAction(s, seat, d as 0 | 1 | 2 | 3)) continue;
      for (const a of legalActions(s, seat, d as 0 | 1 | 2 | 3)) {
        const r = applyIntent(s, seat, { t: 'act', action: a });
        if (!r.ok) continue;
        const v = value(s.maps[seat], r.state.players[seat].board) + rng() * 0.6;
        if (!best || v > best.v) best = { a, v };
      }
      if (best) break; // dice are used in order; the first die with a move is placed first
    }
    if (!best) break;
    const intent: Intent = { t: 'act', action: best.a };
    const r = applyIntent(s, seat, intent);
    if (!r.ok) break;
    s = r.state;
    out.push(intent);
  }
  out.push({ t: 'done' });
  return out;
}
