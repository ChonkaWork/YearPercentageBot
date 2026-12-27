// Sizes of the game screen from the visual viewport (docs/PLAN.md 3.3). Pure.
export interface GameLayout {
  W: number; H: number;
  Wg: number;         // the width of the table (viewport minus the 8 px margins)
  P: number;          // height of a board row
  C: number;          // tile cell on the board
  T: number;          // a tray (square)
  oppH: number;       // opponent strip
  actionH: number;    // action bar
  banner: number;     // the hot-seat banner
  tall: boolean;      // the opponent strip shows the whole board
}

/** Everything that is not the opponent strip and not the five board rows, at 360x560 with the default tray. */
export const FIXED = 339;
export const OPP_MIN = 52;
export const ACTION_MIN = 54;
export const OPP_TALL = 166;
const clamp = (lo: number, x: number, hi: number): number => Math.max(lo, Math.min(hi, x));

export function gameLayout(W: number, H: number, _hotseat: boolean): GameLayout {
  const Wg = Math.min(W, 520) - 16;
  const banner = 0;      // the hot-seat banner sits on the trays' label line, so it costs no height
  const T = clamp(64, Math.floor((Wg - 24) / 5), 76);
  const fixed = FIXED + (T - 64) + banner;      // FIXED counts the opponent strip at its minimum
  const P = clamp(36, Math.floor((H - fixed) / 5), 50);
  const C = Math.min(P - 4, Math.floor((Wg - 14) / 10) - 2);
  const spare = Math.max(0, H - fixed - 5 * P);
  const actionH = ACTION_MIN + Math.min(12, spare);
  const oppH = clamp(OPP_MIN, OPP_MIN + spare - (actionH - ACTION_MIN), 200);
  return { W, H, Wg, P, C, T, oppH, actionH, banner, tall: oppH >= OPP_TALL };
}

/** While a target is chosen the preview can run to four lines: the action bar borrows up to 18 px from the opponent strip. */
export function withPreview(L: GameLayout): GameLayout {
  const b = Math.min(Math.max(0, L.oppH - OPP_MIN), 18);
  const oppH = L.oppH - b;
  return { ...L, actionH: L.actionH + b, oppH, tall: oppH >= OPP_TALL };
}
