// WS0 stub. WS4 replaces the contents (keeping these exports and signatures).
import type { CarId, Quality, RaceState, RegionId, TrackDef } from '../shared/types';

export interface Renderer {
  setScene(race: RaceState): void; // builds scenery, sprite atlas and palettes for the race's region
  resize(cssW: number, cssH: number, dpr: number): void;
  setQuality(q: Quality): void;
  draw(race: RaceState, alpha: number, nowMs: number, reducedMotion: boolean): void;
  stats(): { drawCalls: number; segmentsDrawn: number; spritesDrawn: number };
  /** Per-car alpha (0..1), used for the ghosted partner (Lost flag or weak link). */
  setCarAlpha(slot: number, a: number): void;
  dispose(): void;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  let w = canvas.width;
  let h = canvas.height;
  let calls = 0;
  return {
    setScene() {},
    resize(cssW, cssH, dpr) {
      w = Math.max(1, Math.round(cssW * dpr));
      h = Math.max(1, Math.round(cssH * dpr));
      canvas.width = w;
      canvas.height = h;
    },
    setQuality() {},
    draw() {
      const ctx = canvas.getContext('2d');
      calls = 0;
      if (!ctx) return;
      ctx.fillStyle = '#17152b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9a95c0';
      ctx.font = '20px sans-serif';
      ctx.fillText('render stub', 16, 32);
      calls = 3;
    },
    stats: () => ({ drawCalls: calls, segmentsDrawn: 0, spritesDrawn: 0 }),
    setCarAlpha() {},
    dispose() {},
  };
}

export function drawCarPreview(canvas: HTMLCanvasElement, _carId: CarId, _paint: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#17152b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
export function drawRegionThumb(canvas: HTMLCanvasElement, _region: RegionId): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#2c2850';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
export function drawTrackMinimap(canvas: HTMLCanvasElement, _def: TrackDef): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#17152b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
