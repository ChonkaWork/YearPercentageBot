/**
 * Seeded, serializable pseudo-random generation (mulberry32).
 * State lives in a plain `{ rng: number }` holder so it can be stored inside
 * game state, saved to disk and advanced from within immer drafts.
 */
export interface RngHolder {
  rng: number;
}

/** Hash an arbitrary string into a 32-bit seed. */
export function hashSeed(input: string): number {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return h1 >>> 0;
}

/** Returns a float in [0, 1) and advances the holder. */
export function nextFloat(h: RngHolder): number {
  let t = (h.rng = (h.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [min, max] inclusive. */
export function randInt(h: RngHolder, min: number, max: number): number {
  if (max <= min) return min;
  return min + Math.floor(nextFloat(h) * (max - min + 1));
}

export function chance(h: RngHolder, probability: number): boolean {
  return nextFloat(h) < probability;
}

export function pick<T>(h: RngHolder, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() on empty list');
  return items[Math.floor(nextFloat(h) * items.length)];
}

/** Fisher-Yates shuffle, in place. */
export function shuffleInPlace<T>(h: RngHolder, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(h) * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function weightedPick<T>(h: RngHolder, entries: readonly { item: T; weight: number }[]): T {
  const total = entries.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
  if (total <= 0) return entries[0].item;
  let roll = nextFloat(h) * total;
  for (const e of entries) {
    roll -= Math.max(0, e.weight);
    if (roll < 0) return e.item;
  }
  return entries[entries.length - 1].item;
}

/** Pick `count` distinct items. */
export function sample<T>(h: RngHolder, items: readonly T[], count: number): T[] {
  const copy = [...items];
  shuffleInPlace(h, copy);
  return copy.slice(0, Math.max(0, count));
}

/** Derive an independent seed from a holder without disturbing other streams much. */
export function deriveSeed(h: RngHolder): number {
  return Math.floor(nextFloat(h) * 4294967296) >>> 0;
}

/** Short human-friendly seed string. */
export function randomSeedString(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
