// What a phone receives (docs/PLAN.md 7.3): the state without the seed, the generator, the order of the deck and the order
// of the job pile. Both seats get the same picture; only `you` and `yourTurn` differ.
import { CARDS, isCake } from '../content/cards.ts';
import type { Camp, GameState, GameView, LogEntry, Rules, Seat } from '../shared/types.ts';
import { resultOf } from './engine.ts';
import { countRoles } from './rules.ts';

function camp(c: Camp): Camp { return { home: c.home.slice(), score: c.score, done: c.done.slice() }; }

export function viewFor(rules: Rules, s: GameState, seat: Seat): GameView {
  return {
    v: 1, game: s.game, phase: s.phase, you: seat, turn: s.turn, yourTurn: s.phase === 'play' && s.turn === seat,
    opener: s.opener, turnNo: s.turnNo,
    deckLeft: s.deck.length, deckTotal: CARDS.length - rules.rowStart,
    deck: { people: countRoles(s.deck), cakes: s.deck.filter(isCake).length },
    pileLeft: s.pile.length,
    row: s.row.slice(), tasks: s.tasks.slice(), gone: s.gone.slice(), camps: [camp(s.camps[0]), camp(s.camps[1])],
    flipsLeft: s.flipsLeft, lastRound: s.lastRound,
    log: s.log.map((e): LogEntry => ({ ...e })), seq: s.seq, again: [s.again[0], s.again[1]],
    result: s.phase === 'done' ? resultOf(rules, s) : null,
  };
}
