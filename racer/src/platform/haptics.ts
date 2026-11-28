/** Callers check the `haptics` setting; this only guards against missing support. */
export function vibrate(ms: number): void {
  try {
    const nav = (globalThis as { navigator?: { vibrate?: (p: number) => boolean } }).navigator;
    nav?.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}
