// The feature space of the game (docs/PLAN.md 8): 24 motifs, 8 palettes, 8 manners, their tags, and RULES.
// Everything that decides how close a dream is to a memory is in this file and in src/engine/match.ts.
// The numbers are tuned by `npm run sim` (docs/BALANCE.md). Builders do not change them.
import type { MannerId, MannerTag, MotifId, MotifTag, PaletteId, Rules } from '../shared/types.ts';

export const RULES: Rules = {
  memories: 5, spread: 6, candle: 10,
  handMotifs: 4, handPalettes: 3, handManners: 3, handArt: 7, artTries: 80, drafts: 2,
  spreadPalettes: 3, spreadManners: 3, spreadMotifs: 8,
  dealTries: 24, goodMargin: 0.3, trivialMargin: 0.7, goodCount: 2,
  stars3: 4, stars2: 2, logKeep: 60,
};

/** Tags a person sees without being told: where the thing lives and what shape it is. */
export const MOTIFS: Record<MotifId, readonly MotifTag[]> = {
  moon: ['sky', 'light', 'round'],
  star: ['sky', 'light', 'sharp'],
  cloud: ['sky', 'water', 'round'],
  bird: ['sky', 'alive', 'wing'],
  moth: ['alive', 'wing', 'light'],
  fish: ['water', 'alive', 'long'],
  wave: ['water', 'curl', 'long'],
  boat: ['water', 'road', 'sharp'],
  umbrella: ['water', 'road', 'round'],
  lighthouse: ['water', 'light', 'long'],
  key: ['home', 'secret', 'long'],
  door: ['home', 'secret', 'road'],
  window: ['home', 'light', 'sharp'],
  stairs: ['home', 'road', 'sharp'],
  cup: ['home', 'water', 'round'],
  candle: ['home', 'light', 'long'],
  clock: ['home', 'round'],
  mirror: ['home', 'secret', 'round'],
  envelope: ['road', 'secret', 'sharp'],
  eye: ['alive', 'secret', 'round'],
  hand: ['alive', 'long'],
  cat: ['alive', 'home', 'curl'],
  tree: ['alive', 'long'],
  snail: ['alive', 'curl', 'round'],
};
export const MOTIF_IDS = Object.keys(MOTIFS) as MotifId[];

/** The ring: neighbours look alike. `ash` is outside the ring. */
export const PALETTE_RING: readonly PaletteId[] = ['ember', 'honey', 'moss', 'sea', 'ink', 'lilac', 'rose'];
export const PALETTE_IDS: readonly PaletteId[] = [...PALETTE_RING, 'ash'];
export const PALETTE_WARM: Record<PaletteId, 'warm' | 'cool' | 'none'> = {
  ember: 'warm', honey: 'warm', rose: 'warm', moss: 'cool', sea: 'cool', ink: 'cool', lilac: 'cool', ash: 'none',
};

export const MANNERS: Record<MannerId, readonly MannerTag[]> = {
  solo: ['one', 'calm'],
  giant: ['one', 'big'],
  mirror: ['two', 'calm'],
  swarm: ['many', 'chaos'],
  fall: ['many', 'chaos', 'tall'],
  row: ['many', 'order', 'flat'],
  ring: ['many', 'order', 'round'],
  tower: ['many', 'order', 'tall'],
};
export const MANNER_IDS = Object.keys(MANNERS) as MannerId[];

/** How much each kind of fragment weighs, and how much weaker the second motif and the second colour of a memory are. */
export const WEIGHTS = { motif: 1, palette: 0.9, manner: 0.6, side: 0.7, accent: 0.5 } as const;
/** Likeness of two different motifs by the number of shared tags (0, 1, 2, 3). */
export const MOTIF_LIKENESS = [0, 0.3, 0.55, 0.7] as const;
export const PALETTE_LIKENESS = { neighbour: 0.45, sameWarmth: 0.15 } as const;
/** Likeness of two different manners by the number of shared tags (0, 1, 2). */
export const MANNER_LIKENESS = [0, 0.25, 0.5] as const;
