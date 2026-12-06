import type { CaseData, GameState } from '../shared/types.ts';
import { flagsOf, holds } from './flags.ts';

export interface NextHint { milestone: string; level: 1 | 2 | 3; cost: number; text: string }

/** The first milestone (in case order) that is not done and has fewer than 3 hints shown, at its next level; null when none is left. */
export function nextHint(c: CaseData, s: GameState): NextHint | null {
  const flags = flagsOf(s);
  for (const m of c.milestones) {
    if (m.done !== null && holds(m.done, flags)) continue;
    const shown = s.hints.filter((h) => h.milestone === m.id).length;
    if (shown >= 3) continue;
    const level = (shown + 1) as 1 | 2 | 3;
    return { milestone: m.id, level, cost: c.scoring.hintCosts[level - 1], text: m.hints[level - 1] };
  }
  return null;
}
