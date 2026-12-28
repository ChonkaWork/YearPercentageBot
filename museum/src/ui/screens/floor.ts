// The herringbone parquet of docs/PLAN.md 9.3 as one small repeating picture, in the colours of look.ts. It is put into the
// custom property `--floor`, which shell.css lays under the pool of lamplight. WS-B owns this file.
import { PALETTE } from '../../content/look.ts';

const W = 12;                                     // a plank is 12 wide and 48 long
const L = 48;
const R = Math.SQRT2;

/** The classic staircase of horizontal and vertical planks, turned by 45°: it repeats every L·√2 by W·√2. */
function parquet(): string {
  const w = L * R; const h = W * R;
  let planks = '';
  const rect = (x: number, y: number, pw: number, ph: number, fill: string): void => {
    planks += `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" fill="${fill}" stroke="${PALETTE.night}" stroke-width=".8"/>`;
  };
  for (let i = -14; i <= 14; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = i * W + j * L; const y = i * W - j * L;
      rect(x, y, L, W, PALETTE.parquet);
      rect(x, y + W, W, L, PALETTE.parquetHi);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(3)}" height="${h.toFixed(3)}" viewBox="0 0 ${w.toFixed(3)} ${h.toFixed(3)}"><g transform="rotate(45)">${planks}</g></svg>`;
}

export function installFloor(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--floor', `url("data:image/svg+xml,${encodeURIComponent(parquet())}")`);
}
installFloor();
