// Shelf-packed sprite atlas, built once per scene.
import type { Ctx2D } from './draw';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

export interface SpriteReq {
  w: number; // cell size in px
  h: number;
  ppm: number; // pixels per world metre
  ay: number; // ground row inside the cell, px from the top
  paint: (c: Ctx2D) => void; // paints in cell pixel coordinates
}

export interface Atlas {
  canvas: HTMLCanvasElement;
  count: number;
  x: Float32Array;
  y: Float32Array;
  w: Float32Array;
  h: Float32Array;
  ppm: Float32Array;
  ay: Float32Array;
}

const PAD = 2;

export function buildAtlas(make: MakeCanvas, reqs: SpriteReq[], maxW = 1024): Atlas {
  const n = reqs.length;
  const order: number[] = [];
  for (let i = 0; i < n; i++) order.push(i);
  order.sort((a, b) => reqs[b].h - reqs[a].h || a - b);
  const px = new Float32Array(n);
  const py = new Float32Array(n);
  let cx = 0;
  let cy = 0;
  let rowH = 0;
  let usedW = 1;
  for (const i of order) {
    const r = reqs[i];
    if (cx + r.w + PAD > maxW) {
      cx = 0;
      cy += rowH + PAD;
      rowH = 0;
    }
    px[i] = cx;
    py[i] = cy;
    cx += r.w + PAD;
    if (cx > usedW) usedW = cx;
    if (r.h > rowH) rowH = r.h;
  }
  const canvas = make(Math.max(1, usedW), Math.max(1, cy + rowH + PAD));
  const ctx = canvas.getContext('2d') as Ctx2D | null;
  const atlas: Atlas = {
    canvas,
    count: n,
    x: px,
    y: py,
    w: new Float32Array(n),
    h: new Float32Array(n),
    ppm: new Float32Array(n),
    ay: new Float32Array(n),
  };
  for (let i = 0; i < n; i++) {
    const r = reqs[i];
    atlas.w[i] = r.w;
    atlas.h[i] = r.h;
    atlas.ppm[i] = r.ppm;
    atlas.ay[i] = r.ay;
    if (!ctx) continue;
    ctx.save();
    ctx.translate(px[i], py[i]);
    ctx.beginPath();
    ctx.rect(0, 0, r.w, r.h);
    ctx.clip();
    r.paint(ctx);
    ctx.restore();
  }
  return atlas;
}

/** A request for a metre-space painter (y up, origin at base centre). */
export function metreSprite(wM: number, hM: number, paint: (c: Ctx2D) => void, maxPx = 256, maxPpm = 32): SpriteReq {
  const ppm = Math.min(maxPpm, maxPx / Math.max(wM, hM));
  const w = Math.ceil(wM * ppm) + 4;
  const h = Math.ceil(hM * ppm) + 4;
  return {
    w, h, ppm, ay: h - 2,
    paint(c) {
      c.translate(w / 2, h - 2);
      c.scale(ppm, -ppm);
      paint(c);
    },
  };
}
