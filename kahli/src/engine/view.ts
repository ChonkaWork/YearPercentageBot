// What a phone receives (docs/PLAN.md 5.3): the state without the order of the bag, the seed and the generator.
// Both seats get the same picture; only `you` and `yourTurn` differ.
import type { Board, GameState, GameView, Rules, Seat } from '../shared/types.ts';
import { resultOf } from './engine.ts';
import { countOf, nextFullShelf } from './rules.ts';

function board(b: Board): Board {
  return { shelves: b.shelves.map((x) => ({ color: x.color, n: x.n })), wall: b.wall.map((r) => r.slice()), floor: b.floor.slice(),
    score: b.score, gained: b.gained, lost: b.lost };
}

export function viewFor(rules: Rules, s: GameState, seat: Seat): GameView {
  const waiting = s.phase === 'wall' && s.free;
  return {
    v: 1, game: s.game, free: s.free, phase: s.phase, round: s.round, you: seat, turn: s.turn,
    yourTurn: s.phase === 'draft' && s.turn === seat, first: s.first, opener: s.opener, lastRound: s.lastRound,
    trays: s.trays.map((t) => t.slice()), center: { ...s.center }, rooster: s.rooster,
    bag: countOf(s.bag), bagLeft: s.bag.length, box: { ...s.box },
    players: [board(s.players[0]), board(s.players[1])],
    toPlace: [waiting ? nextFullShelf(rules, s.players[0]) : null, waiting ? nextFullShelf(rules, s.players[1]) : null],
    log: s.log.map((e) => ({ ...e })), seq: s.seq, again: [s.again[0], s.again[1]],
    result: s.phase === 'done' ? resultOf(rules, s) : null,
  };
}
