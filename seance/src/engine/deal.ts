// The dealer (docs/PLAN.md 8.4): builds a spread whose cards share features, and a hand that holds a fair hint.
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS } from '../content/features.ts';
import { shuffled } from '../shared/rng.ts';
import type { ArtId, Hand, MannerId, MemorySpec, MotifId, PaletteId, Rules } from '../shared/types.ts';
import { ART_TAGS } from './art.ts';
import { handQuality, mannerLikeness, motifLikeness } from './match.ts';

type Rnd = () => number;
const pickN = <T,>(items: readonly T[], n: number, rnd: Rnd): T[] => shuffled(items, rnd).slice(0, n);
const seed32 = (rnd: Rnd) => Math.floor(rnd() * 0x7fffffff);

/**
 * A spread of `rules.spread` memories built from a small local pool, so that no single feature gives the target away:
 * - `spreadPalettes` palettes and `spreadManners` manners; every (palette, manner) pair is used at most once
 *   and the pairs are spread as evenly as possible (with 6 cards and 3 x 3: every palette twice, every manner twice);
 * - `spreadMotifs` motifs: the main things are all different; a side thing is any other motif of the pool,
 *   so the main thing of one card is often the side thing of another.
 * - the accent is another palette of the pool half of the time, any other palette otherwise.
 */
export function dealSpread(rules: Rules, rnd: Rnd): MemorySpec[] {
  const pals = pickN(PALETTE_IDS, rules.spreadPalettes, rnd);
  const mans = pickN(MANNER_IDS, rules.spreadManners, rnd);
  const pool = pickN(MOTIF_IDS, Math.max(rules.spreadMotifs, rules.spread), rnd);
  // cells of the palette x manner grid, taken diagonal by diagonal starting from a random one: an even cover
  const cells: [PaletteId, MannerId][] = [];
  const shift = Math.floor(rnd() * mans.length);
  for (let d = 1; d <= mans.length && cells.length < rules.spread; d++) {
    for (let i = 0; i < pals.length && cells.length < rules.spread; i++) cells.push([pals[i], mans[(i + d + shift) % mans.length]]);
  }
  const order = shuffled(cells, rnd);
  const cards: MemorySpec[] = [];
  const usedPairs = new Set<string>();
  for (let i = 0; i < rules.spread; i++) {
    const main = pool[i];
    const [palette, manner] = order[i % order.length];
    let side: MotifId = pool[(i + 1) % pool.length];
    for (const cand of shuffled(pool.filter((m) => m !== main), rnd)) {
      const key = [main, cand].sort().join('+');
      if (!usedPairs.has(key)) { side = cand; usedPairs.add(key); break; }
    }
    const near = pals.filter((p) => p !== palette);
    const far = PALETTE_IDS.filter((p) => p !== palette);
    const accent = rnd() < 0.5 && near.length ? near[Math.floor(rnd() * near.length)] : far[Math.floor(rnd() * far.length)];
    cards.push({ main, side, palette, accent, manner, seed: seed32(rnd) });
  }
  return shuffled(cards, rnd);
}

function randomHand(rules: Rules, rnd: Rnd, keep: Hand): Hand {
  const fill = <T,>(kept: T[], all: readonly T[], n: number) => [...kept, ...pickN(all.filter((x) => !kept.includes(x)), Math.max(0, n - kept.length), rnd)];
  return {
    motifs: fill(keep.motifs, MOTIF_IDS, rules.handMotifs),
    palettes: fill(keep.palettes, PALETTE_IDS, rules.handPalettes),
    manners: fill(keep.manners, MANNER_IDS, rules.handManners),
  };
}

export const EMPTY_HAND: Hand = { motifs: [], palettes: [], manners: [] };

/**
 * Fills the hand up to its size (keeping `keep`), looking for a hand that is neither hopeless nor trivial:
 * its best dream beats every other live card by goodMargin..trivialMargin and at least goodCount dreams reach goodMargin.
 * Samples up to `dealTries` hands; if none fits, takes the one closest to the band. With `rules.dealTries <= 1` the hand is plain random.
 */
export function dealHand(rules: Rules, rnd: Rnd, target: MemorySpec, others: readonly MemorySpec[], keep: Hand = EMPTY_HAND): Hand {
  let bestHand: Hand | null = null; let bestMiss = Infinity;
  for (let i = 0; i < Math.max(1, rules.dealTries); i++) {
    const hand = randomHand(rules, rnd, keep);
    if (rules.dealTries <= 1 || others.length === 0) return hand;
    const q = handQuality(hand, target, others, rules.goodMargin);
    const miss = q.best > rules.trivialMargin ? 1 + (q.best - rules.trivialMargin)
      : q.best < rules.goodMargin ? 1 + (rules.goodMargin - q.best)
      : q.good < rules.goodCount ? 0.5 : 0;
    if (miss === 0) return hand;
    if (miss < bestMiss) { bestMiss = miss; bestHand = hand; }
  }
  return bestHand as Hand;
}


/** How much an engraving has to say about a memory: its best motif against the big and the small thing, and its manner. 0..~1.6. */
function artRelevance(art: ArtId, m: MemorySpec): number {
  const t = ART_TAGS.find((x) => x.id === art);
  if (!t) return 0;
  const motif = Math.max(0, ...t.motifs.map((x) => Math.max(motifLikeness(x, m.main), 0.7 * motifLikeness(x, m.side))));
  return motif + 0.6 * mannerLikeness(t.manner, m.manner);
}

/**
 * The art deck's hand: `rules.handArt` engravings and `rules.handPalettes` tints (keeping `keep`; engravings in `used` have
 * already been sent in this game and do not come back). The same band as the composed hand: its best dream beats every other live
 * card by goodMargin..trivialMargin and at least goodCount dreams reach goodMargin. Engravings have far more variety than
 * fragments, so most samples are built around one engraving that has something to say about the target.
 */
export function dealArtHand(rules: Rules, rnd: Rnd, target: MemorySpec, others: readonly MemorySpec[], keep: Hand = EMPTY_HAND, used: readonly ArtId[] = []): Hand {
  const kept = keep.art ?? [];
  const pool = ART_TAGS.map((t) => t.id).filter((id) => !kept.includes(id) && !used.includes(id));
  const related = pool.filter((id) => artRelevance(id, target) >= 0.55);
  let bestHand: Hand | null = null; let bestMiss = Infinity;
  const tries = Math.max(1, rules.artTries);
  for (let i = 0; i < tries; i++) {
    const need = Math.max(0, rules.handArt - kept.length);
    const anchor = need > 0 && related.length > 0 && rnd() < 0.8 ? related[Math.floor(rnd() * related.length)] : null;
    const fill = pickN(pool.filter((id) => id !== anchor), need - (anchor ? 1 : 0), rnd);
    const palettes = [...keep.palettes, ...pickN(PALETTE_IDS.filter((p) => !keep.palettes.includes(p)), Math.max(0, rules.handPalettes - keep.palettes.length), rnd)];
    const hand: Hand = { motifs: [], palettes, manners: [], art: [...kept, ...(anchor ? [anchor] : []), ...fill] };
    if (others.length === 0) return hand;
    const q = handQuality(hand, target, others, rules.goodMargin);
    const miss = q.best > rules.trivialMargin ? 1 + (q.best - rules.trivialMargin)
      : q.best < rules.goodMargin ? 1 + (rules.goodMargin - q.best)
      : q.good < rules.goodCount ? 0.5 : 0;
    if (miss === 0) return hand;
    if (miss < bestMiss) { bestMiss = miss; bestHand = hand; }
  }
  return bestHand as Hand;
}
