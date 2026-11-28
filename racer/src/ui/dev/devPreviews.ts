// DEV FIXTURE. Stand-ins for render/previews so screenshots show something meaningful while
// WS4 is still a stub. Never imported by production code.
import type { CarId, RegionId, TrackDef } from '../../shared/types';
import type { PreviewApi } from '../env';
import { FAKE_PAINTS } from './fakeContent';

const PAL: Record<RegionId, [string, string, string, string, string]> = {
  saltglass: ['#2b3a67', '#ffb38a', '#e8d9a8', '#5a5f73', '#2ec4b6'],
  pinewake: ['#6f8fa8', '#dfe7d8', '#4d7a4a', '#55585c', '#f2c14e'],
  ochre: ['#3f8fc4', '#f6d6a0', '#c9773c', '#6b5a4e', '#e4572e'],
  neonhaven: ['#0d1030', '#3a1e5c', '#161a2e', '#2a2d3a', '#ff3fa4'],
  frostfell: ['#1f2f5a', '#a9c6e8', '#e9f1f7', '#6c7480', '#7ae7ff'],
  afterglow: ['#2a0f3d', '#ff6b3d', '#2b1b2e', '#3b3340', '#ffd23f'],
};

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D | null {
  return c.getContext('2d');
}

function drawRegionThumb(c: HTMLCanvasElement, region: RegionId): void {
  const g = ctx2d(c);
  if (!g) return;
  const [top, hor, ground, road, accent] = PAL[region];
  const w = c.width;
  const h = c.height;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, top);
  sky.addColorStop(1, hor);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = accent;
  g.globalAlpha = 0.9;
  g.beginPath();
  g.arc(w * 0.7, h * 0.52, h * 0.2, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = ground;
  g.globalAlpha = 0.55;
  g.beginPath();
  g.moveTo(0, h * 0.62);
  for (let i = 0; i <= 8; i++) g.lineTo((w * i) / 8, h * (0.5 + 0.1 * Math.sin(i * 1.9 + region.length)));
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = ground;
  g.fillRect(0, h * 0.62, w, h * 0.38);
  g.fillStyle = road;
  g.beginPath();
  g.moveTo(w * 0.5 - 4, h * 0.62);
  g.lineTo(w * 0.5 + 4, h * 0.62);
  g.lineTo(w * 0.9, h);
  g.lineTo(w * 0.1, h);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = Math.max(2, h * 0.02);
  g.setLineDash([h * 0.06, h * 0.05]);
  g.beginPath();
  g.moveTo(w * 0.5, h * 0.64);
  g.lineTo(w * 0.5, h);
  g.stroke();
  g.setLineDash([]);
}

function drawTrackMinimap(c: HTMLCanvasElement, def: TrackDef): void {
  const g = ctx2d(c);
  if (!g) return;
  const w = c.width;
  const h = c.height;
  g.clearRect(0, 0, w, h);
  const pts: [number, number][] = [];
  let x = 0;
  let y = 0;
  let a = 0;
  for (const s of def.sections) {
    for (let i = 0; i < s.len; i++) {
      a += s.curve * 0.0105;
      x += Math.cos(a) * 2;
      y += Math.sin(a) * 2;
      if (i % 4 === 0) pts.push([x, y]);
    }
  }
  // Close the loop visually by blending the end back to the start.
  const n = pts.length;
  const ex = pts[n - 1][0];
  const ey = pts[n - 1][1];
  const out = pts.map(([px, py], i) => [px - (ex * i) / n, py - (ey * i) / n] as [number, number]);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [px, py] of out) {
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  const pad = w * 0.14;
  const k = Math.min((w - pad * 2) / Math.max(1, maxX - minX), (h - pad * 2) / Math.max(1, maxY - minY));
  const ox = (w - (maxX - minX) * k) / 2 - minX * k;
  const oy = (h - (maxY - minY) * k) / 2 - minY * k;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const path = (): void => {
    g.beginPath();
    out.forEach(([px, py], i) => (i === 0 ? g.moveTo(px * k + ox, py * k + oy) : g.lineTo(px * k + ox, py * k + oy)));
    g.closePath();
  };
  g.strokeStyle = 'rgba(255,63,164,0.35)';
  g.lineWidth = w * 0.1;
  path();
  g.stroke();
  g.strokeStyle = '#f4f1ff';
  g.lineWidth = w * 0.04;
  path();
  g.stroke();
  g.fillStyle = '#ffb000';
  g.beginPath();
  g.arc(out[0][0] * k + ox, out[0][1] * k + oy, w * 0.045, 0, Math.PI * 2);
  g.fill();
}

function drawCarPreview(c: HTMLCanvasElement, carId: CarId, paint: number): void {
  const g = ctx2d(c);
  if (!g) return;
  const w = c.width;
  const h = c.height;
  g.clearRect(0, 0, w, h);
  const p = FAKE_PAINTS[paint] ?? FAKE_PAINTS[0];
  let body: string | CanvasGradient = p.hex;
  if (p.hex2) {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, p.hex);
    gr.addColorStop(1, p.hex2);
    body = gr;
  }
  const tier = ['ember', 'tidewing', 'bruin', 'sable', 'voltaic', 'halcyon'].indexOf(carId);
  const cx = w / 2;
  const base = h * 0.82;
  const bw = w * (0.5 + tier * 0.012);
  const roofW = bw * (0.58 - (tier === 2 ? 0.06 : 0) - (tier >= 4 ? 0.08 : 0));
  const bodyH = h * (0.34 - tier * 0.012);
  const roofH = h * (tier === 0 ? 0.26 : tier === 5 ? 0.16 : 0.2);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(cx, base + h * 0.02, bw * 0.62, h * 0.05, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0c0a18';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.roundRect(cx + sx * bw * 0.4 - w * 0.05, base - h * 0.16, w * 0.1, h * 0.19, 5);
    g.fill();
  }
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(cx - bw / 2, base - bodyH - h * 0.06, bw, bodyH, [10, 10, 6, 6]);
  g.fill();
  g.beginPath();
  g.moveTo(cx - roofW / 2 - bw * 0.07, base - bodyH - h * 0.05);
  g.lineTo(cx - roofW / 2, base - bodyH - roofH - h * 0.05);
  g.lineTo(cx + roofW / 2, base - bodyH - roofH - h * 0.05);
  g.lineTo(cx + roofW / 2 + bw * 0.07, base - bodyH - h * 0.05);
  g.fill();
  g.fillStyle = '#10122b';
  g.beginPath();
  g.moveTo(cx - roofW / 2 - bw * 0.02, base - bodyH - h * 0.06);
  g.lineTo(cx - roofW / 2 + bw * 0.03, base - bodyH - roofH * 0.9 - h * 0.05);
  g.lineTo(cx + roofW / 2 - bw * 0.03, base - bodyH - roofH * 0.9 - h * 0.05);
  g.lineTo(cx + roofW / 2 + bw * 0.02, base - bodyH - h * 0.06);
  g.fill();
  if (tier === 1 || tier === 3 || tier === 5) {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(cx - bw * 0.46, base - bodyH - roofH * 0.7 - h * 0.05, bw * 0.92, h * 0.025);
  }
  g.fillStyle = '#ff3b4a';
  g.shadowColor = '#ff3b4a';
  g.shadowBlur = 12;
  for (const sx of [-1, 1]) g.fillRect(cx + sx * bw * 0.36 - bw * 0.08, base - bodyH * 0.9 - h * 0.05, bw * 0.16, h * 0.04);
  g.shadowBlur = 0;
  g.fillStyle = '#0c0a18';
  g.fillRect(cx - bw * 0.12, base - h * 0.055, bw * 0.24, h * 0.035);
}

export const devPreviews: PreviewApi = { drawCarPreview, drawRegionThumb, drawTrackMinimap };
