// Dye colours, signs and the palette of a pysanka (docs/PLAN.md 10.1-10.3). The eggs use literal hex values
// (not CSS variables) so that they render identically in the gallery, the tests and server-side strings.
import { COLORS, type CardDef, type Color, type Token } from '../shared/types.ts';

export const DYE: Record<Token, string> = {
  yellow: '#f2c230', red: '#d9412c', green: '#2f9460', blue: '#2f7fd0', black: '#1c1714', wax: '#f4dfa0',
};
/** The colour of the sign drawn on a dye: dark on yellow and wax, cream on the rest. */
export const SIGN_INK: Record<Token, string> = {
  yellow: '#3a2a00', red: '#fff4dc', green: '#fff4dc', blue: '#fff4dc', black: '#f6ead0', wax: '#4a3512',
};
export const LINEN = '#efe4cf';
export const LINEN_2 = '#e2d3b6';
export const LINEN_LINE = '#cbb892';
export const INK = '#2a1a12';
export const GOLD = '#e8b23a';
export const THREAD_RED = '#c8382a';

export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export interface Palette {
  base: string; line: string; a1: string; a2: string; a3: string;
  /** the dye the egg is bathed in last */
  baseColor: Color;
  /** stroke width in tile units, already scaled for the size and the base */
  sw: number;
  /** a tint laid over the base to make belts read: darker on colour, lighter on black */
  tint: string;
}

export interface PaletteOpts { detail?: 'full' | 'mid' | 'mini' }

/** `base` = own dye; `accents` = the dyes the card costs, most expensive first, own colour skipped (PLAN 10.2). */
export function accentsOf(card: CardDef): Color[] {
  return COLORS.map((c, i) => ({ c, n: card.cost[c], i }))
    .filter((x) => x.n > 0 && x.c !== card.color)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.c);
}

export function paletteOf(card: CardDef, opts: PaletteOpts = {}): Palette {
  const detail = opts.detail ?? 'full';
  const acc = accentsOf(card);
  const base = DYE[card.color];
  const onYellow = card.color === 'yellow';
  const onBlack = card.color === 'black';
  const line = onYellow ? '#483316' : LINEN;
  const a1 = acc[0] ? DYE[acc[0]] : line;
  const a2 = acc[1] ? DYE[acc[1]] : line;
  const a3 = acc[2] ? DYE[acc[2]] : line;
  const sw = 1.6 * (detail === 'mid' ? 1.4 : 1) + (onBlack ? 0.3 : 0);
  return { base, line, a1, a2, a3, baseColor: card.color, sw, tint: onBlack ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.17)' };
}
