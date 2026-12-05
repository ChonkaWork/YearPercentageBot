// A GameView is the GameState from one seat's side (nothing is hidden), so the state is a field copy. Used by the bot
// seat of the debug API and by the hub tests. `seed` is unknown to a phone; `seq` keeps the bot's noise varied.
import type { GameState, GameView } from '../shared/types.ts';

export function stateFromView(v: GameView): GameState {
  return {
    v: 1, seed: 0, game: v.game, opts: { ...v.opts }, phase: v.phase, board: [...v.board],
    witches: [[...v.witches[0]], [...v.witches[1]]] as GameState['witches'], powers: [...v.powers] as GameState['powers'], offer: [...v.offer],
    first: v.first, turn: v.turn, charges: [...v.charges] as [number, number], web: [...v.web] as [number, number], turnNo: v.turnNo,
    log: v.log.map((r) => ({ ...r, steps: r.steps.map((x) => ({ ...x })) })), seq: v.seq,
    winner: v.result ? v.result.winner : null, endReason: v.result ? v.result.reason : null,
    again: [...v.again] as [boolean, boolean], nextPowers: v.nextPowers, startedAt: 0, finishedAt: null,
  };
}
