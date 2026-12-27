// Whether the staged reveal still has to play for a game on this device, and its skip (docs/PLAN.md 12).
// It plays once per game and device: `sessionStorage` `kahli.revealed.<code or 'local'>.<game>`.
import { reducedMotion } from '../platform';
import { useApp } from '../state/store';
import { debugHooks } from './debugApi';

function key(code: string | null, game: number): string { return `kahli.revealed.${code ?? 'local'}.${game}`; }

export function wasRevealed(code: string | null, game: number): boolean {
  if (useApp.getState().revealed === game) return true;
  try { return sessionStorage.getItem(key(code, game)) !== null; } catch { return false; }
}

export function markRevealed(code: string | null, game: number): void {
  useApp.getState().setRevealed(game);
  try { sessionStorage.setItem(key(code, game), '1'); } catch { /* storage unavailable */ }
}

/** The reveal is due: not shown yet for this game here, and motion is welcome (under reduced motion only the table is shown). */
export function revealDue(code: string | null, game: number): boolean {
  return !reducedMotion() && !wasRevealed(code, game);
}

/** `__kahli.reveal.skip()`: marks the current game as revealed, so the table shows now, or when the reveal's turn would come. */
export function skipReveal(): void {
  const s = useApp.getState().snap;
  if (s.view) markRevealed(s.code, s.view.game);
}

export function installReveal(): void { debugHooks.revealSkip = skipReveal; }
