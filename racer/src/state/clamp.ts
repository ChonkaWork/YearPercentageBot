/** Validators shared by the sanitizers. Each returns the fallback for a wrong type. */

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Finite number clamped to [lo, hi]; fallback when not a finite number. */
export function numberIn(v: unknown, lo: number, hi: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(hi, Math.max(lo, v));
}

/** Integer clamped to [lo, hi] (floored); fallback when not a finite number. */
export function intIn(v: unknown, lo: number, hi: number, fallback: number): number {
  return Math.floor(numberIn(v, lo, hi, fallback));
}

export function boolIn(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

export function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : fallback;
}
