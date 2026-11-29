// A hook for the debug API (and the skip button) into the running reveal.
let skipFn: (() => void) | null = null;
export const revealControl = {
  set(fn: (() => void) | null): void { skipFn = fn; },
  skip(): void { skipFn?.(); },
};
