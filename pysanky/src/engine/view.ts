// What a phone receives (docs/PLAN.md 5.3): the state without the decks and without the other seat's blind reserves.
import type { GameState, GameView, LogEntry, PlayerView, ReservedView, Seat } from '../shared/types.ts';
import { tokenCount } from './cost.ts';
import { cardDef, discountsFor, pointsOf, resultOf, type Content } from './engine.ts';

export function viewFor(c: Content, s: GameState, seat: Seat): GameView {
  const open = s.phase === 'done';                 // after the game nothing is secret
  const player = (i: Seat): PlayerView => {
    const p = s.players[i];
    const reserved: ReservedView[] = p.reserved.map((r) => ({
      card: r.blind && i !== seat && !open ? null : r.card, tier: cardDef(c, r.card).tier, blind: r.blind,
    }));
    return {
      tokens: { ...p.tokens }, tokenCount: tokenCount(p.tokens), cards: p.cards.slice(), discounts: discountsFor(c, p),
      reserved, patrons: p.patrons.slice(), points: pointsOf(c, p), turns: p.turns,
    };
  };
  const log: LogEntry[] = s.log.map((e) => (e.k === 'reserve' && e.from === 'deck' && e.seat !== seat && !open ? { ...e, card: null } : { ...e }));
  const playing = s.phase === 'play';
  return {
    v: 1, game: s.game, phase: s.phase, you: seat, turn: s.turn, yourTurn: playing && s.turn === seat, pending: playing ? s.pending : 0,
    first: s.first, lastRound: s.lastRound, target: c.rules.target,
    rows: [s.rows[0].slice(), s.rows[1].slice(), s.rows[2].slice()],
    deckLeft: [s.decks[0].length, s.decks[1].length, s.decks[2].length],
    bank: { ...s.bank }, patrons: s.patrons.slice(), players: [player(0), player(1)],
    log, seq: s.seq, again: [s.again[0], s.again[1]],
    result: s.phase === 'done' ? resultOf(c, s) : null,
  };
}
