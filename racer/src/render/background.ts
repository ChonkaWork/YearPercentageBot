// Sky, parallax layers, aurora, heat band, haze and vignette. All painted once per size change.
import { mulberry32, hashString } from '../shared/rng';
import { luma, mix, rgba, shade } from './colors';
import type { Theme } from './themes';
import { type Ctx2D, hash2 } from './sprites/draw';

export const HORIZON_FRAC = 0.4;
export const LAYER_FRAC = 0.5; // layer height as a fraction of canvas height

type Rng = ReturnType<typeof mulberry32>;

export function paintSky(c: Ctx2D, th: Theme, w: number, h: number): void {
  const hy = h * HORIZON_FRAC;
  const g = c.createLinearGradient(0, 0, 0, hy);
  g.addColorStop(0, th.skyTop);
  g.addColorStop(0.55, th.skyMid);
  g.addColorStop(1, th.skyHorizon);
  c.fillStyle = g;
  c.fillRect(0, 0, w, hy + 1);
  c.fillStyle = th.fog;
  c.fillRect(0, hy, w, h - hy);
  const rng = mulberry32(hashString('sky-' + th.region + th.weather));
  // stars
  if (th.night || luma(th.skyTop) < 0.2) {
    const n = Math.round(w / 9);
    for (let i = 0; i < n; i++) {
      const y = rng.next() * hy * 0.8;
      const a = (0.25 + rng.next() * 0.6) * (1 - y / (hy * 0.9));
      c.fillStyle = rgba('#ffffff', a);
      const s = rng.next() < 0.1 ? 2.2 : 1.2;
      c.fillRect(rng.next() * w, y, s, s);
    }
  }
  // sun
  if (th.sun) {
    const sx = th.sun.fx * w;
    const sy = hy - th.sun.fy * hy;
    const r = th.sun.r * Math.min(w, hy * 2.2);
    const rg = c.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 4.2);
    rg.addColorStop(0, rgba(th.sun.glow, 0.6));
    rg.addColorStop(1, rgba(th.sun.glow, 0));
    c.fillStyle = rg;
    c.fillRect(Math.max(0, sx - r * 4.2), Math.max(0, sy - r * 4.2), r * 8.4, r * 8.4);
    c.fillStyle = rgba(th.sun.glow, 0.35);
    c.beginPath(); c.arc(sx, sy, r * 1.35, 0, Math.PI * 2); c.fill();
    c.fillStyle = th.sun.color;
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
  }
  // flat low-poly cloud streaks
  if (!th.night && th.weather !== 'mist' && th.weather !== 'snow' && th.weather !== 'dust') {
    const cc = mix(th.skyMid, th.skyHorizon, 0.55);
    for (let i = 0; i < 6; i++) {
      const cx = rng.next() * w;
      const cy = hy * (0.25 + rng.next() * 0.55);
      const cw = w * (0.08 + rng.next() * 0.12);
      const ch = hy * (0.012 + rng.next() * 0.02);
      c.fillStyle = rgba(cc, 0.55);
      c.beginPath();
      c.moveTo(cx - cw, cy); c.lineTo(cx - cw * 0.5, cy - ch); c.lineTo(cx + cw * 0.6, cy - ch * 0.8);
      c.lineTo(cx + cw, cy); c.lineTo(cx + cw * 0.4, cy + ch * 0.5); c.lineTo(cx - cw * 0.6, cy + ch * 0.4);
      c.closePath(); c.fill();
    }
  }
  if (th.weather === 'snow' || th.weather === 'mist') {
    const cc = mix(th.skyHorizon, '#ffffff', 0.4);
    for (let i = 0; i < 5; i++) {
      const cx = rng.next() * w;
      const cy = hy * (0.2 + rng.next() * 0.6);
      const cw = w * (0.1 + rng.next() * 0.1);
      const ch = hy * 0.03;
      c.fillStyle = rgba(cc, 0.3);
      c.beginPath();
      c.moveTo(cx - cw, cy); c.lineTo(cx - cw * 0.4, cy - ch); c.lineTo(cx + cw * 0.5, cy - ch * 0.7);
      c.lineTo(cx + cw, cy); c.lineTo(cx + cw * 0.3, cy + ch * 0.6); c.lineTo(cx - cw * 0.5, cy + ch * 0.5);
      c.closePath(); c.fill();
    }
  }
}

// ------------------------------------------------------------ silhouette helpers (periodic in tile width)

/** Periodic noise in [0,1] with only integer cycle counts across the tile. */
function pnoise(x: number, W: number, seed: number, jag: boolean): number {
  const t = (x / W) * Math.PI * 2;
  let v = 0;
  const f = [1, 2, 3, 5, 8, 13];
  const a = [0.5, 0.4, 0.28, 0.2, 0.12, 0.07];
  let norm = 0;
  for (let i = 0; i < f.length; i++) {
    const ph = hash2(seed, i) * 6.283;
    const s = Math.sin(t * f[i] + ph);
    v += (jag ? 1 - Math.abs(s) * 2 : s) * a[i];
    norm += a[i];
  }
  const r = v / norm;
  return jag ? Math.max(0, Math.min(1, r * 0.5 + 0.55)) : r * 0.5 + 0.5;
}

function ridge(c: Ctx2D, W: number, H: number, base: number, amp: number, seed: number, fill: string, jag = false, step = 6): (x: number) => number {
  const top = (x: number): number => base - amp * pnoise(x, W, seed, jag) * H;
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W + step; x += step) c.lineTo(x, top(x));
  c.lineTo(W + step, H);
  c.closePath();
  c.fill();
  return top;
}

function snowcaps(c: Ctx2D, W: number, base: number, top: (x: number) => number, col: string, shadow: string): void {
  c.fillStyle = col;
  c.beginPath();
  const step = 6;
  c.moveTo(0, top(0));
  for (let x = 0; x <= W + step; x += step) c.lineTo(x, top(x));
  for (let x = W + step; x >= 0; x -= step) {
    const ht = base - top(x);
    const k = 0.22 + 0.12 * ((x / step) % 2) + 0.1 * Math.sin(x * 0.07);
    c.lineTo(x, top(x) + ht * k);
  }
  c.closePath();
  c.fill();
  c.fillStyle = shadow;
  c.beginPath();
  c.moveTo(0, top(0));
  for (let x = 0; x <= W + step; x += step) {
    const s = (x / step) % 4;
    if (s < 2) c.lineTo(x, top(x));
    else c.lineTo(x, top(x) + (base - top(x)) * 0.12);
  }
  for (let x = W + step; x >= 0; x -= step) c.lineTo(x, top(x) + (base - top(x)) * 0.2);
  c.closePath();
  c.fill();
}

function wrapped(W: number, x: number, hw: number, fn: (dx: number) => void): void {
  fn(x);
  if (x - hw < 0) fn(x + W);
  if (x + hw > W) fn(x - W);
}

function teeth(c: Ctx2D, W: number, top: (x: number) => number, rng: Rng, col: string, hMin: number, hMax: number, spacing: number): void {
  c.fillStyle = col;
  for (let x = 0; x < W; x += spacing * (0.6 + rng.next() * 0.8)) {
    const th = hMin + rng.next() * (hMax - hMin);
    const w = th * 0.34;
    const y = top(x) + 2;
    wrapped(W, x, w, (dx) => {
      c.beginPath();
      c.moveTo(dx - w, y); c.lineTo(dx, y - th); c.lineTo(dx + w, y);
      c.closePath(); c.fill();
    });
  }
}

function mesaShape(c: Ctx2D, W: number, cx: number, bw: number, bh: number, base: number, fill: string, lit: string, dark: string, bands: string | null): void {
  wrapped(W, cx, bw, (x) => {
    const t = bw * 0.62;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x - bw, base); c.lineTo(x - t, base - bh * 0.96); c.lineTo(x - t + 4, base - bh);
    c.lineTo(x + t - 4, base - bh); c.lineTo(x + t, base - bh * 0.96); c.lineTo(x + bw, base);
    c.closePath(); c.fill();
    c.fillStyle = lit;
    c.beginPath();
    c.moveTo(x - bw, base); c.lineTo(x - t, base - bh * 0.96); c.lineTo(x - t + 4, base - bh); c.lineTo(x - t + 14, base - bh); c.lineTo(x - bw * 0.78, base);
    c.closePath(); c.fill();
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(x + bw, base); c.lineTo(x + t, base - bh * 0.96); c.lineTo(x + t - 12, base - bh); c.lineTo(x + bw * 0.5, base);
    c.closePath(); c.fill();
    if (bands) {
      c.fillStyle = bands;
      for (let i = 1; i < 5; i++) {
        const y = base - bh * (0.12 + i * 0.17);
        const k = 1 - (bh * (0.12 + i * 0.17)) / bh * 0.38;
        c.fillRect(x - bw * k, y, bw * 2 * k, bh * 0.045);
      }
    }
  });
}

function skyline(c: Ctx2D, W: number, H: number, rng: Rng, col: string, edge: string, winA: string, winB: string, hMin: number, hMax: number, wMin: number, wMax: number, winDensity: number): void {
  let x = -10;
  while (x < W) {
    const bw = wMin + rng.next() * (wMax - wMin);
    const bh = (hMin + rng.next() * (hMax - hMin)) * H;
    const y = H - bh;
    wrapped(W, x + bw / 2, bw / 2 + 2, (dx) => {
      const x0 = dx - bw / 2;
      c.fillStyle = col;
      c.fillRect(x0, y, bw, bh);
      if (rng.next() < 0.3) c.fillRect(x0 + bw * 0.25, y - bh * 0.12, bw * 0.5, bh * 0.12 + 1);
      c.fillStyle = edge;
      c.fillRect(x0, y, bw, 1.5);
    });
    const cols = Math.floor(bw / 7);
    const rows = Math.floor(bh / 9);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (rng.next() > winDensity) continue;
      c.fillStyle = rng.next() < 0.15 ? winB : winA;
      wrapped(W, x + 3 + i * 7 + 2, 4, (dx) => c.fillRect(dx - 2, y + 5 + j * 9, 3, 4));
    }
    x += bw + rng.next() * 6;
  }
}

/** Layer k (0 far .. 2 near) painted into a W x H tile whose bottom edge sits on the horizon. */
export function paintLayer(c: Ctx2D, th: Theme, k: number, W: number, H: number): void {
  const rng = mulberry32(hashString('layer-' + th.region + k));
  const depth = [0.62, 0.36, 0.08][k];
  const fogC = mix(th.fog, th.skyHorizon, 0.5);
  const tone = (col: string): string => mix(col, fogC, depth * (th.weather === 'mist' || th.weather === 'snow' || th.weather === 'dust' ? 1.15 : 1));
  const base = H;
  switch (th.region) {
    case 'saltglass': {
      if (k === 0) {
        ridge(c, W, H, base, 0.34, 11, tone('#5a5a86'), false, 8);
        c.fillStyle = tone('#2e9fb2');
        c.fillRect(0, H * 0.82, W, H * 0.18 + 1);
        c.fillStyle = rgba('#fff3d2', 0.55);
        for (let i = 0; i < 60; i++) c.fillRect(rng.next() * W, H * (0.84 + rng.next() * 0.14), 8 + rng.next() * 26, 1.6);
      } else if (k === 1) {
        ridge(c, W, H, base, 0.22, 23, tone('#c9957f'), false, 8);
      } else {
        const top = ridge(c, W, H, base, 0.13, 37, tone('#d9bd8f'), false, 8);
        for (let i = 0; i < 14; i++) {
          const x = rng.next() * W;
          const y = top(x) + 3;
          const ph = 10 + rng.next() * 12;
          wrapped(W, x, ph, (dx) => {
            c.fillStyle = tone('#4a4a6a');
            c.beginPath(); c.moveTo(dx - 1, y); c.lineTo(dx + 1, y); c.lineTo(dx + 3, y - ph); c.lineTo(dx + 1.5, y - ph); c.closePath(); c.fill();
            c.fillStyle = tone('#2a6a68');
            for (let f = 0; f < 5; f++) {
              c.beginPath(); c.moveTo(dx + 2, y - ph); c.lineTo(dx + 2 + (f - 2) * 7, y - ph - 2 + Math.abs(f - 2) * 4); c.lineTo(dx + 2 + (f - 2) * 3, y - ph + 1); c.closePath(); c.fill();
            }
          });
        }
      }
      break;
    }
    case 'pinewake': {
      const cols = ['#86a3b4', '#5f8a82', '#3f6a48'];
      const top = ridge(c, W, H, base, [0.5, 0.34, 0.22][k], 41 + k, tone(cols[k]), false, 6);
      if (k >= 1) teeth(c, W, top, rng, tone(cols[k]), 10 + k * 8, 22 + k * 16, 11 - k * 2);
      break;
    }
    case 'ochre': {
      const fills = ['#e8b98a', '#d98a4c', '#a85a2c'];
      const n = [7, 5, 4][k];
      ridge(c, W, H, base, 0.06, 53 + k, tone(fills[k]), false, 8);
      for (let i = 0; i < n; i++) {
        const cx = ((i + rng.next() * 0.7) / n) * W;
        const bw = H * (0.28 + rng.next() * 0.3) * (1 + k * 0.15);
        const bh = H * (0.16 + rng.next() * 0.26) * (1 + k * 0.1);
        mesaShape(c, W, cx, bw, Math.min(bh, H * 0.92), base, tone(fills[k]), tone(shade(fills[k], 0.2)), tone(shade(fills[k], -0.25)), k > 0 ? tone(shade(fills[k], -0.12)) : null);
      }
      break;
    }
    case 'neonhaven': {
      const cols = ['#2a1c52', '#1b1f48', '#11143a'];
      const edges = ['#4a2f7c', '#33e0ff', '#ff3fa4'];
      skyline(c, W, H, rng, cols[k], rgba(edges[k], k === 0 ? 0.5 : 0.8), rgba('#ffd98a', [0.5, 0.75, 0.95][k]), rgba('#6fe8ff', 0.9), [0.35, 0.28, 0.2][k], [0.95, 0.8, 0.6][k], [16, 22, 30][k], [30, 44, 60][k], [0.14, 0.22, 0.3][k]);
      if (k === 2) {
        for (let i = 0; i < 6; i++) {
          const x = rng.next() * W;
          c.fillStyle = rgba(i % 2 ? '#33e0ff' : '#ff3fa4', 0.9);
          wrapped(W, x, 14, (dx) => c.fillRect(dx - 12, H * (0.5 + rng.next() * 0.3), 24, 3));
        }
      }
      break;
    }
    case 'frostfell': {
      const rock = ['#8aa0c8', '#566e9e', '#2e416e'];
      const top = ridge(c, W, H, base, [0.62, 0.5, 0.36][k], 61 + k, tone(rock[k]), true, 5);
      snowcaps(c, W, base, top, tone('#f4f9ff'), tone('#c5d8ec'));
      break;
    }
    case 'afterglow': {
      if (k === 0) {
        ridge(c, W, H, base, 0.16, 71, tone('#5a2a4e'), true, 8);
        const vx = W * 0.4;
        const vh = H * 0.62;
        const vw = H * 0.62;
        c.fillStyle = tone('#3a1a40');
        c.beginPath(); c.moveTo(vx - vw, base); c.lineTo(vx - vw * 0.17, base - vh); c.lineTo(vx + vw * 0.17, base - vh); c.lineTo(vx + vw, base); c.closePath(); c.fill();
        c.fillStyle = tone('#2a1233');
        c.beginPath(); c.moveTo(vx + vw * 0.17, base - vh); c.lineTo(vx + vw, base); c.lineTo(vx + vw * 0.35, base); c.closePath(); c.fill();
        c.fillStyle = '#ff7a2e';
        c.beginPath(); c.moveTo(vx - vw * 0.17, base - vh); c.lineTo(vx + vw * 0.17, base - vh); c.lineTo(vx + vw * 0.07, base - vh + 7); c.lineTo(vx - vw * 0.09, base - vh + 9); c.closePath(); c.fill();
        c.fillStyle = '#ffd23f';
        c.fillRect(vx - vw * 0.05, base - vh - 1, vw * 0.1, 3);
        c.strokeStyle = '#ff7a2e'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(vx - 4, base - vh + 8); c.lineTo(vx - vw * 0.17, base - vh * 0.5); c.moveTo(vx + 6, base - vh + 8); c.lineTo(vx + vw * 0.14, base - vh * 0.62); c.stroke();
        for (let i = 0; i < 5; i++) {
          c.fillStyle = rgba('#2a1233', 0.4 - i * 0.05);
          c.beginPath(); c.arc(vx + i * 14 - 6, base - vh - 14 - i * 16, 14 + i * 7, 0, Math.PI * 2); c.fill();
        }
      } else if (k === 1) {
        ridge(c, W, H, base, 0.3, 73, tone('#3a1e44'), true, 6);
      } else {
        const top = ridge(c, W, H, base, 0.2, 79, tone('#1c1024'), true, 5);
        c.fillStyle = rgba('#ff6b3d', 0.5);
        for (let x = 0; x < W; x += 7) if (hash2(x, 3) < 0.35) c.fillRect(x, top(x) + 2, 4, 1.5);
      }
      break;
    }
  }
  // blend the base of every layer into the colour of the far ground so the horizon has no hard edge
  const far = mix(th.ground[0], th.fog, th.fogMax);
  const g = c.createLinearGradient(0, H * 0.5, 0, H);
  g.addColorStop(0, rgba(far, 0));
  g.addColorStop(0.6, rgba(far, 0.2 + depth * 0.45));
  g.addColorStop(1, rgba(far, 1));
  c.fillStyle = g;
  c.fillRect(0, H * 0.5, W, H * 0.5 + 1);
}

export function paintAurora(c: Ctx2D, th: Theme, W: number, H: number): void {
  const rng = mulberry32(hashString('aurora' + th.region));
  const cols: Array<[string, string]> = [['#3dffb5', '#7a5cff'], ['#7a5cff', '#ff6bd5'], ['#3dffb5', '#3d9bff']];
  for (let b = 0; b < 3; b++) {
    const y0 = H * (0.12 + b * 0.13);
    const hgt = H * (0.28 + rng.next() * 0.1);
    const seed = 90 + b;
    const g = c.createLinearGradient(0, y0 - hgt, 0, y0 + hgt * 0.5);
    g.addColorStop(0, rgba(cols[b][1], 0));
    g.addColorStop(0.55, rgba(cols[b][0], 0.34));
    g.addColorStop(1, rgba(cols[b][0], 0));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, y0 + hgt * 0.5);
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y0 - hgt * (0.35 + 0.65 * pnoise(x, W, seed, false)));
    for (let x = W + 8; x >= 0; x -= 8) c.lineTo(x, y0 + hgt * (0.25 + 0.25 * pnoise(x, W, seed + 7, false)));
    c.closePath();
    c.fill();
    // vertical rays
    c.fillStyle = rgba(cols[b][0], 0.1);
    for (let x = 0; x < W; x += 10 + rng.next() * 14) {
      const top = y0 - hgt * (0.35 + 0.65 * pnoise(x, W, seed, false));
      c.fillRect(x, top, 3 + rng.next() * 4, hgt * 0.8);
    }
  }
}

export function paintHeat(c: Ctx2D, w: number, h: number): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,236,190,0)');
  g.addColorStop(0.55, 'rgba(255,236,190,0.38)');
  g.addColorStop(1, 'rgba(255,236,190,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.12)';
  for (let y = 2; y < h; y += 5) c.fillRect(0, y, w, 1);
}

export function paintHaze(c: Ctx2D, th: Theme, w: number, h: number): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(th.fog, 0));
  g.addColorStop(0.5, rgba(th.fog, 0.62));
  g.addColorStop(1, rgba(th.fog, 0));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

export function paintVignette(c: Ctx2D, w: number, h: number): void {
  const g = c.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.hypot(w, h) * 0.55);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(8,4,24,0.7)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
