// Static art for menus: garage car preview, region thumbnails and the track minimap.
import { buildTrack } from '../shared/track';
import type { CarId, RegionId, TrackDef, WeatherKind } from '../shared/types';
import { paintLayer, paintSky } from './background';
import { mix, rgba } from './colors';
import { paintFor } from './scene';
import { CELL_H, CELL_W, SHAPE_OF, paintCar } from './sprites/cars';
import { type Ctx2D, ell } from './sprites/draw';
import { propDef } from './sprites/props';
import { resolveTheme } from './themes';

function ctxOf(canvas: HTMLCanvasElement): Ctx2D | null {
  return canvas.getContext('2d') as Ctx2D | null;
}

/** Garage preview: the car in a rear three-quarter view on a soft floor. The background is left transparent. */
export function drawCarPreview(canvas: HTMLCanvasElement, carId: CarId, paint: number): void {
  const c = ctxOf(canvas);
  if (!c) return;
  const w = canvas.width;
  const h = canvas.height;
  c.clearRect(0, 0, w, h);
  const k = Math.min(w / CELL_W, h / CELL_H) * 0.9;
  const pc = paintFor(paint);
  c.save();
  c.translate(w / 2, h * 0.5);
  c.scale(k, k);
  c.translate(-CELL_W / 2, -CELL_H / 2 - 6);
  // floor
  ell(c, 'rgba(122,231,255,0.08)', CELL_W / 2, 111, 96, 20);
  ell(c, 'rgba(122,231,255,0.12)', CELL_W / 2, 111, 74, 14);
  ell(c, 'rgba(8,6,20,0.45)', CELL_W / 2, 111, 82, 10);
  paintCar(c, SHAPE_OF[carId] ?? 'hatch', pc.hex, pc.hex2, 0.8, true);
  c.restore();
}

const THUMB_WEATHER: Record<RegionId, WeatherKind> = {
  saltglass: 'clear', pinewake: 'mist', ochre: 'clear', neonhaven: 'clear', frostfell: 'clear', afterglow: 'clear',
};

/** Region thumbnail: sky, three parallax layers and a short stretch of road with two props. */
export function drawRegionThumb(canvas: HTMLCanvasElement, region: RegionId): void {
  const c = ctxOf(canvas);
  if (!c) return;
  const w = canvas.width;
  const h = canvas.height;
  const th = resolveTheme(region, THUMB_WEATHER[region]);
  paintSky(c, th, w, h);
  const hy = h * 0.4;
  const lh = Math.round(h * 0.5);
  for (let k = 0; k < 3; k++) {
    c.save();
    c.translate(0, hy - lh);
    c.beginPath();
    c.rect(0, 0, w, lh);
    c.clip();
    paintLayer(c, th, k, w, lh);
    c.restore();
  }
  c.fillStyle = th.sea ? th.sea.color[0] : th.ground[0];
  c.fillRect(0, hy, w, h - hy);
  if (th.sea) {
    c.fillStyle = th.ground[0];
    c.beginPath();
    c.moveTo(w * 0.5, hy);
    c.lineTo(w * 0.95, hy);
    c.lineTo(w, h);
    c.lineTo(w * 0.9, h);
    c.closePath();
    c.fill();
  }
  const g = c.createLinearGradient(0, hy, 0, hy + h * 0.12);
  g.addColorStop(0, rgba(th.fog, 0.8));
  g.addColorStop(1, rgba(th.fog, 0));
  c.fillStyle = g;
  c.fillRect(0, hy, w, h * 0.12);
  // road in perspective
  const cx = w * 0.5;
  const rw = w * 0.5;
  const road = (a: number, b: number, col: string): void => {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(cx - rw * a * 0.04, hy);
    c.lineTo(cx + rw * a * 0.04, hy);
    c.lineTo(cx + rw * b, h);
    c.lineTo(cx - rw * b, h);
    c.closePath();
    c.fill();
  };
  road(1.2, 1.12, th.rumble[0]);
  road(1.0, 1.0, mix(th.road[0], th.fog, 0.1));
  c.fillStyle = th.lane;
  for (let i = 0; i < 6; i++) {
    const t0 = Math.pow(i / 6, 1.9);
    const t1 = Math.pow((i + 0.45) / 6, 1.9);
    const y0 = hy + (h - hy) * t0;
    const y1 = hy + (h - hy) * t1;
    const hw0 = 0.006 + t0 * 0.02;
    const hw1 = 0.006 + t1 * 0.02;
    c.beginPath();
    c.moveTo(cx - rw * hw0 * 0.5, y0); c.lineTo(cx + rw * hw0 * 0.5, y0);
    c.lineTo(cx + rw * hw1 * 0.5, y1); c.lineTo(cx - rw * hw1 * 0.5, y1);
    c.closePath(); c.fill();
  }
  // props
  const ids = th.scenery.props;
  const place = (id: string, x: number, base: number, ppm: number): void => {
    const d = propDef(id);
    c.save();
    c.translate(x, base);
    c.scale(ppm, -ppm);
    d.paint(c, th, 0);
    c.restore();
  };
  const lm = th.scenery.landmark;
  place(lm, w * 0.2, hy + h * 0.05, h * 0.011);
  place(ids[0].id, w * 0.16, h * 0.82, h * 0.024);
  place(ids[ids.length > 2 ? 2 : 0].id, w * 0.86, h * 0.95, h * 0.03);
}

/** Closed outline of the track in unit coordinates ([x0,y0,x1,y1,...], fitted to 0..1, aspect preserved). */
export function trackOutline(def: TrackDef): Float32Array {
  const track = buildTrack(def);
  const n = track.segCount;
  let abs = 0;
  let net = 0;
  for (let i = 0; i < n; i++) {
    abs += Math.abs(track.curve[i]);
    net += track.curve[i];
  }
  const k = abs > 0 ? (Math.PI * 2) / Math.max(Math.abs(net), abs * 0.55) * Math.sign(net || 1) : 0;
  const px = new Float64Array(n + 1);
  const py = new Float64Array(n + 1);
  let a = -Math.PI / 2;
  for (let i = 0; i < n; i++) {
    px[i + 1] = px[i] + Math.cos(a);
    py[i + 1] = py[i] + Math.sin(a);
    a += track.curve[i] * k;
  }
  // spread the closing error along the lap so the loop closes exactly
  const ex = px[n];
  const ey = py[n];
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (let i = 0; i <= n; i++) {
    px[i] -= (i / n) * ex;
    py[i] -= (i / n) * ey;
    if (px[i] < minX) minX = px[i];
    if (px[i] > maxX) maxX = px[i];
    if (py[i] < minY) minY = py[i];
    if (py[i] > maxY) maxY = py[i];
  }
  const span = Math.max(maxX - minX, maxY - minY, 1e-6);
  const ox = (1 - (maxX - minX) / span) / 2;
  const oy = (1 - (maxY - minY) / span) / 2;
  const out = new Float32Array((n + 1) * 2);
  for (let i = 0; i <= n; i++) {
    out[i * 2] = ox + (px[i] - minX) / span;
    out[i * 2 + 1] = oy + (py[i] - minY) / span;
  }
  return out;
}

export function drawTrackMinimap(canvas: HTMLCanvasElement, def: TrackDef): void {
  const c = ctxOf(canvas);
  if (!c) return;
  const w = canvas.width;
  const h = canvas.height;
  c.clearRect(0, 0, w, h);
  const pts = trackOutline(def);
  const m = Math.min(w, h) * 0.12;
  const sz = Math.min(w, h) - m * 2;
  const x0 = (w - sz) / 2;
  const y0 = (h - sz) / 2;
  const n = pts.length / 2;
  const trace = (): void => {
    c.beginPath();
    c.moveTo(x0 + pts[0] * sz, y0 + pts[1] * sz);
    const step = Math.max(1, Math.floor(n / 220));
    for (let i = step; i < n - 1; i += step) c.lineTo(x0 + pts[i * 2] * sz, y0 + pts[i * 2 + 1] * sz);
    c.closePath();
  };
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const th = resolveTheme(def.region, def.weather);
  trace();
  c.strokeStyle = 'rgba(8,6,20,0.6)';
  c.lineWidth = Math.max(5, sz * 0.045);
  c.stroke();
  trace();
  c.strokeStyle = mix(th.accent, '#ffffff', 0.25);
  c.lineWidth = Math.max(3, sz * 0.026);
  c.stroke();
  // start marker and heading arrow
  const sx = x0 + pts[0] * sz;
  const sy = y0 + pts[1] * sz;
  const r = Math.max(4, sz * 0.032);
  c.fillStyle = '#fff6e8';
  c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#14131f';
  c.fillRect(sx - r * 0.7, sy - r * 0.15, r * 1.4, r * 0.3);
}
