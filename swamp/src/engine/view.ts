// What a phone receives: the state without the order of the bag (docs/PLAN.md 5).
import { tileOf } from '../content/tiles';
import { RULES } from '../shared/constants';
import type { GameState, GameView, Seat } from '../shared/types';
import { turnOf } from './engine';
import { gridOf, scoreGrid } from './land';
import { resultOf } from './result';

export function viewFor(s: GameState, seat: Seat): GameView {
  return {
    v: 1, setId: s.setId, game: s.game, phase: s.phase, seat, rules: RULES,
    options: { ...s.options }, ready: [...s.ready], first: s.first, round: s.round,
    row: s.row.map((r) => ({ ...r })), nextRow: s.nextRow.slice(), order: s.order.slice(), pick: s.pick,
    turn: turnOf(s),
    lands: [s.lands[0].map((p) => ({ ...p })), s.lands[1].map((p) => ({ ...p }))],
    drowned: [s.drowned[0].slice(), s.drowned[1].slice()],
    scores: [scoreGrid(gridOf(s.lands[0], tileOf)), scoreGrid(gridOf(s.lands[1], tileOf))],
    deckLeft: s.deck.length,
    last: s.last ? { ...s.last, placed: s.last.placed ? { ...s.last.placed } : null } : null,
    again: [...s.again],
    result: s.phase === 'done' ? resultOf(s) : null,
  };
}
