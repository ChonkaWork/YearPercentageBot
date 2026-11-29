import type { CaseData, GameState } from '../shared/types';

export interface NextHint { milestone: string; level: 1 | 2 | 3; cost: number; text: string }

/** A milestone is done when it has needs and all of them are opened. The `final` milestone (no needs) is never done. */
export function milestoneDone(s: GameState, needs: string[]): boolean {
  return needs.length > 0 && needs.every((id) => s.opened.some((o) => o.id === id));
}

/** The first milestone (in order) that is not done and has fewer than 3 hints shown, at its next level; null when exhausted. */
export function nextHint(c: CaseData, s: GameState): NextHint | null {
  for (const m of c.milestones) {
    if (milestoneDone(s, m.needs)) continue;
    const shown = s.hints.filter((h) => h.milestone === m.id).length;
    if (shown >= 3) continue;
    const level = (shown + 1) as 1 | 2 | 3;
    return { milestone: m.id, level, cost: c.scoring.hintCosts[level - 1], text: m.hints[level - 1] };
  }
  return null;
}
