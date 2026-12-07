// What one seat may know (docs/PLAN.md 5.3). The medium never receives a live target, the hand or the next seed.
import type { GameState, GameView, Rules, Seat } from '../shared/types.ts';
import { nextVisionSeed, resultOf } from './engine.ts';

export function viewFor(rules: Rules, s: GameState, seat: Seat): GameView {
  const ghost = seat === s.ghost;
  const done = s.phase === 'done';
  return {
    v: 1, deck: s.deck ?? 'compose', game: s.game, phase: s.phase, you: seat, role: ghost ? 'ghost' : 'medium', ghost: s.ghost,
    yourTurn: (s.phase === 'dream' && ghost) || (s.phase === 'guess' && !ghost),
    candle: s.candle, candleMax: rules.candle, drafts: s.drafts, memories: rules.memories,
    round: s.rounds.length - 1,
    rounds: s.rounds.map((r) => ({
      cards: r.cards.slice(), visions: r.visions.slice(), out: r.out.slice(), found: r.found,
      target: ghost || done || r.found ? r.target : null,
    })),
    hand: ghost && !done ? { motifs: s.hand.motifs.slice(), palettes: s.hand.palettes.slice(), manners: s.hand.manners.slice(), ...(s.hand.art ? { art: s.hand.art.slice() } : {}) } : null,
    nextSeed: ghost && s.phase === 'dream' && s.deck !== 'art' ? nextVisionSeed(s) : null,
    eye: s.eye,
    events: s.events.slice(), seq: s.seq, again: [s.again[0], s.again[1]],
    result: resultOf(rules, s),
  };
}
