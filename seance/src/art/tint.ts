// The tint of an engraving (art deck): a duotone from the palette's deep ink through its middle tone to its pale paper.
// The same palettes as the procedural cards (src/art/palette.ts), so a tint reads as the same colour as a memory's.
import { PALETTES } from './palette.ts';
import { PALETTE_IDS } from '../content/features.ts';
import type { PaletteId } from '../shared/types.ts';

export const TINT_ID = (p: PaletteId): string => `seance-tint-${p}`;

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const f = (n: number): string => n.toFixed(3);

/** The markup of one SVG <filter>: luminance in, a three-stop gradient out. */
export function tintFilterSvg(p: PaletteId): string {
  const pal = PALETTES[p];
  const stops = [rgb(pal.night1), rgb(pal.mid), rgb(pal.paper1)];
  const ch = (k: 0 | 1 | 2) => stops.map((s) => f(s[k])).join(' ');
  return `<filter id="${TINT_ID(p)}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">`
    + '<feColorMatrix type="matrix" values="0.33 0.5 0.17 0 0  0.33 0.5 0.17 0 0  0.33 0.5 0.17 0 0  0 0 0 1 0"/>'
    + '<feComponentTransfer>'
    + `<feFuncR type="table" tableValues="${ch(0)}"/><feFuncG type="table" tableValues="${ch(1)}"/><feFuncB type="table" tableValues="${ch(2)}"/>`
    + '</feComponentTransfer></filter>';
}

/** One hidden <svg> with every tint, mounted once by the app. */
export function allTintsSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" focusable="false" aria-hidden="true" style="position:absolute;width:0;height:0"><defs>${PALETTE_IDS.map(tintFilterSvg).join('')}</defs></svg>`;
}
