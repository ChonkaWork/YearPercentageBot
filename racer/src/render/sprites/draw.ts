// Tiny path helpers shared by the procedural painters. Used only while building atlases.
import { rgba } from '../colors';

export type Ctx2D = CanvasRenderingContext2D;

export function poly(c: Ctx2D, fill: string, pts: ArrayLike<number>): void {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}

export function rect(c: Ctx2D, fill: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}

export function ell(c: Ctx2D, fill: string, cx: number, cy: number, rx: number, ry: number): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

export function line(c: Ctx2D, stroke: string, w: number, x1: number, y1: number, x2: number, y2: number): void {
  c.strokeStyle = stroke;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

/** Regular polygon, handy for the faceted low-poly look. */
export function ngon(c: Ctx2D, fill: string, cx: number, cy: number, rx: number, ry: number, n: number, rot = 0): void {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
}

/** Soft radial glow (hex colour). `steps` is kept for call-site compatibility. */
export function glow(c: Ctx2D, hex: string, cx: number, cy: number, rx: number, ry: number, _steps = 5, peak = 0.5): void {
  void _steps;
  c.save();
  c.translate(cx, cy);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(hex, Math.min(1, peak * 1.3)));
  g.addColorStop(0.4, rgba(hex, peak * 0.55));
  g.addColorStop(1, rgba(hex, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 1, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Deterministic 0..1 hash of two ints, for window patterns and similar. */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
