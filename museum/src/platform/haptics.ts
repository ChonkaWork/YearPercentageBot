// Vibration ticks. Every call is guarded: many browsers (and desktop) have no navigator.vibrate.
export function vibrate(pattern: number | number[]): void {
  try {
    const nav = (globalThis as { navigator?: { vibrate?: (p: number | number[]) => boolean } }).navigator;
    nav?.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}

/** True under `prefers-reduced-motion: reduce`. */
export function reducedMotion(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
