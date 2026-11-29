// When does the reveal play? Only for a client that saw the phase change play -> done (docs/PLAN.md 3.4).
// A page that arrives in `done` (reload, rejoin) shows the final table at once.
import { useApp } from '../../state/store';
import type { GameView } from '../../shared/types';

let sawPlay: number | null = null;
let pending: number | null = null;
let watching = false;

function look(v: GameView | null | undefined): void {
  if (!v) { sawPlay = null; return; }
  if (v.phase === 'play') { sawPlay = v.game; if (pending === v.game) pending = null; }
  else if (v.phase === 'done' && sawPlay === v.game) { pending = v.game; sawPlay = null; }
  else if (v.phase === 'setup') { sawPlay = null; }
}

export function watchReveal(): void {
  if (watching) return;
  watching = true;
  look(useApp.getState().snap.view);
  useApp.subscribe((s) => look(s.snap.view));
}
watchReveal();

export const revealDue = (game: number): boolean => pending === game;
export function endReveal(game: number): void { if (pending === game) pending = null; }
export function resetRevealFlow(): void { sawPlay = null; pending = null; }

export interface RevealHandle { step(): number; skip(): void; replay(): void }
let active: RevealHandle | null = null;
export function setActiveReveal(h: RevealHandle | null): void { active = h; }
export const revealDebug = {
  step: (): number => (active ? active.step() : -1),
  skip: (): void => { active?.skip(); },
  replay: (): void => { active?.replay(); },
};
