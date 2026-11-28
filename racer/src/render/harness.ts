// `?harness=render&track=<id>`: a full-window canvas with the camera flying along a local test track.
// Extra query params: car=<carId> paint=<n> (the local car), field=<id,id,...> (cars in slots 0..6), gallery=1, s=<metres> start, freeze=1, q=low|medium|high, reduced=1, boost=1, brake=1, speed=<m/s>, dpr=<n>.
import { SEG_LEN } from '../shared/constants';
import { clamp } from '../shared/math';
import { CarFlag, CarKind, type Quality, type RaceState } from '../shared/types';
import { CAR_IDS, REGION_IDS } from '../shared/constants';
import { paintFor } from './scene';
import { CELL_H, CELL_W, SHAPE_OF, STEER_YAW, paintCar } from './sprites/cars';
import { drawCarPreview, drawRegionThumb, drawTrackMinimap } from './previews';
import { createRenderer } from './renderer';
import { localTrackDef, makeHarnessRace } from './testTracks';

const AHEAD = [34, 62, 96, 130, 175, 20];
const SPEED = [58, 61, 57, 63, 59, 56];

function lap(race: RaceState, s: number): number {
  return Math.floor(s / race.track.length);
}

export function stepHarness(race: RaceState, dt: number, speed: number, nowMs: number, opts: { boost: boolean; brake: boolean; freeze: boolean }): void {
  const me = race.cars[7];
  const len = race.track.length;
  if (!opts.freeze) {
    me.ps = me.s;
    me.s += speed * dt;
    me.v = speed;
  } else {
    me.ps = me.s;
    me.v = speed;
  }
  const seg = Math.floor((((me.s % len) + len) % len) / SEG_LEN);
  const curve = race.track.curve[seg];
  me.px = me.x;
  me.x = clamp(Math.sin(nowMs * 0.0006) * 0.45, -0.9, 0.9);
  me.steer = clamp(curve / 3 + Math.cos(nowMs * 0.0006) * 0.4, -1, 1);
  const boostOn = opts.boost || Math.floor(nowMs / 4500) % 3 === 2;
  me.flags = (boostOn ? CarFlag.Boosting : 0) | (opts.brake ? CarFlag.Braking : 0);
  const base = Math.floor(me.s / len) * len;
  for (let i = 0; i < 7; i++) {
    const c = race.cars[i];
    c.ps = c.s;
    c.px = c.x;
    const off = i < 6 ? AHEAD[i] : 12;
    c.s = me.s + off + (opts.freeze ? 0 : Math.sin(nowMs * 0.0004 + i) * 6);
    c.x = clamp(((i % 3) - 1) * 0.55 + Math.sin(nowMs * 0.0005 + i * 2) * 0.12, -0.95, 0.95);
    c.steer = clamp(c.x - c.px, -1, 1) * 20;
    c.v = SPEED[i % SPEED.length];
    c.flags = i === 1 ? CarFlag.Braking : i === 2 ? CarFlag.Boosting : i === 0 ? CarFlag.Drafting : 0;
  }
  if (me.s - base < 5) race.orbTaken.fill(0);
  for (let i = 0; i < race.orbs.length; i++) {
    const o = race.orbs[i];
    if (base + o.s < me.s - 1 && Math.abs(o.x - me.x) < 0.3 && lap(race, me.s) >= 0) race.orbTaken[i] = 1;
  }
  me.kind = CarKind.Human;
}

declare global {
  interface Window {
    __renderHarness?: { race?: RaceState; setS(s: number): void; stats(): ReturnType<ReturnType<typeof createRenderer>['stats']>; ready: boolean };
  }
}

function mountGallery(root: HTMLElement): void {
  root.style.cssText = 'background:#17152b;min-height:100vh;padding:12px;display:flex;flex-wrap:wrap;gap:10px;align-content:flex-start';
  const add = (w: number, h: number, draw: (c: HTMLCanvasElement) => void): void => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.style.cssText = `width:${w}px;height:${h}px;background:#2c2850;border-radius:6px`;
    draw(c);
    root.appendChild(c);
  };
  const only = CAR_IDS.find((id) => id === new URLSearchParams(location.search).get('car'));
  if (only) {
    // `car=<id>`: one car, 3 steering frames at 3x plus the garage preview, in the paints given by `paints=0,3,9`
    const paints = (new URLSearchParams(location.search).get('paints') ?? '0').split(',').map((x) => clamp(Number(x) || 0, 0, 9));
    for (const pt of paints) {
      for (const yaw of [-STEER_YAW, 0, STEER_YAW]) {
        add(CELL_W * 3, CELL_H * 3, (cv) => {
          const g = cv.getContext('2d') as CanvasRenderingContext2D;
          g.scale(3, 3);
          const pc = paintFor(pt);
          paintCar(g, SHAPE_OF[only], pc.hex, pc.hex2, yaw, false);
        });
      }
      add(480, 300, (cv) => drawCarPreview(cv, only, pt));
    }
    window.__renderHarness = { setS() {}, stats: () => ({ drawCalls: 0, segmentsDrawn: 0, spritesDrawn: 0 }), ready: true };
    return;
  }
  for (const id of CAR_IDS) add(320, 200, (c) => drawCarPreview(c, id, CAR_IDS.indexOf(id) * 2 % 10));
  for (let p = 0; p < 10; p++) add(220, 140, (c) => drawCarPreview(c, 'voltaic', p));
  for (const r of REGION_IDS) add(300, 180, (c) => drawRegionThumb(c, r));
  for (const r of REGION_IDS) add(200, 200, (c) => drawTrackMinimap(c, localTrackDef(r + '-1')));
  window.__renderHarness = { setS() {}, stats: () => ({ drawCalls: 0, segmentsDrawn: 0, spritesDrawn: 0 }), ready: true };
}

export function mountRenderHarness(root: HTMLElement, trackId: string, _seed: number | null): void {
  void _seed;
  const q = new URLSearchParams(location.search);
  if (q.get('gallery') === '1') return mountGallery(root);
  const def = localTrackDef(trackId || 'saltglass-1');
  const race = makeHarnessRace(def);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;background:#17152b';
  root.appendChild(canvas);
  const r = createRenderer(canvas);
  const quality = (['low', 'medium', 'high'] as Quality[]).find((x) => x === q.get('q')) ?? 'high';
  r.setQuality(quality);
  const dprOverride = Number(q.get('dpr')) || 0;
  const resize = (): void => r.resize(window.innerWidth, window.innerHeight, dprOverride || window.devicePixelRatio || 1);
  window.addEventListener('resize', resize);
  resize();
  const me = race.cars[7];
  const carQ = CAR_IDS.find((id) => id === q.get('car'));
  if (carQ) me.carId = carQ;
  if (q.get('paint') !== null) me.paint = clamp(Math.round(Number(q.get('paint')) || 0), 0, 9);
  const fieldQ = (q.get('field') ?? '').split(',');
  for (let i = 0; i < 7; i++) {
    const id = CAR_IDS.find((x) => x === fieldQ[i]);
    if (id) race.cars[i].carId = id;
  }
  r.setScene(race);
  me.s = Number(q.get('s')) || 120;
  me.ps = me.s;
  const speed = Number(q.get('speed')) || 60;
  const opts = { boost: q.get('boost') === '1', brake: q.get('brake') === '1', freeze: q.get('freeze') === '1' };
  const reduced = q.get('reduced') === '1';
  if (q.get('ghost') === '1') r.setCarAlpha(6, 0.5);
  let last = performance.now();
  let frames = 0;
  window.__renderHarness = {
    race,
    setS(s: number) { me.s = s; me.ps = s; },
    stats: () => r.stats(),
    get ready() { return frames > 20; },
  } as Window['__renderHarness'];
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    stepHarness(race, dt, speed, opts.freeze ? 0 : now, opts);
    r.draw(race, 1, now, reduced);
    frames++;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
