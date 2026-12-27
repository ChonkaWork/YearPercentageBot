// Sizes of the game screen from the visual viewport (docs/PLAN.md 4.3). Pure. Everything is exact at 360x640 and 360x560;
// a taller phone gives its spare height to the gaps around the path.
export const ZONE = { top: 32, sun: 22, opp: 44, jobs: 62, home: 60, bar: 52, gap: 4 } as const;
/** Height of everything but the hint line and the two rows of the path: the zones, eight gaps and the gap between the rows. */
export const FIXED = 308;
export const SIDE = 8;
/** The game column never grows wider than a large phone. */
export const MAX_W = 430;

export interface GameLayout {
  W: number; H: number;
  hintH: number;          // the hint line: always room for two lines, so that it never covers my fire
  cardW: number; cardH: number;
  jobW: number; jobH: number;
  cellW: number;          // a craft cell of my fire
}

const clamp = (lo: number, x: number, hi: number): number => Math.max(lo, Math.min(hi, x));

export function layoutFor(W: number, H: number): GameLayout {
  const w = Math.min(W, MAX_W);
  const inner = w - 2 * SIDE;
  const hintH = 36;
  const cardH = clamp(104, Math.floor((H - FIXED - hintH) / 2), 150);
  const cardW = Math.floor((inner - 3 * ZONE.gap) / 4);
  const spare = Math.max(0, H - FIXED - hintH - 2 * cardH);
  // a job card keeps its 112x62 shape and grows only as far as the spare height lets it
  const jobW = Math.min(Math.floor((inner - 2 * ZONE.gap) / 3), Math.floor((ZONE.jobs + Math.floor(spare / 3)) * 112 / 62));
  const jobH = Math.round(jobW * 62 / 112);
  const cellW = Math.floor((inner - 8 - 4 * ZONE.gap) / 5);
  return { W: w, H, hintH, cardW, cardH, jobW, jobH, cellW };
}
