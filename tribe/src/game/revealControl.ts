// Whether the staged reveal still has to play for a game on this device, and its skip (docs/PLAN.md 12).
// It plays once per game and device: `sessionStorage` `tribe.revealed.<code or 'local'>.<game>`.
import { reducedMotion } from '../platform';
import { useApp } from '../state/store';
import { debugHooks } from './debugApi';

export function revealKey(code: string | null, game: number): string { return `tribe.revealed.${code ?? 'local'}.${game}`; }

export function wasRevealed(code: string | null, game: number): boolean {
  const key = revealKey(code, game);
  if (useApp.getState().revealed === key) return true;
  try { return sessionStorage.getItem(key) !== null; } catch { return false; }
}

export function markRevealed(code: string | null, game: number): void {
  const key = revealKey(code, game);
  useApp.getState().setRevealed(key);
  try { sessionStorage.setItem(key, '1'); } catch { /* storage unavailable */ }
}

/**
 * A game that is being played has not been revealed. Without this a new local game (again number 0), or a new room with the
 * same code, would find the mark of the one before and skip its reveal.
 */
export function forgetRevealed(code: string | null, game: number): void {
  const key = revealKey(code, game);
  if (useApp.getState().revealed === key) useApp.getState().setRevealed(null);
  try { sessionStorage.removeItem(key); } catch { /* storage unavailable */ }
}

/** The reveal is due: not shown yet for this game here, and motion is welcome (under reduced motion only the table is shown). */
export function revealDue(code: string | null, game: number): boolean {
  return !reducedMotion() && !wasRevealed(code, game);
}

/** `__tribe.reveal.skip()`: marks the current game as revealed, so the table shows now, or when the reveal's turn would come. */
export function skipReveal(): void {
  const s = useApp.getState().snap;
  if (s.view) markRevealed(s.code, s.view.game);
}

let installed = false;

export function installReveal(): void {
  debugHooks.revealSkip = skipReveal;
  if (installed) return;
  installed = true;
  useApp.subscribe((s, prev) => {
    const v = s.snap.view;
    if (v && v !== prev.snap.view && v.phase === 'play') forgetRevealed(s.snap.code, v.game);
  });
}
