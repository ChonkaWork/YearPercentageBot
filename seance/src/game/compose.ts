// The ghost's composer as pure functions (docs/PLAN.md 4.1): one fragment per row, a tap on the chosen one clears it,
// a new hand drops every choice that is no longer in it, and a dream is ready only with all three.
import type { Hand, Intent, MannerId, MotifId, PaletteId } from '../shared/types.ts';

export interface Compose { motif: MotifId | null; palette: PaletteId | null; manner: MannerId | null }
export type Row = keyof Compose;
export type Complete = { motif: MotifId; palette: PaletteId; manner: MannerId };

export const EMPTY_COMPOSE: Compose = { motif: null, palette: null, manner: null };

/** Tapping a tile: it becomes the choice of its row; tapping the chosen one again clears the row. */
export function toggle(c: Compose, row: Row, id: MotifId | PaletteId | MannerId): Compose {
  return { ...c, [row]: c[row] === id ? null : id };
}

/** Merges a partial choice (the debug API). */
export function merge(c: Compose, part: Partial<Compose>): Compose {
  return { motif: part.motif ?? c.motif, palette: part.palette ?? c.palette, manner: part.manner ?? c.manner };
}

/** A new hand (a draft, a refill, a new memory) clears every choice that is not in it. */
export function prune(c: Compose, hand: Hand | null): Compose {
  if (!hand) return EMPTY_COMPOSE;
  return {
    motif: c.motif && hand.motifs.includes(c.motif) ? c.motif : null,
    palette: c.palette && hand.palettes.includes(c.palette) ? c.palette : null,
    manner: c.manner && hand.manners.includes(c.manner) ? c.manner : null,
  };
}

export const chosen = (c: Compose): number => (c.motif ? 1 : 0) + (c.palette ? 1 : 0) + (c.manner ? 1 : 0);
export const ready = (c: Compose): c is Complete => c.motif !== null && c.palette !== null && c.manner !== null;
export const same = (a: Compose, b: Compose): boolean => a.motif === b.motif && a.palette === b.palette && a.manner === b.manner;

export function toSend(c: Compose): Intent | null {
  return ready(c) ? { t: 'send', motif: c.motif, palette: c.palette, manner: c.manner } : null;
}

/** A key that changes whenever the hand is a different one (the tiles flip in). */
export function handKey(h: Hand | null): string {
  return h ? [h.motifs.join(','), h.palettes.join(','), h.manners.join(','), (h.art ?? []).join(',')].join('|') : '';
}
