// How close a dream is to a memory (docs/PLAN.md 8.3). Used by the dealer, the solo ghost, the hint checker and the sim.
// It is NOT shown to the players: they associate by eye. The numbers only keep the deals fair.
import { MANNER_LIKENESS, MANNERS, MOTIF_LIKENESS, MOTIFS, PALETTE_LIKENESS, PALETTE_RING, PALETTE_WARM, WEIGHTS } from '../content/features.ts';
import { artTags } from './art.ts';
import type { Hand, MannerId, MemorySpec, MotifId, PaletteId, VisionSpec } from '../shared/types.ts';

const shared = <T,>(a: readonly T[], b: readonly T[]) => a.filter((x) => b.includes(x)).length;

function table<T extends string>(ids: readonly T[], f: (a: T, b: T) => number): Record<T, Record<T, number>> {
  const t = {} as Record<T, Record<T, number>>;
  for (const a of ids) { t[a] = {} as Record<T, number>; for (const b of ids) t[a][b] = f(a, b); }
  return t;
}
const MOTIF_T = table(Object.keys(MOTIFS) as MotifId[], (a, b) => (a === b ? 1 : MOTIF_LIKENESS[Math.min(3, shared(MOTIFS[a], MOTIFS[b]))]));
const PALETTE_T = table([...PALETTE_RING, 'ash'] as PaletteId[], (a, b) => {
  if (a === b) return 1;
  const i = PALETTE_RING.indexOf(a); const j = PALETTE_RING.indexOf(b);
  if (i >= 0 && j >= 0) { const d = Math.abs(i - j); if (d === 1 || d === PALETTE_RING.length - 1) return PALETTE_LIKENESS.neighbour; }
  return PALETTE_WARM[a] !== 'none' && PALETTE_WARM[a] === PALETTE_WARM[b] ? PALETTE_LIKENESS.sameWarmth : 0;
});
const MANNER_T = table(Object.keys(MANNERS) as MannerId[], (a, b) => (a === b ? 1 : MANNER_LIKENESS[Math.min(2, shared(MANNERS[a], MANNERS[b]))]));

/** 1 = the same; otherwise by the number of shared tags. */
export const motifLikeness = (a: MotifId, b: MotifId): number => MOTIF_T[a][b];
/** 1 = the same; neighbours on the ring 0.45; the same warmth 0.15; otherwise 0. */
export const paletteLikeness = (a: PaletteId, b: PaletteId): number => PALETTE_T[a][b];
/** 1 = the same; otherwise by the number of shared tags. */
export const mannerLikeness = (a: MannerId, b: MannerId): number => MANNER_T[a][b];

export interface Parts { motif: number; palette: number; manner: number }
export type Fragments = Pick<VisionSpec, 'motif' | 'palette' | 'manner'>;
/** An engraving of the art deck as the checker sees it: its tagged motifs (1..3), its manner and the tint the ghost chose. `art` is its id. */
export interface ArtFragments { motifs: readonly MotifId[]; palette: PaletteId; manner: MannerId; art?: string }
export type Dream = Fragments | ArtFragments;

const motifPart = (motif: MotifId, m: MemorySpec): number => Math.max(motifLikeness(motif, m.main), WEIGHTS.side * motifLikeness(motif, m.side));

/** The three likenesses, each 0..1, before weighting. An engraving counts with the best of its motifs. */
export function parts(v: Dream, m: MemorySpec): Parts {
  return {
    motif: 'motifs' in v ? Math.max(0, ...v.motifs.map((x) => motifPart(x, m))) : motifPart(v.motif, m),
    palette: Math.max(paletteLikeness(v.palette, m.palette), WEIGHTS.accent * paletteLikeness(v.palette, m.accent)),
    manner: mannerLikeness(v.manner, m.manner),
  };
}
/** 0 .. 2.5 */
export function score(v: Dream, m: MemorySpec): number {
  const p = parts(v, m);
  return WEIGHTS.motif * p.motif + WEIGHTS.palette * p.palette + WEIGHTS.manner * p.manner;
}
/** How much closer the dream is to the target than to the closest other card. Negative = it points elsewhere. */
export function margin(v: Dream, target: MemorySpec, others: readonly MemorySpec[]): number {
  let best = 0;
  for (const o of others) best = Math.max(best, score(v, o));
  return score(v, target) - best;
}

/** Every dream the hand can make: motif x palette x manner, or in the art deck engraving x tint. */
export function compositions(hand: Hand): Dream[] {
  if (hand.art) return hand.art.flatMap((art) => {
    const t = artTags(art);
    return t ? hand.palettes.map((palette): ArtFragments => ({ motifs: t.motifs, palette, manner: t.manner, art })) : [];
  });
  const out: Dream[] = [];
  for (const motif of hand.motifs) for (const palette of hand.palettes) for (const manner of hand.manners) out.push({ motif, palette, manner });
  return out;
}

export interface HandQuality { best: number; good: number; total: number; bestDream: Dream | null }
/** The best margin a hand can reach against these cards, and how many of its dreams reach `goodMargin`. */
export function handQuality(hand: Hand, target: MemorySpec, others: readonly MemorySpec[], goodMargin: number): HandQuality {
  let best = -Infinity; let good = 0; let bestDream: Dream | null = null;
  const all = compositions(hand);
  for (const c of all) {
    const mg = margin(c, target, others);
    if (mg > best) { best = mg; bestDream = c; }
    if (mg >= goodMargin) good++;
  }
  return { best: all.length ? best : 0, good, total: all.length, bestDream };
}
