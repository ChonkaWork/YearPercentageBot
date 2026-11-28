// The registration of `reveal` and `revealSkip` in `window.__chuh.v2` (PLAN-V2 7.4), backed by the player of the mounted results screen.
import { registerRevealDebug } from './debugApi2';
import { revealDebug } from './revealFlow';

export { revealDebug };
export function registerReveal(): void {
  registerRevealDebug(revealDebug);
}
