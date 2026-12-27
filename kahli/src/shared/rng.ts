// Small seeded generator (mulberry32). The engine and the sim use nothing else for randomness.
// The engine keeps the generator's state in GameState.rs, so a saved game continues with the same draws.

/** One step: the next state and a number in [0, 1). */
export function step(a: number): { a: number; x: number } {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { a, x: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { const r = step(a); a = r.a; return r.x; };
}

/** Fisher-Yates with an explicit state: returns the shuffled copy and the state after it. */
export function shuffleWith<T>(items: readonly T[], a: number): { items: T[]; a: number } {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const r = step(a); a = r.a;
    const j = Math.floor(r.x * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return { items: out, a };
}
