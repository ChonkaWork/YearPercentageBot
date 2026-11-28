/** Haptic patterns from PLAN 5.2. Callers check the `haptics` setting before they vibrate. */
export const HAPTICS = {
  select: 8,
  confirm: 15,
  complete: [20, 40, 20],
  error: 30,
} as const;

export type HapticName = keyof typeof HAPTICS;

/** Vibrates when the platform supports it. Never throws. */
export function vibrate(pattern: number | readonly number[]): void {
  try {
    const nav = (globalThis as { navigator?: { vibrate?: (p: number | number[]) => boolean } }).navigator;
    nav?.vibrate?.(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    /* ignore */
  }
}
