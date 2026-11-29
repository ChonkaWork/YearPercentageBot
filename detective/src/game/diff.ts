// Toasts derived by diffing two consecutive views (PLAN 3.3).
import { fmt, UK } from '../content/uk';
import type { GameView } from '../shared/types';

export function diffToasts(prev: GameView | null, next: GameView | null): string[] {
  if (!prev || !next) return [];
  if (prev.seat !== next.seat || prev.role !== next.role || prev.caseId !== next.caseId) return [];
  const out: string[] = [];
  if (next.phase === 'play' && prev.phase === 'play') {
    const known = new Set(prev.available.map((n) => n.id).concat(prev.opened.map((n) => n.id)));
    for (const n of next.available) {
      if (known.has(n.id)) continue;
      out.push(fmt(n.fresh ? UK.toastUnlockedByPartner : UK.toastUnlockedBySelf, { title: n.title }));
    }
    if (next.gifts > prev.gifts) out.push(UK.toastPartnerGotNew);
  }
  if (next.hints.length > prev.hints.length) out.push(UK.toastHint);
  if (next.phase === 'final' && prev.phase === 'final' && (prev.locked[0] || prev.locked[1]) && !next.locked[0] && !next.locked[1]
    && JSON.stringify(prev.answers) !== JSON.stringify(next.answers)) out.push(UK.lockReset);
  return out;
}
