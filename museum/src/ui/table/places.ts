// Finding things on the table: `data-at` marks every place something can fly to or a tip can point at. Test ids are for tests.
import type { CSSProperties } from 'react';
import { FACE_CSS, textWidth, wrap, type Face } from '../../content/fit.ts';
import { PALETTE } from '../../content/look.ts';
import { PLACES, type PlaceId } from '../../content/places.ts';
import type { Box } from '../../game/tips.ts';

export function boxAt(at: string): Box | null {
  const r = document.querySelector(`[data-at="${at}"]`)?.getBoundingClientRect();
  return r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
}

/** Font of a text box of `places.ts`. */
export function font(p: PlaceId, size?: number): CSSProperties {
  const x = PLACES[p]; const f = FACE_CSS[x.face];
  return { fontFamily: `'${f.family}'`, fontWeight: f.weight, fontSize: size ?? x.size, lineHeight: 1.16 };
}

/** The biggest size from `from` down to `to` at which a name fits into so many lines of that width. */
export function sizeFor(text: string, w: number, lines: number, from: number, to: number, face: Face): number {
  for (let s = from; s > to; s -= 0.5) {
    const l = wrap(text, w, s, face);
    if (l.length <= lines && l.every((x) => textWidth(x, s, face) <= w)) return s;
  }
  return to;
}

/** The floor: herringbone parquet of planks 12x48 at 45 degrees (docs/PLAN.md 9.3), as a background image. */
function parquet(): string {
  const w = 12; const L = 48; const S = 96;
  const rects: string[] = [];
  for (let m = -3; m <= 3; m++) for (let k = -12; k <= 20; k++) {
    const x = k * w + m * (L + w); const y = k * w + m * (w - L);
    const h = [x, y, L, w]; const v = [x + L, y - L + w, w, L];
    for (const [i, r] of [h, v].entries()) {
      if (r[0] > S || r[1] > S || r[0] + r[2] < 0 || r[1] + r[3] < 0) continue;
      const lit = i === 0 ? (k % 3 === 0 ? 0.62 : 0.42) : k % 4 === 0 ? 0.3 : 0.14;
      rects.push(`<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${PALETTE.parquetHi}" fill-opacity="${lit}" stroke="${PALETTE.night}" stroke-opacity=".55" stroke-width=".8"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><defs><pattern id="p" width="${S}" height="${S}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${rects.join('')}</pattern></defs><rect width="100%" height="100%" fill="${PALETTE.parquet}"/><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
export const FLOOR = parquet();
