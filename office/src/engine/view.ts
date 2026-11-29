// Redaction (docs/PLAN.md 6): everything one phone may know. Built field by field.
import { RULES } from '../shared/constants';
import type { GameState, GameView, Seat, Unit } from '../shared/types';

const unit = (u: Unit): Unit => ({ uid: u.uid, id: u.id, gold: u.gold, atk: u.atk, hp: u.hp, kw: [...u.kw], temp: [...u.temp] });

export function viewFor(s: GameState, seat: Seat): GameView {
  const p = s.players[seat];
  const o = s.players[seat === 0 ? 1 : 0];
  const oppSeat: Seat = seat === 0 ? 1 : 0;
  return {
    v: 1, phase: s.phase, round: s.round, seat,
    start: [s.start[0], s.start[1]],
    me: {
      branch: p.branch, health: p.health, floor: p.floor, upCost: p.floor < 5 ? p.upCost : null,
      coins: p.coins, staffCost: Math.max(0, RULES.staffCost - p.discount),
      board: p.board.map(unit),
      hand: [...p.hand], played: [...p.played],
      deck: [...p.deck].sort(), discard: [...p.discard].sort(),
      staff: [...p.staff], cards: [...p.cards],
      frozen: p.frozen, freeRefresh: p.freeRefresh, shredded: p.shredded,
      events: p.events.map((e) => e.card),
      bonus: p.bonus ? [...p.bonus] : null,
      ready: p.ready,
    },
    opp: {
      branch: o.branch, health: o.health, ready: o.ready,
      floor: s.phase === 'done' ? o.floor : s.battle ? s.battle.floors[oppSeat] : 1,
      board: s.battle ? s.battle.start[oppSeat].map((u) => ({ ...u, kw: [...u.kw] })) : [],
    },
    battle: s.battle && !p.seen ? s.battle : null,
    history: s.history.map((h) => ({ ...h })),
    winner: s.winner,
    again: [s.again[0], s.again[1]],
  };
}
