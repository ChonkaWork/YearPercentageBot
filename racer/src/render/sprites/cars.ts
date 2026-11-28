// Procedural cars, seen from behind and above. One generic painter driven by a per-shape spec;
// the body is an oblique extrusion of the rear-face outline, so steering frames just change `yaw`.
import { luma, mix, shade, tintHue } from '../colors';
import type { CarId } from '../../shared/types';
import { type Ctx2D, ell, glow, poly, rect } from './draw';

export type CarShape = 'hatch' | 'coupe' | 'muscle' | 'wedge' | 'fastback' | 'hyper' | 'roadster' | 'brute' | 'van' | 'formula';

export const SHAPE_OF: Readonly<Record<CarId, CarShape>> = {
  ember: 'hatch',
  tidewing: 'coupe',
  daydream: 'van',
  sundowner: 'roadster',
  bruin: 'muscle',
  ironbark: 'brute',
  sable: 'wedge',
  voltaic: 'fastback',
  halcyon: 'hyper',
  skylance: 'formula',
};
export const SHAPES: readonly CarShape[] = ['hatch', 'coupe', 'muscle', 'wedge', 'fastback', 'hyper', 'roadster', 'brute', 'van', 'formula'];

export const CELL_W = 208;
export const CELL_H = 124;
export const BASE_Y = 110; // ground contact row inside a cell
export const PX_PER_M = 85;
const OX = CELL_W / 2;
const KX = 0.6;
/** Perspective: a point at depth d is scaled by 1/(1+KP*d) about the ground-centre origin, so the far end shrinks and drops. */
const KP = 0.0045;
/** Screen rise per unit depth. Larger than a plain oblique rise because the foreshortening pulls the far end down. */
const KY = 0.36;
/** Steering frames lean by +-STEER_YAW (frames 0 and 2); the garage preview uses a bigger angle. */
export const STEER_YAW = 0.6;
const GAP = 9; // ground clearance under the body

interface Spec {
  bw: number; bh: number; ww: number; deckD: number;
  cw: number; ctw: number; ch: number; cabOff: number; cabD: number;
  tail: 'pair' | 'slim' | 'bar' | 'tri' | 'round' | 'wide' | 'tall' | 'led';
  wing: 'none' | 'lip' | 'duck' | 'split' | 'fins';
  twin: boolean; // twin racing stripes
  tyreW?: number; // rear tyre width (default 32)
  open?: boolean; // convertible: cockpit with a visible driver instead of a roof
  scoop?: boolean; // shaker hood scoop poking over the roofline
  roofTwin?: boolean; // twin stripes continue over the roof
  wingH?: number; // ducktail height (default 9)
  chrome?: boolean; // chrome bumper instead of the diffuser slats
  exX?: number; // exhaust x (absolute, both sides) and y override for the boost flames
  exY?: number;
}

const SPECS: Record<CarShape, Spec> = {
  hatch: { bw: 74, bh: 34, ww: 64, deckD: 20, cw: 56, ctw: 42, ch: 28, cabOff: 10, cabD: 46, tail: 'pair', wing: 'lip', twin: false },
  coupe: { bw: 82, bh: 32, ww: 72, deckD: 52, cw: 56, ctw: 44, ch: 26, cabOff: 34, cabD: 40, tail: 'slim', wing: 'duck', twin: false },
  muscle: { bw: 92, bh: 36, ww: 84, deckD: 62, cw: 62, ctw: 50, ch: 26, cabOff: 40, cabD: 44, tail: 'tri', wing: 'lip', twin: true },
  wedge: { bw: 86, bh: 28, ww: 72, deckD: 64, cw: 50, ctw: 32, ch: 24, cabOff: 48, cabD: 36, tail: 'slim', wing: 'split', twin: false },
  fastback: { bw: 80, bh: 32, ww: 70, deckD: 12, cw: 64, ctw: 36, ch: 38, cabOff: 6, cabD: 70, tail: 'bar', wing: 'none', twin: false },
  hyper: { bw: 88, bh: 26, ww: 70, deckD: 58, cw: 42, ctw: 28, ch: 30, cabOff: 36, cabD: 50, tail: 'slim', wing: 'fins', twin: false },
  // 1960s convertible: short deck, open cockpit, long hood, chrome bumper
  roadster: { bw: 80, bh: 30, ww: 72, deckD: 84, cw: 0, ctw: 0, ch: 0, cabOff: 0, cabD: 0, tail: 'round', wing: 'none', twin: false, open: true, chrome: true },
  // 1970s coupe: shaker scoop, flared haunches, fat tyres, ducktail, twin stripes
  brute: { wingH: 13, bw: 88, bh: 36, ww: 84, deckD: 70, cw: 56, ctw: 44, ch: 24, cabOff: 28, cabD: 34, tail: 'wide', wing: 'duck', twin: true, tyreW: 40, scoop: true, roofTwin: true },
  // camper van (own painter) and open-wheel single-seater (own painter): only the numbers anchors and lights need
  van: { bw: 70, bh: 84, ww: 64, deckD: 62, cw: 0, ctw: 0, ch: 0, cabOff: 0, cabD: 0, tail: 'tall', wing: 'none', twin: false, exX: 46, exY: -12 },
  formula: { bw: 82, bh: 36, ww: 22, deckD: 150, cw: 0, ctw: 0, ch: 0, cabOff: 0, cabD: 0, tail: 'led', wing: 'none', twin: false, exX: 6, exY: -20 },
};

export interface CarAnchors {
  lightY: number; lightL: number; lightR: number; // tail light centres (cell px)
  exY: number; exL: number; exR: number; // exhaust tips
}

interface Cols { top: string; mid: string; side: string }

interface Far { f: number; vx: number; vy: number }

/** Far-end transform for a face `depth` beyond a section that already sits at depth `d0` (local coords are scaled by f(d0)). */
function farOf(yaw: number, depth: number, d0 = 0, kp = KP, ky = KY, kx = KX): Far {
  const s0 = 1 / (1 + kp * d0);
  return { f: 1 / (1 + kp * (d0 + depth)) / s0, vx: (yaw * kx * depth) / s0, vy: (-ky * depth) / s0 };
}

/** Far-end image of a near point (x, y) under `fr`. */
function farPt(fr: Far, x: number, y: number): [number, number] {
  return [x * fr.f + fr.vx, y * fr.f + fr.vy];
}

/** Sweep each visible edge of a clockwise polygon (screen coords, y down) along the depth vector. */
function sweep(c: Ctx2D, pts: number[], depth: number, yaw: number, cols: Cols, d0 = 0): void {
  const fr = farOf(yaw, depth, d0);
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const x1 = pts[i * 2]; const y1 = pts[i * 2 + 1];
    const x2 = pts[j * 2]; const y2 = pts[j * 2 + 1];
    const dx = x2 - x1; const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len; const ny = -dx / len;
    const [fx, fy] = farPt(fr, (x1 + x2) / 2, (y1 + y2) / 2);
    if (nx * (fx - (x1 + x2) / 2) + ny * (fy - (y1 + y2) / 2) <= 0.0001) continue;
    const col = ny < -0.75 ? cols.top : Math.abs(nx) > 0.75 ? cols.side : cols.mid;
    const a = farPt(fr, x2, y2);
    const b = farPt(fr, x1, y1);
    poly(c, col, [x1, y1, x2, y2, a[0], a[1], b[0], b[1]]);
  }
}

interface LightRect { x: number; y: number; w: number; h: number; round?: boolean }

function tailRects(sp: Spec): LightRect[] {
  const y = -GAP - sp.bh * 0.62;
  const out: LightRect[] = [];
  const bw = sp.bw;
  for (const s of [-1, 1]) {
    switch (sp.tail) {
      case 'pair': out.push({ x: s < 0 ? -bw + 5 : bw - 25, y: y - 7, w: 20, h: 14 }); break;
      case 'slim': out.push({ x: s < 0 ? -bw + 5 : bw * 0.3, y: y - 3, w: bw * 0.7 - 5, h: 6 }); break;
      case 'tri':
        for (let k = 0; k < 3; k++) out.push({ x: s < 0 ? -bw + 6 + k * 9 : bw - 6 - 6 - k * 9, y: y - 8, w: 6, h: 16 });
        break;
      case 'bar': if (s > 0) out.push({ x: -bw + 6, y: y - 3, w: bw * 2 - 12, h: 6 }); break;
      case 'round': out.push({ x: s < 0 ? -bw + 10 : bw - 24, y: y - 7, w: 14, h: 14, round: true }); break;
      case 'wide': out.push({ x: s < 0 ? -bw + 8 : bw - 8 - 36, y: y - 5, w: 36, h: 10 }); break;
      case 'tall': out.push({ x: s < 0 ? -bw + 3 : bw - 15, y: -50, w: 12, h: 24 }); break;
      case 'led': if (s > 0) out.push({ x: -7, y: -23, w: 14, h: 5 }); break;
    }
  }
  return out;
}

export function carAnchors(shape: CarShape): CarAnchors {
  const sp = SPECS[shape];
  const ex = sp.exX ?? sp.bw * 0.5;
  return {
    lightY: -GAP - sp.bh * 0.62, lightL: -sp.bw * 0.72, lightR: sp.bw * 0.72,
    exY: sp.exY ?? -GAP - 3, exL: -ex, exR: ex,
  };
}


// ---- oblique-prism toolkit for the hand-built cars (roadster cockpit, van, formula) ----

interface Pt {
  (x: number, d: number, h?: number): [number, number];
  /** Perspective scale at depth d, for sizing things drawn on a far face. */
  f(d: number): number;
}

/** Projection of (x, depth, height) onto the cell around a base row `y0` (ground = 0, y down), with perspective about the ground centre. */
function makeP(y0: number, yaw: number, sq: number, ky = KY, kx = KX, kp = KP): Pt {
  const P = ((x: number, d: number, h = 0): [number, number] => {
    const f = 1 / (1 + kp * d);
    return [x * sq * f + yaw * kx * d, (y0 - h) * f - ky * d];
  }) as Pt;
  P.f = (d) => 1 / (1 + kp * d);
  return P;
}

function flat(pts: Array<[number, number]>): number[] {
  const out: number[] = [];
  for (const p of pts) out.push(p[0], p[1]);
  return out;
}

interface PrismCols { top: string; back: string; side: string }

/** An axis-aligned box: x0..x1, depth d0 (near) .. d1 (far), height h0..h1. Draws the visible side, top and back faces. */
function prism(c: Ctx2D, P: Pt, yaw: number, x0: number, x1: number, d0: number, d1: number, h0: number, h1: number, cols: PrismCols): void {
  if (Math.abs(yaw) > 0.03) {
    const sx = yaw < 0 ? x0 : x1;
    poly(c, cols.side, flat([P(sx, d0, h0), P(sx, d1, h0), P(sx, d1, h1), P(sx, d0, h1)]));
  }
  poly(c, cols.top, flat([P(x0, d0, h1), P(x1, d0, h1), P(x1, d1, h1), P(x0, d1, h1)]));
  poly(c, cols.back, flat([P(x0, d0, h0), P(x1, d0, h0), P(x1, d0, h1), P(x0, d0, h1)]));
}

function cols3(hex: string, up = 0.22, down = -0.34): PrismCols {
  return { top: shade(hex, up), back: hex, side: shade(hex, down) };
}

/** Five-petal flower, squashed horizontally by `sx` for a decal on a foreshortened face. */
function flower(c: Ctx2D, cx: number, cy: number, r: number, petal: string, mid: string, sx = 1, rot = 0): void {
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * r * 0.62 * sx;
    const py = cy + Math.sin(a) * r * 0.62;
    c.fillStyle = petal;
    c.beginPath();
    c.ellipse(px, py, r * 0.46 * sx, r * 0.46, a, 0, Math.PI * 2);
    c.fill();
  }
  ell(c, mid, cx, cy, r * 0.3 * sx, r * 0.3);
}

function fillGradientPoly(c: Ctx2D, hex: string, hex2: string | undefined, pts: number[], x0: number, x1: number): void {
  if (!hex2) return poly(c, hex, pts);
  const gr = c.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, hex);
  gr.addColorStop(1, hex2);
  c.fillStyle = gr;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}

const SKIN = '#e8b48c';
const HAIR = '#d98a2b';
const CHROME = '#dde1ea';

/** Open cockpit of the roadster: seats, steering wheel, windscreen and the driver with flapping hair and scarf. */
function paintCockpit(c: Ctx2D, sp: Spec, mid: string, yaw: number, sq: number, topY: number): void {
  const P = makeP(topY, yaw, sq);
  const xr = sp.bw * 0.64;
  const d0 = 14;
  const d1 = 58;
  // chrome coaming and dark interior
  poly(c, CHROME, flat([P(-xr - 3, d0 - 3), P(xr + 3, d0 - 3), P(xr + 3, d1 + 2), P(-xr - 3, d1 + 2)]));
  poly(c, '#1b1622', flat([P(-xr, d0), P(xr, d0), P(xr, d1), P(-xr, d1)]));
  poly(c, '#352b3f', flat([P(-xr, d1 - 9), P(xr, d1 - 9), P(xr, d1), P(-xr, d1)])); // dashboard
  // windscreen: tinted glass, highlight, chrome frame
  poly(c, 'rgba(120,170,240,0.42)', flat([P(-xr + 2, d1, 0), P(xr - 2, d1, 0), P(xr - 5, d1, 16), P(-xr + 5, d1, 16)]));
  poly(c, 'rgba(255,255,255,0.2)', flat([P(-xr + 9, d1, 1), P(-xr + 26, d1, 1), P(-xr + 20, d1, 15), P(-xr + 6, d1, 15)]));
  c.strokeStyle = CHROME;
  c.lineWidth = 2.4;
  c.lineJoin = 'round';
  c.beginPath();
  const g = [P(-xr + 2, d1, 0), P(-xr + 5, d1, 16), P(xr - 5, d1, 16), P(xr - 2, d1, 0)];
  c.moveTo(g[0][0], g[0][1]);
  for (let i = 1; i < g.length; i++) c.lineTo(g[i][0], g[i][1]);
  c.stroke();
  // steering wheel
  const dx = -xr * 0.45;
  const [wx, wy] = P(dx, 46, 8);
  c.strokeStyle = '#0d0b14';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(wx, wy, 10 * sq * P.f(46), 4.4 * P.f(46), 0, 0, Math.PI * 2);
  c.stroke();
  // driver torso (shirt) and shoulders
  const shirt = luma(mid) > 0.5 ? '#2f4fa8' : '#f4f0e4';
  poly(c, shirt, flat([P(dx - 17, 30, 10), P(dx + 17, 30, 10), P(dx + 13, 32, 30), P(dx - 13, 32, 30)]));
  poly(c, shade(shirt, -0.22), flat([P(dx + 17, 30, 10), P(dx + 13, 32, 30), P(dx + 7, 32, 26)]));
  // bench seat backs: the empty passenger side, then the driver side in front of the torso
  const seat = '#c99a62';
  const seatTop = '#efd9b0';
  prism(c, P, yaw, 3, xr - 4, 20, 27, 0, 15, { top: seatTop, back: seat, side: shade(seat, -0.3) });
  prism(c, P, yaw, 5, 12, 20, 25, 15, 21, { top: seatTop, back: shade(seat, 0.08), side: shade(seat, -0.3) }); // headrest nub
  prism(c, P, yaw, -xr + 4, -3, 20, 27, 0, 12, { top: seatTop, back: seat, side: shade(seat, -0.3) });
  // head: hair covers the back and top
  const [hx, hy] = P(dx, 34, 41);
  const wind = -yaw * 5;
  const hairFlap = [
    [hx - 6, hy + 1, hx - 19 + wind, hy + 14, hx - 8, hy + 9],
    [hx + 6, hy + 1, hx + 19 + wind, hy + 13, hx + 8, hy + 9],
    [hx - 1, hy + 4, hx - 6 + wind * 1.4, hy + 19, hx + 4, hy + 10],
  ];
  for (const f of hairFlap) poly(c, shade(HAIR, -0.12), f);
  rect(c, SKIN, hx - 3.4, hy + 4, 6.8, 7);
  ell(c, SKIN, hx - 9, hy + 1, 2.2, 3);
  ell(c, SKIN, hx + 9, hy + 1, 2.2, 3);
  ell(c, HAIR, hx, hy, 9.4, 9.6);
  poly(c, shade(HAIR, 0.28), [hx - 6, hy - 7, hx + 5, hy - 8, hx + 7, hy - 2, hx - 4, hy - 3]);
  poly(c, shade(HAIR, -0.22), [hx - 9, hy + 1, hx - 4, hy + 4, hx + 4, hy + 4, hx + 9, hy + 1, hx + 8, hy + 8, hx - 8, hy + 8]);
  // scarf: knot round the neck and two ribbons streaming back over the seat
  const scarf = luma(mid) > 0.5 ? '#ff4f6e' : '#e8365d';
  rect(c, scarf, hx - 7, hy + 10, 14, 4.5);
  const sw = wind * 0.8;
  poly(c, scarf, [hx + 3, hy + 11, hx + 10, hy + 12, hx + 27 + sw, hy + 20, hx + 36 + sw, hy + 27, hx + 23 + sw, hy + 26, hx + 13 + sw, hy + 20]);
  poly(c, shade(scarf, -0.22), [hx + 4, hy + 13, hx + 13, hy + 17, hx + 31 + sw, hy + 33, hx + 21 + sw, hy + 31, hx + 10, hy + 22]);
}

/** Camper van: two-tone box with a white band, rear window, spare wheel and per-paint flower decals. */
function paintVan(c: Ctx2D, sp: Spec, hex: string, hex2: string | undefined, yaw: number, sq: number): void {
  const bw = sp.bw * sq;
  const P = makeP(0, yaw, sq);
  const dark = '#17151f';
  const D = sp.deckD;
  const cream = mix('#f8f4ea', hex, 0.04);
  const band = '#fffaf0';
  const lowTop = 48;
  const bandTop = 57;
  const roofTop = 82;
  // tyres
  for (const s of [-1, 1]) {
    rect(c, dark, s < 0 ? -bw - 2 : bw - 26, -34, 28, 34);
    rect(c, '#2b2938', s < 0 ? -bw - 2 : bw - 26, -34, 28, 5);
  }
  const lowCols: PrismCols = { top: shade(hex, 0.28), back: hex, side: shade(hex, -0.34) };
  prism(c, P, yaw, -sp.bw, sp.bw, 0, D, GAP, lowTop, lowCols);
  if (hex2) fillGradientPoly(c, hex, hex2, flat([P(-sp.bw, 0, GAP), P(sp.bw, 0, GAP), P(sp.bw, 0, lowTop), P(-sp.bw, 0, lowTop)]), -bw, bw);
  prism(c, P, yaw, -sp.bw, sp.bw, 0, D, lowTop, bandTop, { top: band, back: band, side: shade(band, -0.18) });
  prism(c, P, yaw, -sp.bw + 2, sp.bw - 2, 0, D, bandTop, roofTop, { top: shade(cream, 0.2), back: cream, side: shade(cream, -0.26) });
  // roof panel + a low roof vent
  prism(c, P, yaw, -sp.bw + 12, sp.bw - 12, 6, D - 6, roofTop, roofTop + 4, { top: shade(cream, 0.35), back: shade(cream, -0.05), side: shade(cream, -0.3) });
  prism(c, P, yaw, -9, 9, 24, 44, roofTop + 4, roofTop + 9, { top: shade(cream, 0.4), back: shade(cream, -0.15), side: shade(cream, -0.35) });

  // rear face: window in the cream upper box, vents and details on the lower box
  const bx = sp.bw - 2;
  poly(c, 'rgba(10,8,30,0.10)', flat([P(0, 0, GAP), P(sp.bw, 0, GAP), P(sp.bw, 0, lowTop), P(0, 0, lowTop)]));
  // rear window with a soft frame
  poly(c, shade(cream, -0.22), flat([P(-bx + 7, 0, bandTop + 5), P(bx - 7, 0, bandTop + 5), P(bx - 11, 0, roofTop - 4), P(-bx + 11, 0, roofTop - 4)]));
  poly(c, '#141a30', flat([P(-bx + 11, 0, bandTop + 8), P(bx - 11, 0, bandTop + 8), P(bx - 15, 0, roofTop - 7), P(-bx + 15, 0, roofTop - 7)]));
  poly(c, 'rgba(130,160,235,0.35)', flat([P(-bx + 17, 0, bandTop + 9), P(-bx + 33, 0, bandTop + 9), P(-bx + 41, 0, roofTop - 8), P(-bx + 24, 0, roofTop - 8)]));
  // lower panel: white V-less band accent line + vents
  for (let i = 0; i < 4; i++) {
    const a = P(-22 + i * 5, 0, 22);
    rect(c, shade(hex, -0.3), a[0], a[1] - 7, 2.5, 8);
  }
  // spare wheel on the back
  const sc = P(0, 0, 33);
  ell(c, '#0e0d16', sc[0], sc[1], 17 * sq, 17);
  ell(c, '#2b2938', sc[0], sc[1], 14 * sq, 14);
  ell(c, mix(hex, '#ffffff', 0.35), sc[0], sc[1], 8.5 * sq, 8.5);
  ell(c, shade(hex, -0.3), sc[0], sc[1], 3.4 * sq, 3.4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ell(c, '#17151f', sc[0] + Math.cos(a) * 5.4 * sq, sc[1] + Math.sin(a) * 5.4, 1.1, 1.1);
  }
  // flower decals either side of the spare wheel
  for (const [xx, hh, r, k] of [[-37, 37, 9, 0], [-43, 22, 6, 1], [37, 37, 9, 1], [43, 22, 6, 2]] as const) {
    const [fx, fy] = P(xx, 0, hh);
    flower(c, fx, fy, r, flowerPetal(hex, k), '#ffd45a', sq, k * 0.6);
  }
  // bumper + plate
  const [bx0, by0] = P(-sp.bw - 3, 0, 9);
  rect(c, '#c9cdd8', bx0, by0 - 8, (sp.bw + 3) * 2 * sq, 8);
  rect(c, '#ffffff', bx0, by0 - 8, (sp.bw + 3) * 2 * sq, 2);
  rect(c, '#7c8294', bx0, by0 - 2, (sp.bw + 3) * 2 * sq, 2);
  rect(c, '#efe9d8', -13, -GAP - 9, 26, 9);
  rect(c, '#2a2d3a', -10, -GAP - 6.5, 20, 4);
  for (const s of [-1, 1]) {
    ell(c, '#0e0d16', s * sp.bw * 0.66, -GAP - 1, 7, 3.6);
    ell(c, '#6a6a78', s * sp.bw * 0.66, -GAP - 1, 6.4, 3.2);
    ell(c, '#0e0d16', s * sp.bw * 0.66, -GAP - 1.4, 5, 2.4);
  }
  for (const r of tailRects(sp)) {
    rect(c, '#e8e2d0', r.x * sq - 2, r.y - 2, r.w * sq + 4, r.h + 4);
    rect(c, '#b01c38', r.x * sq, r.y, r.w * sq, r.h);
    rect(c, '#d9334f', r.x * sq, r.y, r.w * sq, r.h * 0.45);
  }
}

/** A flower tint from the paint: hue-shifted and lightened so it contrasts with the body. */
function flowerPetal(hex: string, k: number): string {
  const shifts = [165, 205, 120];
  return tintHue(hex, shifts[k % 3], 0.82, 0.7);
}

/** A tyre seen from behind and above: rounded tread face, grooved top, hub on the visible flank. */
function tyrePrism(c: Ctx2D, P: Pt, yaw: number, x0: number, x1: number, d0: number, d1: number, h: number, sq: number): void {
  const side = '#14131d';
  if (Math.abs(yaw) > 0.03) {
    const sx = yaw < 0 ? x0 : x1;
    poly(c, side, flat([P(sx, d0, 0), P(sx, d1, 0), P(sx, d1, h), P(sx, d0, h)]));
    const [hx, hy] = P(sx, (d0 + d1) / 2, h * 0.5);
    ell(c, '#2b2938', hx, hy, Math.abs(yaw) * 9 + 1, h * 0.36);
    ell(c, '#aeb4c4', hx, hy, Math.abs(yaw) * 5 + 0.6, h * 0.22);
  }
  poly(c, '#3a384c', flat([P(x0, d0, h), P(x1, d0, h), P(x1, d1, h), P(x0, d1, h)]));
  for (const f of [0.33, 0.66]) {
    const xa = x0 + (x1 - x0) * f;
    const a = P(xa, d0, h);
    const b = P(xa, d1, h);
    c.strokeStyle = '#201e2c';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }
  const [lx, ly] = P(x0, d0, 0);
  const fs = P.f(d0);
  const w = (x1 - x0) * sq * fs;
  const th = h * fs;
  const r = Math.min(7, w * 0.3);
  c.fillStyle = '#201e2c';
  c.beginPath();
  c.moveTo(lx, ly);
  c.lineTo(lx, ly - th + r);
  c.quadraticCurveTo(lx, ly - th, lx + r, ly - th);
  c.lineTo(lx + w - r, ly - th);
  c.quadraticCurveTo(lx + w, ly - th, lx + w, ly - th + r);
  c.lineTo(lx + w, ly);
  c.closePath();
  c.fill();
  rect(c, '#2e2c3d', lx + w * 0.12, ly - th * 0.55, w * 0.76, 2);
  rect(c, '#2e2c3d', lx + w * 0.12, ly - th * 0.25, w * 0.76, 2);
}

/** Open-wheel single-seater: exposed wheels, wings, airbox, helmet; very low. Seen from a slightly higher camera. */
function paintFormula(c: Ctx2D, sp: Spec, hex: string, hex2: string | undefined, yaw: number, sq: number): void {
  const P = makeP(0, yaw, sq, 0.4, 0.3, 0.003);
  const mid = hex2 ? mix(hex, hex2, 0.5) : hex;
  const carbon: PrismCols = { top: '#3b3d52', back: '#232434', side: '#12121c' };
  const body = cols3(mid, 0.25, -0.34);
  const light: PrismCols = { top: shade(mid, 0.4), back: shade(mid, -0.02), side: shade(mid, -0.38) };
  const helmetCol = luma(mid) > 0.82 ? mix('#26283a', mid, 0.25) : '#f4efe4';

  // front wing + endplates (farthest)
  prism(c, P, yaw, -62, 62, 150, 164, 4, 8, carbon);
  prism(c, P, yaw, -24, 24, 152, 166, 8, 11, light);
  for (const s of [-1, 1]) prism(c, P, yaw, s < 0 ? -64 : 61, s < 0 ? -61 : 64, 148, 168, 3, 14, body);
  // front tyres
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -66 : 46;
    tyrePrism(c, P, yaw, x0, x0 + 20, 118, 146, 30, sq);
  }
  // nose, tub, sidepods, engine cover (far to near)
  prism(c, P, yaw, -7, 7, 104, 160, 8, 14, body);
  prism(c, P, yaw, -16, 16, 56, 108, 8, 22, body);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -44 : 17;
    prism(c, P, yaw, xa, xa + 27, 26, 90, 7, 19, light);
    const xi = xa + (s < 0 ? 5 : 6);
    poly(c, '#17151f', flat([P(xi, 26, 9), P(xi + 16, 26, 9), P(xi + 16, 26, 16), P(xi, 26, 16)]));
  }
  // cockpit opening + driver helmet, then the airbox in front of it
  poly(c, '#0c0b14', flat([P(-10, 44, 22), P(10, 44, 22), P(9, 72, 22), P(-9, 72, 22)]));
  const shoulders = helmetCol === '#f4efe4' ? mix(mid, '#17151f', 0.4) : '#e8e2d0';
  poly(c, shoulders, flat([P(-12, 52, 22), P(12, 52, 22), P(9, 54, 30), P(-9, 54, 30)]));
  const [hx, hy] = P(0, 58, 36);
  ell(c, '#0c0b14', hx, hy + 6, 9 * sq, 4.6);
  ell(c, helmetCol, hx, hy, 9.4 * sq, 10);
  poly(c, shade(helmetCol, -0.28), [hx - 8.4 * sq, hy + 1, hx + 8.4 * sq, hy + 1, hx + 6.5 * sq, hy + 8, hx - 6.5 * sq, hy + 8]);
  rect(c, hex, hx - 2.6 * sq, hy - 10, 5.2 * sq, 19);
  poly(c, 'rgba(255,255,255,0.6)', [hx - 6 * sq, hy - 6.5, hx - 1.5, hy - 9.5, hx - 2.4, hy - 3.2, hx - 6.2 * sq, hy - 1]);
  prism(c, P, yaw, -9, 9, 18, 40, 18, 35, { top: shade(mid, 0.42), back: shade(mid, -0.14), side: shade(mid, -0.4) });
  poly(c, '#0e0d16', flat([P(-4.5, 18, 22), P(4.5, 18, 22), P(3.5, 18, 31), P(-3.5, 18, 31)]));
  prism(c, P, yaw, -12, 12, 0, 34, 8, 22, body);
  // gearbox, exhaust, brake light
  const [ex, ey] = P(0, 0, 14);
  ell(c, '#0e0d16', ex, ey, 6, 3.4);
  ell(c, '#6a6a78', ex, ey, 5.4, 3);
  ell(c, '#0e0d16', ex, ey - 0.3, 4.2, 2);
  for (const r of tailRects(sp)) {
    rect(c, '#b01c38', r.x * sq, r.y, r.w * sq, r.h);
    rect(c, '#d9334f', r.x * sq, r.y, r.w * sq, r.h * 0.45);
  }
  // suspension links
  c.strokeStyle = '#17151f';
  c.lineWidth = 2.2;
  for (const s of [-1, 1]) {
    for (const [d, h] of [[8, 22], [26, 14]] as const) {
      const a = P(s * 12, d, h);
      const b = P(s * 52, d + 2, 18);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
  }
  // rear tyres (big, exposed)
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -80 : 52;
    tyrePrism(c, P, yaw, x0, x0 + 28, 0, 38, 42, sq);
  }
  // rear wing: pillar, flap, main plane and endplates (nearest)
  prism(c, P, yaw, -4, 4, 2, 7, 22, 36, carbon);
  prism(c, P, yaw, -46, 46, -2, 12, 30, 33, carbon);
  prism(c, P, yaw, -50, 50, -6, 10, 35, 39, { top: shade(mid, 0.2), back: shade(mid, -0.22), side: shade(mid, -0.4) });
  prism(c, P, yaw, -50, 50, -6, 10, 39, 41, carbon);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -54 : 50;
    prism(c, P, yaw, xa, xa + 4, -8, 16, 26, 46, body);
  }
  prism(c, P, yaw, -30, 30, -4, 8, 8, 11, carbon);
}

/** Shaker hood scoop: rises from the far end of the hood and shows above the roofline. */
function paintScoop(c: Ctx2D, sp: Spec, mid: string, cols: Cols, yaw: number, sq: number, topY: number): void {
  const P = makeP(topY, yaw, sq);
  const d = sp.deckD - 26;
  const L = 26;
  const h = 30;
  const wb = 31;
  const wt = 22;
  // a chamfered hump in body paint with a lit top and black intake slots; the flank shows while steering
  if (Math.abs(yaw) > 0.03) {
    const sx = yaw < 0 ? -1 : 1;
    poly(c, cols.side, flat([P(sx * wb, d, 0), P(sx * wb, d + L, 0), P(sx * wt, d + L, h), P(sx * wt, d, h)]));
  }
  poly(c, shade(mid, -0.12), flat([P(-wb, d, 0), P(wb, d, 0), P(wt, d, h), P(-wt, d, h)]));
  poly(c, shade(mid, 0.32), flat([P(-wt, d, h), P(wt, d, h), P(wt, d + L, h), P(-wt, d + L, h)]));
  for (let i = -1; i <= 1; i++) {
    poly(c, '#17151f', flat([P(i * 13 - 3.5, d + 5, h), P(i * 13 + 3.5, d + 5, h), P(i * 13 + 3.5, d + 20, h), P(i * 13 - 3.5, d + 20, h)]));
  }
  poly(c, '#17151f', flat([P(-wb + 6, d, 5), P(wb - 6, d, 5), P(wt + 2, d, 11), P(-wt - 2, d, 11)])); // black base trim
}

/**
 * Paint one car into a CELL_W x CELL_H cell. `yaw` in [-1, 1]: negative = turning left (shows the left flank).
 */
export function paintCar(c: Ctx2D, shape: CarShape, hex: string, hex2: string | undefined, yaw: number, preview = false): void {
  const sp = SPECS[shape];
  const sq = 1 - 0.05 * Math.abs(yaw);
  const mid = hex2 ? mix(hex, hex2, 0.5) : hex;
  const cols: Cols = { top: shade(mid, 0.28), mid: shade(mid, 0.02), side: shade(mid, -0.34) };
  const dark = '#17151f';
  const bw = sp.bw * sq;
  const ww = sp.ww * sq;
  const topY = -GAP - sp.bh;
  c.save();
  c.translate(OX, BASE_Y);
  if (shape === 'van') {
    paintVan(c, sp, hex, hex2, yaw, sq);
    if (preview) glow(c, '#ff3b5a', 0, -GAP - sp.bh * 0.4, bw, 10, 3, 0.05);
    c.restore();
    return;
  }
  if (shape === 'formula') {
    paintFormula(c, sp, hex, hex2, yaw, sq);
    if (preview) glow(c, '#ff3b5a', 0, -24, bw * 0.5, 8, 3, 0.05);
    c.restore();
    return;
  }

  // tyres
  const tw = sp.tyreW ?? 32;
  for (const s of [-1, 1]) {
    rect(c, dark, s < 0 ? -bw - 3 : bw + 3 - tw, -36, tw, 36);
    rect(c, '#2b2938', s < 0 ? -bw - 3 : bw + 3 - tw, -36, tw, 5);
  }

  // front wheel peeking out below the visible flank, smaller than the rear one (drawn behind the body)
  if (Math.abs(yaw) > 0.1) {
    const sx = yaw < 0 ? -1 : 1;
    const dw = (sp.deckD + 8) * 0.72;
    const fw = farOf(yaw, dw);
    const [wx, wy] = farPt(fw, sx * ww, 0);
    const ww2 = tw * fw.f * 0.6;
    const wh = 24 * fw.f;
    const x0 = wx - ww2 / 2 + sx * 2 * fw.f;
    rect(c, '#100f18', x0, wy - wh, ww2, wh);
    rect(c, '#2b2938', x0, wy - wh, ww2, 3);
  }

  // body shell
  const body = [-ww, -GAP, -bw, -GAP - sp.bh * 0.38, -bw + 3, topY, bw - 3, topY, bw, -GAP - sp.bh * 0.38, ww, -GAP];
  sweep(c, body, sp.deckD + 8, yaw, cols);
  // deck stripes
  const stripe = luma(mid) > 0.78 ? '#2a2d3a' : '#fbf6ea';
  const deckF = farOf(yaw, sp.deckD + 8);
  const stripes = sp.twin ? [-22, 12] : [-6];
  for (const sx of stripes) {
    const wdt = sp.twin ? 10 : 12;
    const a = farPt(deckF, (sx + wdt) * sq, topY);
    const b = farPt(deckF, sx * sq, topY);
    poly(c, stripe, [sx * sq, topY, (sx + wdt) * sq, topY, a[0], a[1], b[0], b[1]]);
  }

  if (sp.scoop) paintScoop(c, sp, mid, cols, yaw, sq, topY);
  if (sp.open) paintCockpit(c, sp, mid, yaw, sq, topY);
  // cabin
  if (!sp.open) {
  c.save();
  const cabF = 1 / (1 + KP * sp.cabOff);
  c.translate(yaw * KX * sp.cabOff, topY * cabF - KY * sp.cabOff);
  c.scale(cabF, cabF);
  const cw = sp.cw * sq;
  const ctw = sp.ctw * sq;
  const cab = [-cw, 0, -ctw, -sp.ch, ctw, -sp.ch, cw, 0];
  const cabCols: Cols = { top: shade(mid, 0.18), mid: shade(mid, -0.12), side: shade(mid, -0.4) };
  sweep(c, cab, sp.cabD, yaw, cabCols, sp.cabOff);
  poly(c, shade(mid, -0.18), cab);
  const g = [-cw + 6, -3, -ctw + 5, -sp.ch + 6, ctw - 5, -sp.ch + 6, cw - 6, -3];
  poly(c, '#141a30', g);
  poly(c, 'rgba(120,150,230,0.35)', [g[0] + 4, g[1], g[2] + 3, g[3], g[2] + 20, g[3], g[0] + 24, g[1]]);
  if (shape === 'hyper') poly(c, 'rgba(255,255,255,0.12)', [-ctw + 6, -sp.ch + 7, ctw - 6, -sp.ch + 7, 0, -sp.ch * 0.45]);
  // roof stripe
  const roofF = farOf(yaw, sp.cabD, sp.cabOff);
  for (const rx of sp.roofTwin ? [-16, 6] : [-6]) {
    const rw = sp.roofTwin ? 10 : 12;
    const a = farPt(roofF, (rx + rw) * sq, -sp.ch);
    const b = farPt(roofF, rx * sq, -sp.ch);
    poly(c, stripe, [rx * sq, -sp.ch, (rx + rw) * sq, -sp.ch, a[0], a[1], b[0], b[1]]);
  }
  if (sp.wing === 'lip') {
    rect(c, dark, -ctw - 4, -sp.ch - 4, ctw * 2 + 8, 5);
    rect(c, shade(mid, -0.2), -ctw - 4, -sp.ch - 4, ctw * 2 + 8, 2);
  }
  c.restore();
  }

  // wings and fins sit in front of the cabin from the camera
  if (sp.wing === 'duck') {
    const wf = farOf(yaw, 12);
    const wh = sp.wingH ?? 9;
    if (wh > 9) {
      // pronounced ducktail: a thin kicked-up lip with a lit top edge and end caps
      const lip = 4 * (1 + Math.abs(yaw) * 0.5);
      const wf2 = farOf(yaw, 12 * 0.35);
      const l1 = farPt(wf2, bw - 8, topY - wh);
      const l2 = farPt(wf2, -bw + 8, topY - wh);
      poly(c, cols.top, [-bw + 8, topY - wh, bw - 8, topY - wh, l1[0], l1[1], l2[0], l2[1]]);
      rect(c, shade(mid, -0.12), -bw + 8, topY - wh + lip * 0.4, bw * 2 - 16, wh - lip * 0.4 + 2);
      rect(c, shade(mid, -0.42), -bw + 8, topY - 1, bw * 2 - 16, 3);
      for (const s2 of [-1, 1]) rect(c, shade(mid, -0.3), s2 < 0 ? -bw + 6 : bw - 10, topY - wh - 2, 4, wh + 4);
    } else {
      const w1 = farPt(wf, bw - 6, topY);
      const w2 = farPt(wf, -bw + 6, topY);
      poly(c, cols.top, [-bw + 6, topY, -bw + 10, topY - wh, bw - 10, topY - wh, bw - 6, topY, w1[0], w1[1], w2[0], w2[1]]);
      poly(c, shade(mid, -0.05), [-bw + 6, topY, -bw + 10, topY - wh, bw - 10, topY - wh, bw - 6, topY]);
    }
  } else if (sp.wing === 'split') {
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -bw + 2 : 6;
      const x1 = s < 0 ? -6 : bw - 2;
      rect(c, dark, s * bw * 0.5 - 3, topY - 24, 6, 26);
      poly(c, '#1b1a28', [x0, topY - 24, x1, topY - 24, x1, topY - 32, x0 + (s < 0 ? 0 : 0), topY - 32]);
      const sf = farOf(yaw, 8);
      const s1 = farPt(sf, x1, topY - 32);
      const s2 = farPt(sf, x0, topY - 32);
      poly(c, cols.top, [x0, topY - 32, x1, topY - 32, s1[0], s1[1], s2[0], s2[1]]);
      rect(c, hex, s < 0 ? x0 : x1 - 5, topY - 32, 5, 8);
    }
  } else if (sp.wing === 'fins') {
    for (const s of [-1, 1]) {
      const fx = s * (bw - 16);
      poly(c, shade(mid, -0.15), [fx - 5, topY, fx + 5, topY, fx + 3, topY - 36, fx - 3, topY - 36]);
      const ff = farOf(yaw, 20);
      const f1 = farPt(ff, fx + 3, topY - 36);
      const f2 = farPt(ff, fx - 3, topY - 36);
      poly(c, cols.top, [fx - 3, topY - 36, fx + 3, topY - 36, f1[0], f1[1], f2[0], f2[1]]);
      poly(c, '#17151f', [fx - 4, topY - 6, fx + 4, topY - 6, fx + 3, topY - 12, fx - 3, topY - 12]);
    }
    rect(c, dark, -bw + 14, topY - 4, bw * 2 - 28, 4);
  }

  // rear face
  if (hex2) {
    const gr = c.createLinearGradient(-bw, 0, bw, 0);
    gr.addColorStop(0, hex);
    gr.addColorStop(1, hex2);
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(body[0], body[1]);
    for (let i = 2; i < body.length; i += 2) c.lineTo(body[i], body[i + 1]);
    c.closePath();
    c.fill();
  } else {
    poly(c, hex, body);
  }
  poly(c, 'rgba(255,255,255,0.14)', [-bw + 3, topY, bw - 3, topY, bw, -GAP - sp.bh * 0.38, -bw, -GAP - sp.bh * 0.38]);
  poly(c, 'rgba(10,8,30,0.12)', [0, topY, bw - 3, topY, bw, -GAP - sp.bh * 0.38, ww, -GAP, 0, -GAP]);
  // lower valance + diffuser
  const vy = -GAP - sp.bh * 0.3;
  poly(c, '#1d1b2b', [-ww, -GAP, -ww - (bw - ww) * 0.0 - 2, vy, ww + 2, vy, ww, -GAP]);
  if (!sp.chrome) for (let i = -3; i <= 3; i++) rect(c, '#2d2a3d', i * ww * 0.22 - 1.5, -GAP - 11, 3, 10);
  // plate + exhausts
  const py = sp.chrome ? -GAP - 30 : -GAP - 21;
  rect(c, '#efe9d8', -13, py, 26, 11);
  rect(c, '#2a2d3a', -10, py + 3, 20, 5);
  if (sp.chrome) {
    // chrome trim line and bumper with overriders
    rect(c, CHROME, -bw + 6, topY + 6, bw * 2 - 12, 2);
    rect(c, '#8e94a6', -bw + 6, topY + 8, bw * 2 - 12, 1);
    rect(c, CHROME, -ww - 5, -GAP - 8, (ww + 5) * 2, 9);
    rect(c, '#ffffff', -ww - 5, -GAP - 8, (ww + 5) * 2, 2.5);
    rect(c, '#7c8294', -ww - 5, -GAP - 1.5, (ww + 5) * 2, 2.5);
    for (const s of [-1, 1]) {
      ell(c, '#8e94a6', s * ww * 0.55, -GAP - 3.5, 5, 6);
      ell(c, '#ffffff', s * ww * 0.55 - 1, -GAP - 5, 2.2, 3);
    }
  }
  for (const s of [-1, 1]) {
    ell(c, '#0e0d16', s * bw * 0.5, -GAP - 3, 8, 4);
    ell(c, '#6a6a78', s * bw * 0.5, -GAP - 3, 8, 4.6);
    ell(c, '#0e0d16', s * bw * 0.5, -GAP - 3.4, 6.2, 3);
  }
  // tail lights (dim); brake overlay brightens these
  for (const r of tailRects(sp)) {
    if (r.round) {
      const lx = (r.x + r.w / 2) * sq;
      const ly = r.y + r.h / 2;
      ell(c, CHROME, lx, ly, (r.w / 2 + 3) * sq, r.h / 2 + 3);
      ell(c, '#b01c38', lx, ly, (r.w / 2) * sq, r.h / 2);
      ell(c, '#d9334f', lx - 1, ly - 2, (r.w / 2) * sq * 0.6, r.h / 2 * 0.5);
      continue;
    }
    rect(c, '#b01c38', r.x * sq, r.y, r.w * sq, r.h);
    rect(c, '#d9334f', r.x * sq, r.y, r.w * sq, r.h * 0.45);
  }
  if (sp.tail === 'bar') {
    const r = tailRects(sp)[0];
    rect(c, '#ffd0d8', -12, r.y, 24, r.h);
  }
  if (preview) glow(c, '#ff3b5a', 0, -GAP - sp.bh * 0.62, bw, 10, 3, 0.05);
  c.restore();
}

/** Bright brake lights and their halos, same cell layout as paintCar. */
export function paintBrake(c: Ctx2D, shape: CarShape, yaw: number): void {
  const sp = SPECS[shape];
  const sq = 1 - 0.05 * Math.abs(yaw);
  c.save();
  c.translate(OX, BASE_Y);
  for (const r of tailRects(sp)) {
    const cx = (r.x + r.w / 2) * sq;
    const cy = r.y + r.h / 2;
    glow(c, '#ff2a4a', cx, cy, r.w * sq * 0.9 + 12, r.h * 1.2 + 10, 5, 0.55);
  }
  for (const r of tailRects(sp)) {
    if (r.round) {
      const cx = (r.x + r.w / 2) * sq;
      const cy = r.y + r.h / 2;
      ell(c, '#ff4a62', cx, cy, (r.w / 2 + 1) * sq, r.h / 2 + 1);
      ell(c, '#ffe6ea', cx, cy - 1, (r.w / 2 - 3) * sq, r.h / 2 - 3);
      continue;
    }
    rect(c, '#ff4a62', r.x * sq - 1, r.y - 1, r.w * sq + 2, r.h + 2);
    rect(c, '#ffe6ea', r.x * sq + 1, r.y + 1, r.w * sq - 2, Math.max(2, r.h * 0.4));
  }
  c.restore();
}
