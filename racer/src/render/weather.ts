// Fixed-size particle pools for weather and off-road dust. Nothing here allocates after creation.
import type { Quality, WeatherKind } from '../shared/types';
import type { Ctx2D } from './sprites/draw';

export const MAX_PARTICLES = 160;
export const MAX_PUFFS = 24;
const COUNTS: Record<Quality, number> = { low: 70, medium: 110, high: 160 };

export interface WeatherPools {
  kind: WeatherKind;
  count: number;
  x: Float32Array; // 0..1 of width
  y: Float32Array; // 0..1 of height
  v: Float32Array; // fall speed multiplier
  z: Float32Array; // size / depth 0.4..1
  ph: Float32Array; // phase
  puffX: Float32Array;
  puffY: Float32Array;
  puffVX: Float32Array;
  puffVY: Float32Array;
  puffLife: Float32Array;
  puffHead: number;
}

export function createPools(): WeatherPools {
  const p: WeatherPools = {
    kind: 'clear', count: 0,
    x: new Float32Array(MAX_PARTICLES), y: new Float32Array(MAX_PARTICLES), v: new Float32Array(MAX_PARTICLES),
    z: new Float32Array(MAX_PARTICLES), ph: new Float32Array(MAX_PARTICLES),
    puffX: new Float32Array(MAX_PUFFS), puffY: new Float32Array(MAX_PUFFS), puffVX: new Float32Array(MAX_PUFFS),
    puffVY: new Float32Array(MAX_PUFFS), puffLife: new Float32Array(MAX_PUFFS), puffHead: 0,
  };
  return p;
}

export function poolSizes(p: WeatherPools): number[] {
  return [p.x.length, p.y.length, p.v.length, p.z.length, p.ph.length, p.puffX.length, p.puffLife.length];
}

export function setWeather(p: WeatherPools, kind: WeatherKind, q: Quality): void {
  p.kind = kind;
  const base = COUNTS[q];
  p.count = kind === 'rain' ? base : kind === 'snow' ? base : kind === 'dust' ? Math.round(base * 0.4) : 0;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    p.x[i] = Math.random();
    p.y[i] = Math.random();
    p.v[i] = 0.7 + Math.random() * 0.6;
    p.z[i] = 0.4 + Math.random() * 0.6;
    p.ph[i] = Math.random() * 6.283;
  }
  for (let i = 0; i < MAX_PUFFS; i++) p.puffLife[i] = 0;
}

export function emitPuff(p: WeatherPools, x: number, y: number, vx: number, size: number): void {
  const i = p.puffHead;
  p.puffHead = (i + 1) % MAX_PUFFS;
  p.puffX[i] = x;
  p.puffY[i] = y;
  p.puffVX[i] = vx + (Math.random() - 0.5) * size * 2;
  p.puffVY[i] = -size * (1.5 + Math.random() * 2);
  p.puffLife[i] = 1;
}

/** Advance and draw. Returns the number of canvas draw calls issued. */
export function drawWeather(c: Ctx2D, p: WeatherPools, w: number, h: number, dt: number, wind: number, dpr: number, reduced: boolean): number {
  let calls = 0;
  const n = p.count;
  if (p.kind === 'rain' && n > 0) {
    c.strokeStyle = 'rgba(200,215,255,0.38)';
    c.lineWidth = Math.max(1, dpr * 1.1);
    c.beginPath();
    const slant = 0.07 + wind * 0.05;
    for (let i = 0; i < n; i++) {
      let y = p.y[i] + dt * 1.5 * p.v[i] * p.z[i];
      let x = p.x[i] - dt * 1.5 * p.v[i] * p.z[i] * slant * (h / w);
      if (y > 1.05) { y = -0.05; x = Math.random(); }
      if (x < -0.05) x += 1.1;
      p.x[i] = x;
      p.y[i] = y;
      const L = h * 0.05 * p.z[i];
      c.moveTo(x * w, y * h);
      c.lineTo(x * w - L * slant * 3, y * h - L);
    }
    c.stroke();
    calls++;
  } else if (p.kind === 'snow' && n > 0) {
    c.fillStyle = 'rgba(255,255,255,0.88)';
    c.beginPath();
    for (let i = 0; i < n; i++) {
      let y = p.y[i] + dt * 0.12 * p.v[i] * p.z[i];
      p.ph[i] += dt * (1 + p.z[i]);
      let x = p.x[i] + Math.sin(p.ph[i]) * dt * 0.03 - wind * dt * 0.01;
      if (y > 1.03) { y = -0.03; x = Math.random(); }
      if (x < -0.03) x += 1.06;
      if (x > 1.03) x -= 1.06;
      p.x[i] = x;
      p.y[i] = y;
      const s = (1.2 + p.z[i] * 2.6) * dpr;
      c.rect(x * w, y * h, s, s);
    }
    c.fill();
    calls++;
  } else if (p.kind === 'dust' && n > 0) {
    c.strokeStyle = 'rgba(236,196,140,0.3)';
    c.lineWidth = Math.max(1, dpr * 1.6);
    c.beginPath();
    for (let i = 0; i < n; i++) {
      let x = p.x[i] + dt * 0.9 * p.v[i] * p.z[i];
      if (x > 1.2) x = -0.2;
      p.x[i] = x;
      const y = p.y[i];
      c.moveTo(x * w, y * h);
      c.lineTo(x * w - w * 0.13 * p.z[i], y * h + 2);
    }
    c.stroke();
    calls++;
  }
  if (!reduced) {
    let any = false;
    for (let i = 0; i < MAX_PUFFS; i++) {
      const l = p.puffLife[i];
      if (l <= 0) continue;
      if (!any) { c.fillStyle = 'rgba(214,176,128,0.34)'; c.beginPath(); any = true; }
      p.puffLife[i] = l - dt * 1.6;
      p.puffX[i] += p.puffVX[i] * dt * 60;
      p.puffY[i] += p.puffVY[i] * dt * 60;
      const s = (1 - l) * 16 * dpr + 4 * dpr;
      c.rect(p.puffX[i] - s / 2, p.puffY[i] - s / 2, s, s * 0.7);
    }
    if (any) { c.fill(); calls++; }
  }
  return calls;
}
