// Which result a phone still has to look at (docs/PLAN.md 4.8): `last` stays in the state through the next setup, and each
// phone leaves its result only by its own tap (`seenResult`), even when the partner has already gone on. WS-B owns this file.
import type { GameView, NightResult } from '../shared/types.ts';

export function resultToShow(v: GameView, seenResult: number | null): NightResult | null {
  if (v.phase === 'won' || v.phase === 'lost') return v.last;                // the night is over for both
  return v.phase === 'setup' && v.last && v.last.game !== seenResult ? v.last : null;
}
