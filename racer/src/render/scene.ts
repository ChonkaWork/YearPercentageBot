// Everything that depends on the race's track and cars: theme, atlases, palettes, scenery, backdrop.
import { PAINTS } from '../content';
import { FIELD_SIZE, PAINT_COUNT, SEG_LEN } from '../shared/constants';
import type { CarId, RaceState } from '../shared/types';
import {
  HORIZON_FRAC, LAYER_FRAC, paintAurora, paintHaze, paintHeat, paintLayer, paintSky, paintVignette,
} from './background';
import { mix, shade } from './colors';
import { type OrbBuckets, type Scenery, bucketOrbs, buildScenery } from './scenery';
import { type Atlas, type MakeCanvas, type SpriteReq, buildAtlas, metreSprite } from './sprites/atlas';
import {
  BASE_Y, CELL_H, CELL_W, type CarShape, PX_PER_M, SHAPES, SHAPE_OF, carAnchors, STEER_YAW, paintBrake, paintCar,
} from './sprites/cars';
import type { Ctx2D } from './sprites/draw';
import {
  paintCone, paintFlame, paintGantry, paintOrb, paintPrism, paintShadow, paintUnderglow, propDef,
} from './sprites/props';
import { type Theme, resolveTheme } from './themes';

export const FOG_STEPS = 16;

export interface Palette {
  ground0: string[]; ground1: string[];
  road0: string[]; road1: string[];
  rumble0: string[]; rumble1: string[];
  edge: string[]; lane: string[];
  sea0: string[]; sea1: string[];
  spriteAlpha: Float32Array;
}

export interface SpriteIdx {
  orb: number; prism: number; shadow: number; flame0: number; flame1: number;
  gantry: number; underglow: number; cone: number;
}

export interface Backdrop {
  w: number; h: number;
  sky: HTMLCanvasElement;
  layers: HTMLCanvasElement[];
  layerW: number; layerH: number;
  aurora: HTMLCanvasElement | null;
  heat: HTMLCanvasElement | null;
  haze: HTMLCanvasElement | null;
  vignette: HTMLCanvasElement;
}

export interface Scene {
  theme: Theme;
  track: RaceState['track'];
  palette: Palette;
  props: Atlas;
  cars: Atlas;
  idx: SpriteIdx;
  scenery: Scenery;
  orbs: OrbBuckets;
  carBase: Int16Array; // per slot: first of 3 steering frames in the cars atlas
  carShape: Uint8Array; // per slot: index into SHAPES
  brakeBase: Int16Array; // per shape: first of 3 brake overlays
  tags: Array<HTMLCanvasElement | null>;
  backdrop: Backdrop | null;
  atlasBuilds: number;
}

function fogPalette(base: string, fog: string, max: number): string[] {
  const out: string[] = [];
  for (let k = 0; k < FOG_STEPS; k++) out.push(mix(base, fog, max * Math.pow(k / (FOG_STEPS - 1), 1.6)));
  return out;
}

export function buildPalette(th: Theme): Palette {
  const f = th.fog;
  const m = th.fogMax;
  const alpha = new Float32Array(FOG_STEPS);
  for (let k = 0; k < FOG_STEPS; k++) alpha[k] = 1 - 0.93 * m * Math.pow(k / (FOG_STEPS - 1), 1.6);
  const wetRoad = (c: string): string => (th.wet ? mix(c, '#05061a', 0.25) : c);
  return {
    ground0: fogPalette(th.ground[0], f, m), ground1: fogPalette(shade(th.ground[1], -0.06), f, m),
    road0: fogPalette(wetRoad(th.road[0]), f, m), road1: fogPalette(wetRoad(th.road[1]), f, m),
    rumble0: fogPalette(th.rumble[0], f, m), rumble1: fogPalette(th.rumble[1], f, m),
    edge: fogPalette(th.edge, f, m * 0.9), lane: fogPalette(th.lane, f, m),
    sea0: fogPalette(th.sea ? th.sea.color[0] : th.ground[0], f, m), sea1: fogPalette(th.sea ? th.sea.color[1] : th.ground[1], f, m),
    spriteAlpha: alpha,
  };
}

function makeTag(make: MakeCanvas, name: string): HTMLCanvasElement {
  const c0 = make(8, 8).getContext('2d') as Ctx2D | null;
  const font = '700 18px "Chakra Petch", system-ui, sans-serif';
  let tw = 80;
  if (c0) {
    c0.font = font;
    tw = Math.ceil(c0.measureText(name).width);
  }
  const w = tw + 18;
  const h = 26;
  const cv = make(w, h);
  const c = cv.getContext('2d') as Ctx2D | null;
  if (c) {
    c.fillStyle = 'rgba(12,10,30,0.72)';
    c.beginPath();
    c.moveTo(13, 0); c.lineTo(w - 13, 0); c.lineTo(w, 13); c.lineTo(w - 13, h); c.lineTo(13, h); c.lineTo(0, 13);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(122,231,255,0.8)';
    c.lineWidth = 1.5;
    c.stroke();
    c.font = font;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.fillText(name, w / 2, h / 2 + 1);
  }
  return cv;
}

export function paintFor(paint: number): { hex: string; hex2?: string } {
  const p = PAINTS[paint] ?? PAINTS[0];
  return p ?? { hex: '#ffb000' };
}

/**
 * The paint a slot is drawn with. Render-only: when the co-op partner has the same car and the same paint as the local
 * player they would be indistinguishable, so this client draws the partner with the next paint. Simulation entries
 * (and the other client's view) are untouched.
 */
export function renderPaint(race: RaceState, slot: number): number {
  const car = race.cars[slot];
  if (!car) return 0;
  if (car.isPartner) {
    const me = race.cars[race.cfg.localSlot];
    if (me && me !== car && me.carId === car.carId && me.paint === car.paint) return (car.paint + 1) % PAINT_COUNT;
  }
  return car.paint;
}

export function buildScene(make: MakeCanvas, race: RaceState): Scene {
  const def = race.trackDef;
  const th = resolveTheme(def.region, def.weather);
  const palette = buildPalette(th);

  // props atlas
  const reqs: SpriteReq[] = [];
  const propIndex = new Map<string, number>();
  const altIndex = new Map<string, number>();
  const add = (r: SpriteReq): number => {
    reqs.push(r);
    return reqs.length - 1;
  };
  const addProp = (id: string): void => {
    if (propIndex.has(id)) return;
    const d = propDef(id);
    propIndex.set(id, add(metreSprite(d.w, d.h, (c) => d.paint(c, th, 0))));
    if (d.blink) altIndex.set(id, add(metreSprite(d.w, d.h, (c) => d.paint(c, th, 1))));
  };
  const rules = th.scenery;
  for (const p of rules.props) addProp(p.id);
  addProp(rules.landmark);
  addProp(rules.marker);
  const idx: SpriteIdx = {
    orb: add(metreSprite(2, 2, (c) => paintOrb(c, th), 128)),
    prism: add(metreSprite(2.6, 3, (c) => paintPrism(c), 128)),
    shadow: add(metreSprite(2.2, 0.8, (c) => paintShadow(c), 128)),
    flame0: add(metreSprite(1.4, 2.2, (c) => paintFlame(c, th, 0), 96)),
    flame1: add(metreSprite(1.4, 2.2, (c) => paintFlame(c, th, 1), 96)),
    gantry: add(metreSprite(20, 8.4, (c) => paintGantry(c, th), 320, 24)),
    underglow: add(metreSprite(3, 0.8, (c) => paintUnderglow(c, th), 128)),
    cone: add(metreSprite(6, 8, (c) => paintCone(c), 128)),
  };
  const props = buildAtlas(make, reqs, 1024);

  // cars atlas: one sprite set per distinct (car, paint) plus brake overlays per shape in use
  const creqs: SpriteReq[] = [];
  const combos = new Map<string, number>();
  const carBase = new Int16Array(FIELD_SIZE);
  const carShape = new Uint8Array(FIELD_SIZE);
  const shapesUsed = new Set<number>();
  for (let slot = 0; slot < race.cars.length && slot < FIELD_SIZE; slot++) {
    const car = race.cars[slot];
    const id: CarId = car.carId;
    const shape: CarShape = SHAPE_OF[id] ?? 'hatch';
    const si = SHAPES.indexOf(shape);
    carShape[slot] = si;
    shapesUsed.add(si);
    const paint = renderPaint(race, slot);
    const key = id + '|' + paint;
    let base = combos.get(key);
    if (base === undefined) {
      base = creqs.length;
      combos.set(key, base);
      const pc = paintFor(paint);
      for (let f = 0; f < 3; f++) {
        creqs.push({
          w: CELL_W, h: CELL_H, ppm: PX_PER_M, ay: BASE_Y,
          paint: (c) => paintCar(c, shape, pc.hex, pc.hex2, (f - 1) * STEER_YAW),
        });
      }
    }
    carBase[slot] = base;
  }
  const brakeBase = new Int16Array(SHAPES.length).fill(-1);
  for (const si of shapesUsed) {
    brakeBase[si] = creqs.length;
    for (let f = 0; f < 3; f++) {
      creqs.push({ w: CELL_W, h: CELL_H, ppm: PX_PER_M, ay: BASE_Y, paint: (c) => paintBrake(c, SHAPES[si], (f - 1) * STEER_YAW) });
    }
  }
  const cars = buildAtlas(make, creqs, 1040);

  const scenery = buildScenery(race.track, th, {
    index: (id) => propIndex.get(id) ?? 0,
    alt: (id) => altIndex.get(id) ?? -1,
    gantry: idx.gantry,
  });
  const tags: Array<HTMLCanvasElement | null> = [];
  for (let i = 0; i < FIELD_SIZE; i++) {
    const car = race.cars[i];
    tags.push(car && car.isPartner ? makeTag(make, car.name) : null);
  }
  return {
    theme: th, track: race.track, palette, props, cars, idx, scenery,
    orbs: bucketOrbs(race.track, race.orbs, SEG_LEN),
    carBase, carShape, brakeBase, tags, backdrop: null, atlasBuilds: 1,
  };
}

/** Size-dependent offscreen art. Called on setScene and whenever the backing size changes. */
export function buildBackdrop(make: MakeCanvas, th: Theme, w: number, h: number): Backdrop {
  const ctxOf = (cv: HTMLCanvasElement): Ctx2D => cv.getContext('2d') as Ctx2D;
  const sky = make(w, h);
  const sc = ctxOf(sky);
  if (sc) paintSky(sc, th, w, h);
  const layerW = Math.max(w * 2, 1200);
  const layerH = Math.max(8, Math.round(h * LAYER_FRAC));
  const layers: HTMLCanvasElement[] = [];
  for (let k = 0; k < 3; k++) {
    const cv = make(layerW, layerH);
    const c = ctxOf(cv);
    if (c) paintLayer(c, th, k, layerW, layerH);
    layers.push(cv);
  }
  let aurora: HTMLCanvasElement | null = null;
  if (th.weather === 'aurora') {
    aurora = make(layerW, Math.round(h * HORIZON_FRAC));
    const c = ctxOf(aurora);
    if (c) paintAurora(c, th, layerW, aurora.height);
  }
  let heat: HTMLCanvasElement | null = null;
  if (th.region === 'ochre') {
    heat = make(w, Math.max(8, Math.round(h * 0.07)));
    const c = ctxOf(heat);
    if (c) paintHeat(c, heat.width, heat.height);
  }
  let haze: HTMLCanvasElement | null = null;
  if (th.weather === 'mist' || th.weather === 'dust' || th.weather === 'snow') {
    haze = make(w, Math.round(h * 0.5));
    const c = ctxOf(haze);
    if (c) paintHaze(c, th, w, haze.height);
  }
  const vignette = make(w, h);
  const vc = ctxOf(vignette);
  if (vc) paintVignette(vc, w, h);
  return { w, h, sky, layers, layerW, layerH, aurora, heat, haze, vignette };
}

export { carAnchors };
