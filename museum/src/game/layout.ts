// Sizes of the table from the visual viewport (docs/PLAN.md 4.6). Pure. The numbers of the plan hold from 360x560 up to the
// height where the gaps are full; a taller phone gives what is left to the exhibits, the hand and the storeroom.
export const SIDE = 8;
/** The table never grows wider than a large phone. */
export const MAX_W = 430;
export const ZONE = { top: 44, halls: 30, store: 76, people: 44, act: 48, roam: 32, edge: 4 } as const;
/** An exhibit's card without its figure: name 28, bar 13, line 28, edges 9. */
export const AROUND_FIGURE = 78;

export interface TableLayout {
  W: number; H: number;
  small: boolean;                 // under 600 px: the smaller hint line
  hintH: number; roamH: number; exH: number; handH: number; storeH: number;
  gap: number;
  colW: number; storeW: number; cardW: number;
  figure: number;                 // the side of an exhibit's drawing on its card
  stageH: number;                 // the danger stage covers the storeroom and the people
}

const clamp = (lo: number, x: number, hi: number): number => Math.max(lo, Math.min(hi, x));

export function layoutFor(width: number, H: number, roam: boolean): TableLayout {
  const W = Math.min(width, MAX_W);
  const hintH = H >= 600 ? 36 : 30;
  const roamH = roam ? ZONE.roam : 0;
  const rest = H - 278 - hintH - roamH;          // 278 = top 44 + halls 30 + storeroom 76 + people 44 + actions 48 + gaps 32 + edge 4
  let handH = clamp(92, Math.floor(rest * 0.42), 132);
  let exH = clamp(112, rest - handH, 156);
  const gap = Math.min(10, 4 + Math.floor((rest - handH - exH) / 8));
  let storeH: number = ZONE.store;
  const spare = rest - handH - exH - 8 * (gap - 4);
  if (gap === 10 && spare > 0) {
    exH += Math.min(50, Math.floor(spare * 0.5));
    handH += Math.min(30, Math.floor(spare * 0.3));
    storeH += Math.min(20, Math.floor(spare * 0.2));
  }
  const colW = Math.floor((W - 2 * SIDE - 8) / 3);
  return {
    W, H, small: H < 600, hintH, roamH, exH, handH, storeH, gap, colW,
    storeW: Math.floor((W - 2 * SIDE - 12) / 4),
    cardW: Math.min(76, Math.floor((W - 2 * SIDE - 16) / 5)),
    figure: Math.min(colW - 8, exH - AROUND_FIGURE),
    stageH: storeH + gap + ZONE.people,
  };
}

/** Height of everything on the table: never more than the screen. */
export function heightOf(l: TableLayout): number {
  const zones = [ZONE.top, ZONE.halls, l.exH, ...(l.roamH ? [l.roamH] : []), l.storeH, ZONE.people, l.handH, l.hintH, ZONE.act];
  return zones.reduce((a, b) => a + b, 0) + (zones.length - 1) * l.gap + ZONE.edge;
}

/** Where `n` cards of the hand start: side by side up to five, from six on they overlap evenly. `step` = the part of a card
 *  that its neighbour leaves free. */
export function handSlots(n: number, inner: number, cardW: number): { x: number[]; step: number; w: number } {
  const full = n * (cardW + 4) - 4 > inner;
  // a full hand: a little narrower too, so that next to nothing of a card is hidden
  const w = full ? Math.min(cardW, Math.max(50, Math.floor(inner / n) + 5)) : cardW;
  const step = full ? (inner - w) / (n - 1) : cardW + 4;
  const wide = n === 0 ? 0 : (n - 1) * step + w;
  const x0 = Math.max(0, (inner - wide) / 2);
  return { x: Array.from({ length: n }, (_, i) => Math.round((x0 + i * step) * 10) / 10), step, w };
}
