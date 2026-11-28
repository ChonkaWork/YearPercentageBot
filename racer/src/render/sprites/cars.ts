// Procedural cars, seen from behind and above. One generic painter driven by a per-shape spec;
// the body is an oblique extrusion of the rear-face outline, so steering frames just change `yaw`.
import { luma, mix, shade } from '../colors';
import type { CarId } from '../../shared/types';
import { type Ctx2D, ell, glow, poly, rect } from './draw';

export type CarShape = 'hatch' | 'coupe' | 'muscle' | 'wedge' | 'fastback' | 'hyper';

export const SHAPE_OF: Readonly<Record<CarId, CarShape>> = {
  ember: 'hatch',
  tidewing: 'coupe',
  bruin: 'muscle',
  sable: 'wedge',
  voltaic: 'fastback',
  halcyon: 'hyper',
};
export const SHAPES: readonly CarShape[] = ['hatch', 'coupe', 'muscle', 'wedge', 'fastback', 'hyper'];

export const CELL_W = 208;
export const CELL_H = 124;
export const BASE_Y = 110; // ground contact row inside a cell
export const PX_PER_M = 85;
const OX = CELL_W / 2;
const KX = 0.3;
const KY = 0.17;
const GAP = 9; // ground clearance under the body

interface Spec {
  bw: number; bh: number; ww: number; deckD: number;
  cw: number; ctw: number; ch: number; cabOff: number; cabD: number;
  tail: 'pair' | 'slim' | 'bar' | 'tri';
  wing: 'none' | 'lip' | 'duck' | 'split' | 'fins';
  twin: boolean; // twin racing stripes
}

const SPECS: Record<CarShape, Spec> = {
  hatch: { bw: 74, bh: 36, ww: 64, deckD: 14, cw: 60, ctw: 52, ch: 36, cabOff: 6, cabD: 62, tail: 'pair', wing: 'lip', twin: false },
  coupe: { bw: 82, bh: 32, ww: 72, deckD: 52, cw: 56, ctw: 44, ch: 26, cabOff: 34, cabD: 40, tail: 'slim', wing: 'duck', twin: false },
  muscle: { bw: 92, bh: 36, ww: 84, deckD: 62, cw: 62, ctw: 50, ch: 26, cabOff: 40, cabD: 44, tail: 'tri', wing: 'lip', twin: true },
  wedge: { bw: 86, bh: 28, ww: 72, deckD: 64, cw: 50, ctw: 32, ch: 24, cabOff: 48, cabD: 36, tail: 'slim', wing: 'split', twin: false },
  fastback: { bw: 80, bh: 32, ww: 70, deckD: 12, cw: 64, ctw: 36, ch: 38, cabOff: 6, cabD: 70, tail: 'bar', wing: 'none', twin: false },
  hyper: { bw: 88, bh: 26, ww: 70, deckD: 58, cw: 42, ctw: 28, ch: 30, cabOff: 36, cabD: 50, tail: 'slim', wing: 'fins', twin: false },
};

export interface CarAnchors {
  lightY: number; lightL: number; lightR: number; // tail light centres (cell px)
  exY: number; exL: number; exR: number; // exhaust tips
}

interface Cols { top: string; mid: string; side: string }

/** Sweep each visible edge of a clockwise polygon (screen coords, y down) along the depth vector. */
function sweep(c: Ctx2D, pts: number[], depth: number, yaw: number, cols: Cols): void {
  const vx = yaw * KX * depth;
  const vy = -KY * depth;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const x1 = pts[i * 2]; const y1 = pts[i * 2 + 1];
    const x2 = pts[j * 2]; const y2 = pts[j * 2 + 1];
    const dx = x2 - x1; const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len; const ny = -dx / len;
    if (nx * vx + ny * vy <= 0.0001) continue;
    const col = ny < -0.75 ? cols.top : Math.abs(nx) > 0.75 ? cols.side : cols.mid;
    poly(c, col, [x1, y1, x2, y2, x2 + vx, y2 + vy, x1 + vx, y1 + vy]);
  }
}

interface LightRect { x: number; y: number; w: number; h: number }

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
    }
  }
  return out;
}

export function carAnchors(shape: CarShape): CarAnchors {
  const sp = SPECS[shape];
  return {
    lightY: -GAP - sp.bh * 0.62, lightL: -sp.bw * 0.72, lightR: sp.bw * 0.72,
    exY: -GAP - 3, exL: -sp.bw * 0.5, exR: sp.bw * 0.5,
  };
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

  // tyres
  for (const s of [-1, 1]) {
    rect(c, dark, s < 0 ? -bw - 3 : bw - 29, -36, 32, 36);
    rect(c, '#2b2938', s < 0 ? -bw - 3 : bw - 29, -36, 32, 5);
  }

  // body shell
  const body = [-ww, -GAP, -bw, -GAP - sp.bh * 0.38, -bw + 3, topY, bw - 3, topY, bw, -GAP - sp.bh * 0.38, ww, -GAP];
  sweep(c, body, sp.deckD + 8, yaw, cols);
  // deck stripes
  const stripe = luma(mid) > 0.78 ? '#2a2d3a' : '#fbf6ea';
  const deckV = [yaw * KX * (sp.deckD + 8), -KY * (sp.deckD + 8)];
  const stripes = sp.twin ? [-22, 12] : [-6];
  for (const sx of stripes) {
    const wdt = sp.twin ? 10 : 12;
    poly(c, stripe, [sx * sq, topY, (sx + wdt) * sq, topY, (sx + wdt) * sq + deckV[0], topY + deckV[1], sx * sq + deckV[0], topY + deckV[1]]);
  }

  // cabin
  c.save();
  c.translate(yaw * KX * sp.cabOff, topY - KY * sp.cabOff);
  const cw = sp.cw * sq;
  const ctw = sp.ctw * sq;
  const cab = [-cw, 0, -ctw, -sp.ch, ctw, -sp.ch, cw, 0];
  const cabCols: Cols = { top: shade(mid, 0.18), mid: shade(mid, -0.12), side: shade(mid, -0.4) };
  sweep(c, cab, sp.cabD, yaw, cabCols);
  poly(c, shade(mid, -0.18), cab);
  const g = [-cw + 6, -3, -ctw + 5, -sp.ch + 6, ctw - 5, -sp.ch + 6, cw - 6, -3];
  poly(c, '#141a30', g);
  poly(c, 'rgba(120,150,230,0.35)', [g[0] + 4, g[1], g[2] + 3, g[3], g[2] + 20, g[3], g[0] + 24, g[1]]);
  if (shape === 'hyper') poly(c, 'rgba(255,255,255,0.12)', [-ctw + 6, -sp.ch + 7, ctw - 6, -sp.ch + 7, 0, -sp.ch * 0.45]);
  // roof stripe
  poly(c, stripe, [-6 * sq, -sp.ch, 6 * sq, -sp.ch, 6 * sq + yaw * KX * sp.cabD, -sp.ch - KY * sp.cabD, -6 * sq + yaw * KX * sp.cabD, -sp.ch - KY * sp.cabD]);
  if (sp.wing === 'lip') {
    rect(c, dark, -ctw - 4, -sp.ch - 4, ctw * 2 + 8, 5);
    rect(c, shade(mid, -0.2), -ctw - 4, -sp.ch - 4, ctw * 2 + 8, 2);
  }
  c.restore();

  // wings and fins sit in front of the cabin from the camera
  if (sp.wing === 'duck') {
    const wv = [yaw * KX * 12, -KY * 12];
    poly(c, cols.top, [-bw + 6, topY, -bw + 10, topY - 9, bw - 10, topY - 9, bw - 6, topY, bw - 6 + wv[0], topY + wv[1], -bw + 6 + wv[0], topY + wv[1]]);
    poly(c, shade(mid, -0.05), [-bw + 6, topY, -bw + 10, topY - 9, bw - 10, topY - 9, bw - 6, topY]);
  } else if (sp.wing === 'split') {
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -bw + 2 : 6;
      const x1 = s < 0 ? -6 : bw - 2;
      rect(c, dark, s * bw * 0.5 - 3, topY - 24, 6, 26);
      poly(c, '#1b1a28', [x0, topY - 24, x1, topY - 24, x1, topY - 32, x0 + (s < 0 ? 0 : 0), topY - 32]);
      poly(c, cols.top, [x0, topY - 32, x1, topY - 32, x1 + yaw * KX * 8, topY - 32 - KY * 8, x0 + yaw * KX * 8, topY - 32 - KY * 8]);
      rect(c, hex, s < 0 ? x0 : x1 - 5, topY - 32, 5, 8);
    }
  } else if (sp.wing === 'fins') {
    for (const s of [-1, 1]) {
      const fx = s * (bw - 16);
      poly(c, shade(mid, -0.15), [fx - 5, topY, fx + 5, topY, fx + 3, topY - 36, fx - 3, topY - 36]);
      poly(c, cols.top, [fx - 3, topY - 36, fx + 3, topY - 36, fx + 3 + yaw * KX * 20, topY - 36 - KY * 20, fx - 3 + yaw * KX * 20, topY - 36 - KY * 20]);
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
  for (let i = -3; i <= 3; i++) rect(c, '#2d2a3d', i * ww * 0.22 - 1.5, -GAP - 11, 3, 10);
  // plate + exhausts
  rect(c, '#efe9d8', -13, -GAP - 21, 26, 11);
  rect(c, '#2a2d3a', -10, -GAP - 18, 20, 5);
  for (const s of [-1, 1]) {
    ell(c, '#0e0d16', s * bw * 0.5, -GAP - 3, 8, 4);
    ell(c, '#6a6a78', s * bw * 0.5, -GAP - 3, 8, 4.6);
    ell(c, '#0e0d16', s * bw * 0.5, -GAP - 3.4, 6.2, 3);
  }
  // tail lights (dim); brake overlay brightens these
  for (const r of tailRects(sp)) {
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
    rect(c, '#ff4a62', r.x * sq - 1, r.y - 1, r.w * sq + 2, r.h + 2);
    rect(c, '#ffe6ea', r.x * sq + 1, r.y + 1, r.w * sq - 2, Math.max(2, r.h * 0.4));
  }
  c.restore();
}
