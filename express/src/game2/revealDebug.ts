// The registration of `reveal` and `revealSkip` in `window.__chuh.v2` (PLAN-V2 7.4, 8.6).
// V5 owns `debugApi2.ts` and exports the hook `registerRevealDebug(impl)`. It is not on V6's base yet, so the call lives here, in one
// place: once V5 is merged, replace the body of `registerReveal()` with
//     import { registerRevealDebug } from './debugApi2';
//     registerRevealDebug(revealDebug);
// (the impl has exactly the two methods of the plan's `Debug2`: `reveal()` and `revealSkip()`).
import { registerRevealDebug } from './debugApi2';
import { revealDebug } from './revealFlow';

export { revealDebug };
export function registerReveal(): void {
  registerRevealDebug(revealDebug);
}
