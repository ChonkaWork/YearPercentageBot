// A hook from the debug API (`__pysanky.reveal.skip()`) and the skip button into the running reveal.
import { debugHooks } from './debugApi';

let skipFn: (() => void) | null = null;

export const revealControl = {
  set(fn: (() => void) | null): void { skipFn = fn; },
  skip(): void { skipFn?.(); },
};

debugHooks.revealSkip = () => revealControl.skip();
