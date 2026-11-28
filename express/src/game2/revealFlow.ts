// When does the reveal play? Only for the client that saw the phase change `sealed -> over` (PLAN-V2 6.5). A page that loads into a
// game that is already `over` (reload, late rejoin) shows the results at once. The watcher below subscribes to the store when this
// module is first imported (the results screen imports it, so it runs from app start), independent of which screen mounts the
// sealed overlay.
import type { Game2State } from '../shared/types2';
import { useGame } from '../state';
import type { RevealPlayer } from './revealPlayer';

let sealedSeed: number | null = null;
let pendingSeed: number | null = null;
let watching = false;

function look(g: Game2State | null | undefined): void {
  if (!g) { sealedSeed = null; return; }
  if (g.phase === 'sealed') {
    sealedSeed = g.seed;
    if (pendingSeed === g.seed) pendingSeed = null;
  } else if (g.phase === 'over' && sealedSeed === g.seed) {
    pendingSeed = g.seed;
    sealedSeed = null;
  }
}

/** Starts watching the night snapshots (idempotent). */
export function watchReveal(): void {
  if (watching) return;
  watching = true;
  look(useGame.getState().session2?.game);
  useGame.subscribe((s) => look(s.session2?.game));
}
watchReveal();

/** True while the reveal of this game is due (the sealed phase was seen and the reveal has not ended). */
export const revealDue = (seed: number): boolean => pendingSeed === seed;
/** The reveal of the game ended (done, skipped or left). */
export function endReveal(seed: number): void {
  if (pendingSeed === seed) pendingSeed = null;
}
/** Test hook. */
export function resetRevealFlow(): void { sealedSeed = null; pendingSeed = null; }

// ---- debug (PLAN-V2 7.4: `reveal()` and `revealSkip()`) -------------------------------------------------------------------

let active: RevealPlayer | null = null;
/** The results screen registers its player here while it is mounted. */
export function setActivePlayer(p: RevealPlayer | null): void { active = p; }

export interface RevealDebug {
  reveal(): { step: number; total: number; done: boolean; cat: string | null; running: [number, number] };
  revealSkip(): void;
}
export const revealDebug: RevealDebug = {
  reveal() {
    if (!active) return { step: 0, total: 0, done: false, cat: null, running: [0, 0] };
    const s = active.state();
    const sc = active.script();
    return { step: s.step, total: s.total, done: s.done, cat: sc[Math.min(s.step, sc.length - 1)]?.cat ?? null, running: s.running };
  },
  revealSkip() { active?.skip(); },
};
