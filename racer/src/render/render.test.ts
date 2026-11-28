import { describe, expect, it } from 'vitest';
import { CAR_IDS, REGION_IDS, TRACK_IDS } from '../shared/constants';
import { makeTestTrackDef } from '../shared/testkit';
import { CarFlag, type Quality, type RaceState, type SectionDef } from '../shared/types';
import { stepHarness } from './harness';
import { drawCarPreview, drawRegionThumb, drawTrackMinimap, trackOutline } from './previews';
import {
  CAM_HEIGHT, DRAW_DISTANCE, backingSize, fogIndex, focalLength, projectX, projectY, scaleAt, segmentHidden, visibleFraction,
} from './projection';
import { createRendererWith } from './renderer';
import { BUBBLE_FAR_M, BUBBLE_LIFE_MS, bubbleLook, carOnScreen, createBubbleLayer } from './bubbles';
import { buildPalette, buildScene, FOG_STEPS, renderPaint } from './scene';
import { SHAPES, SHAPE_OF } from './sprites/cars';
import { PROPS } from './sprites/props';
import { createFakeCanvas, createFakeContext, fakeCanvasFactory } from './testing';
import { localTrackDef, makeHarnessRace } from './testTracks';
import { resolveTheme } from './themes';

function setup(race: RaceState, q: Quality = 'high', w = 960, h = 540) {
  const ctx = createFakeContext();
  const canvas = createFakeCanvas(w, h, ctx);
  const r = createRendererWith(canvas, { makeCanvas: fakeCanvasFactory() });
  r.setQuality(q);
  r.resize(w, h, 1);
  r.setScene(race);
  return { r, ctx, canvas };
}

function flatDef(sections: SectionDef[]) {
  return { ...localTrackDef('saltglass-1'), sections };
}

function place(race: RaceState, ahead: number | null): void {
  const me = race.cars[7];
  for (let i = 0; i < 7; i++) {
    const c = race.cars[i];
    c.s = c.ps = ahead === null ? me.s - 60 - i * 5 : me.s + ahead + i * 3;
    c.x = c.px = (i % 3 - 1) * 0.5;
  }
}

describe('projection maths', () => {
  it('puts a point on the centre line at the expected screen row', () => {
    const f = focalLength(960, 540);
    const cy = 216;
    const d = 40;
    expect(projectY(cy, f, -CAM_HEIGHT, d)).toBeCloseTo(cy + (CAM_HEIGHT * f) / d, 6);
    expect(projectX(480, f, 0, d)).toBe(480);
  });

  it('halves the scale when the distance doubles', () => {
    const f = focalLength(960, 540);
    expect(scaleAt(f, 60)).toBeCloseTo(scaleAt(f, 30) / 2, 9);
    const y1 = projectY(200, f, -CAM_HEIGHT, 30) - 200;
    const y2 = projectY(200, f, -CAM_HEIGHT, 60) - 200;
    expect(y2).toBeCloseTo(y1 / 2, 6);
  });

  it('caps the backing store by quality', () => {
    expect(backingSize(1440, 900, 3, 'high').w).toBeLessThanOrEqual(1600);
    expect(backingSize(1440, 900, 3, 'medium').w).toBeLessThanOrEqual(1280);
    expect(backingSize(1440, 900, 3, 'low').w).toBeLessThanOrEqual(960);
    expect(backingSize(400, 300, 3, 'low').dpr).toBe(1);
    expect(backingSize(400, 300, 3, 'medium').dpr).toBe(1.5);
    expect(backingSize(400, 300, 3, 'high').dpr).toBe(2);
  });

  it('fog steps stay inside 0..15 and grow with distance', () => {
    expect(fogIndex(0, 160)).toBe(0);
    expect(fogIndex(159, 160)).toBeLessThanOrEqual(15);
    expect(fogIndex(100, 160)).toBeGreaterThan(fogIndex(20, 160));
  });
});

describe('crest clipping', () => {
  it('hides everything below the clip row and crops partly hidden sprites', () => {
    expect(visibleFraction(100, 40, 90)).toBe(0);
    expect(visibleFraction(100, 40, 120)).toBeCloseTo(0.5, 9);
    expect(visibleFraction(100, 40, 200)).toBe(1);
    expect(segmentHidden(150, 140)).toBe(true);
    expect(segmentHidden(130, 140)).toBe(false);
  });

  it('keeps a car behind a crest out of the frame but draws it on a flat road', () => {
    const crest = [{ len: 40, curve: 0, dy: 0 }, { len: 40, curve: 0, dy: 20 }, { len: 40, curve: 0, dy: -30 }, { len: 300, curve: 0, dy: 10 }];
    const flat = [{ len: 420, curve: 0, dy: 0 }];
    const count = (sections: SectionDef[], ahead: number | null): number => {
      const race = makeHarnessRace(flatDef(sections));
      race.cars[7].s = race.cars[7].ps = 150;
      place(race, ahead);
      const { r } = setup(race);
      r.draw(race, 1, 1000, true);
      return r.stats().spritesDrawn;
    };
    // cars 230 m ahead sit just beyond the crest at segment ~80 (s = 320)
    const hidden = count(crest, 230) - count(crest, null);
    const visible = count(flat, 230) - count(flat, null);
    expect(visible).toBeGreaterThanOrEqual(5);
    expect(hidden).toBeLessThan(visible);
    expect(hidden).toBeLessThanOrEqual(1);
  });
});

describe('renderer', () => {
  it('culls segments to the draw distance of each quality', () => {
    const drawn: number[] = [];
    for (const q of ['low', 'medium', 'high'] as Quality[]) {
      const race = makeHarnessRace(flatDef([{ len: 600, curve: 0, dy: 0 }]));
      const { r } = setup(race, q);
      r.draw(race, 1, 1000, true);
      const n = r.stats().segmentsDrawn;
      expect(n).toBeLessThanOrEqual(DRAW_DISTANCE[q]);
      expect(n).toBeGreaterThan(DRAW_DISTANCE[q] * 0.85);
      drawn.push(n);
    }
    expect(drawn[0]).toBeLessThan(drawn[1]);
    expect(drawn[1]).toBeLessThan(drawn[2]);
  });

  it('stays under 2500 draw calls on high for a busy scene', () => {
    for (const id of ['neonhaven-2', 'pinewake-1', 'saltglass-1', 'afterglow-2']) {
      const race = makeHarnessRace(localTrackDef(id));
      const { r, ctx } = setup(race, 'high', 1440, 900);
      place(race, 15);
      race.cars[7].flags = CarFlag.Boosting | CarFlag.Braking | CarFlag.Drafting;
      for (let i = 0; i < 7; i++) race.cars[i].flags = CarFlag.Braking | CarFlag.Boosting;
      ctx.fake.reset();
      r.draw(race, 0.5, 2000, false);
      expect(r.stats().drawCalls).toBeLessThan(2500);
      expect(ctx.fake.draws()).toBeLessThan(2500);
      expect(r.stats().drawCalls).toBeGreaterThan(50);
    }
  });

  it('does not grow any pool or create canvases over 2000 draws', () => {
    const race = makeHarnessRace(localTrackDef('neonhaven-3'));
    const { r } = setup(race, 'high');
    const before = JSON.stringify([r.debug().pools, r.debug().scratch]);
    const canvases = r.debug().canvasesCreated;
    for (let i = 0; i < 2000; i++) {
      stepHarness(race, 1 / 60, 60, i * 16.7, { boost: i % 300 > 150, brake: false, freeze: false });
      r.draw(race, (i % 10) / 10, i * 16.7, false);
    }
    expect(JSON.stringify([r.debug().pools, r.debug().scratch])).toBe(before);
    expect(r.debug().canvasesCreated).toBe(canvases);
  });

  it('builds the sprite atlases once per setScene', () => {
    const race = makeHarnessRace(localTrackDef('frostfell-2'));
    const { r } = setup(race);
    const c1 = r.debug().canvasesCreated;
    expect(c1).toBeGreaterThan(2);
    for (let i = 0; i < 50; i++) r.draw(race, 0, i * 16, false);
    expect(r.debug().canvasesCreated).toBe(c1);
    r.setScene(race);
    expect(r.debug().canvasesCreated).toBe(c1 * 2);
    expect(r.debug().atlasBuilds).toBe(1);
  });

  it('draws every one of the 18 track ids with a local test track in every weather', () => {
    for (const id of TRACK_IDS) {
      const race = makeHarnessRace(localTrackDef(id));
      const { r } = setup(race, 'medium');
      place(race, 40);
      for (let f = 0; f < 3; f++) r.draw(race, f / 3, 500 + f * 16, f === 1);
      expect(r.stats().segmentsDrawn).toBeGreaterThan(5);
    }
  });

  it('resets stats every frame and survives draw before setScene', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const ctx = createFakeContext();
    const r = createRendererWith(createFakeCanvas(800, 450, ctx), { makeCanvas: fakeCanvasFactory() });
    r.resize(800, 450, 1);
    r.draw(race, 0, 0, false);
    const { r: r2 } = setup(race);
    r2.draw(race, 0, 10, false);
    const a = r2.stats();
    r2.draw(race, 0, 20, false);
    const b = r2.stats();
    expect(b.drawCalls).toBeLessThan(a.drawCalls * 1.5);
    expect(b.segmentsDrawn).toBe(a.segmentsDrawn);
  });

  it('applies per-car alpha and clamps it', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const ctx = createFakeContext({ log: true });
    const r = createRendererWith(createFakeCanvas(960, 540, ctx), { makeCanvas: fakeCanvasFactory() });
    r.resize(960, 540, 1);
    r.setScene(race);
    place(race, 30);
    r.setCarAlpha(6, 0.5);
    r.setCarAlpha(2, 9);
    r.setCarAlpha(3, -4);
    r.setCarAlpha(99, 0.1);
    ctx.fake.reset();
    r.draw(race, 1, 0, true);
    const values = (ctx.fake.log ?? []).filter((e) => e[0] === 'set:globalAlpha').map((e) => e[1] as number);
    expect(values).toContain(0.5);
    expect(values).toContain(0);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  });

  it('ghosts a car with the Lost flag even when its alpha is 1', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const ctx = createFakeContext({ log: true });
    const r = createRendererWith(createFakeCanvas(960, 540, ctx), { makeCanvas: fakeCanvasFactory() });
    r.resize(960, 540, 1);
    r.setScene(race);
    place(race, 30);
    race.cars[6].flags = CarFlag.Lost;
    ctx.fake.reset();
    r.draw(race, 1, 0, true);
    const values = (ctx.fake.log ?? []).filter((e) => e[0] === 'set:globalAlpha').map((e) => e[1] as number);
    expect(values).toContain(0.5);
  });
});

describe('themes and art', () => {
  it('has a prop for every scenery rule, at least 5 per region plus a landmark', () => {
    for (const region of REGION_IDS) {
      const th = resolveTheme(region, 'clear');
      const ids = new Set(th.scenery.props.map((p) => p.id));
      expect(ids.size).toBeGreaterThanOrEqual(5);
      for (const id of [...ids, th.scenery.landmark, th.scenery.marker]) expect(PROPS[id], id).toBeDefined();
    }
  });

  it('builds 16-step fog palettes of colour strings', () => {
    const p = buildPalette(resolveTheme('pinewake', 'mist'));
    expect(p.road0).toHaveLength(FOG_STEPS);
    expect(p.road0[0]).toMatch(/^#[0-9a-f]{6}$/);
    expect(p.spriteAlpha[15]).toBeLessThan(p.spriteAlpha[0]);
  });

  it('draws previews on any canvas', () => {
    for (const id of CAR_IDS) for (let p = 0; p < 10; p++) expect(() => drawCarPreview(createFakeCanvas(300, 200), id, p)).not.toThrow();
    for (const r of REGION_IDS) expect(() => drawRegionThumb(createFakeCanvas(300, 180), r)).not.toThrow();
  });

  it('closes the minimap outline for the test oval', () => {
    const def = makeTestTrackDef();
    const pts = trackOutline(def);
    const n = pts.length / 2;
    expect(Math.hypot(pts[0] - pts[(n - 1) * 2], pts[1] - pts[(n - 1) * 2 + 1])).toBeLessThan(1e-3);
    for (let i = 0; i < pts.length; i++) {
      expect(pts[i]).toBeGreaterThanOrEqual(-1e-6);
      expect(pts[i]).toBeLessThanOrEqual(1 + 1e-6);
    }
    const ctx = createFakeContext({ log: true });
    drawTrackMinimap(createFakeCanvas(200, 200, ctx), def);
    const log = ctx.fake.log ?? [];
    expect(log.some((e) => e[0] === 'closePath')).toBe(true);
    expect(log.filter((e) => e[0] === 'stroke').length).toBeGreaterThanOrEqual(2);
  });
});

describe('garage cars', () => {
  it('every car id maps to a distinct shape and every shape is drawable', () => {
    expect(new Set(CAR_IDS.map((id) => SHAPE_OF[id])).size).toBe(CAR_IDS.length);
    for (const id of CAR_IDS) expect(SHAPES).toContain(SHAPE_OF[id]);
  });

  it('builds a scene with all 10 cars on the grid inside the atlas bounds', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const field = [CAR_IDS[2], CAR_IDS[3], CAR_IDS[5], CAR_IDS[9], CAR_IDS[0], CAR_IDS[8], CAR_IDS[6], CAR_IDS[4]];
    field.forEach((id, i) => { race.cars[i].carId = id; race.cars[i].paint = i; });
    const sc = buildScene(fakeCanvasFactory(), race);
    expect(sc.cars.canvas.width).toBeLessThanOrEqual(1040);
    expect(sc.cars.canvas.height).toBeLessThanOrEqual(2048);
    // 8 distinct (car, paint) combos x 3 steering frames + 3 brake overlays per distinct shape
    expect(sc.cars.count).toBe(8 * 3 + new Set(field.map((id) => SHAPE_OF[id])).size * 3);
    for (let slot = 0; slot < 8; slot++) expect(SHAPES[sc.carShape[slot]]).toBe(SHAPE_OF[field[slot]]);
  });

  it('draws a field of the four new cars with boost, brake and ghosting without throwing', () => {
    const race = makeHarnessRace(localTrackDef('neonhaven-1'));
    const ids = ['daydream', 'sundowner', 'ironbark', 'skylance'] as const;
    for (let i = 0; i < 7; i++) race.cars[i].carId = ids[i % 4];
    race.cars[7].carId = 'skylance';
    const { r, ctx } = setup(race);
    place(race, 25);
    race.cars[1].flags = CarFlag.Braking | CarFlag.Boosting;
    race.cars[2].flags = CarFlag.Lost;
    race.cars[7].flags = CarFlag.Boosting | CarFlag.Braking;
    r.setCarAlpha(3, 0.4);
    ctx.fake.reset();
    expect(() => r.draw(race, 1, 100, false)).not.toThrow();
    expect(r.stats().spritesDrawn).toBeGreaterThan(4);
  });
});

describe('co-op partner paint', () => {
  it('draws the partner with the next paint when car and paint match the local car', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    race.cars[7].carId = 'ember'; race.cars[7].paint = 3;
    race.cars[6].carId = 'ember'; race.cars[6].paint = 3;
    expect(renderPaint(race, 6)).toBe(4);
    expect(renderPaint(race, 7)).toBe(3); // the local car keeps its paint
    race.cars[6].paint = 9;
    race.cars[7].paint = 9;
    expect(renderPaint(race, 6)).toBe(0); // wraps
    // the simulation entries are untouched
    expect(race.cars[6].paint).toBe(9);
  });

  it('leaves the partner alone when the car or the paint differs, and never touches AI cars', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    race.cars[7].carId = 'ember'; race.cars[7].paint = 3;
    race.cars[6].carId = 'bruin'; race.cars[6].paint = 3;
    expect(renderPaint(race, 6)).toBe(3);
    race.cars[6].carId = 'ember'; race.cars[6].paint = 5;
    expect(renderPaint(race, 6)).toBe(5);
    race.cars[0].carId = 'ember'; race.cars[0].paint = 3; // an AI twin is not special-cased
    expect(renderPaint(race, 0)).toBe(3);
  });

  it('builds distinct sprite sets for the local car and a same-looking partner', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    race.cars[7].carId = 'daydream'; race.cars[7].paint = 2;
    race.cars[6].carId = 'daydream'; race.cars[6].paint = 2;
    const sc = buildScene(fakeCanvasFactory(), race);
    expect(sc.carBase[6]).not.toBe(sc.carBase[7]);
    // and the same pair on a partner-less (solo) slot shares one sprite set
    race.cars[6].isPartner = false;
    const sc2 = buildScene(fakeCanvasFactory(), race);
    expect(sc2.carBase[6]).toBe(sc2.carBase[7]);
  });
});

describe('co-op reaction bubbles', () => {
  it('pre-renders the 5 sprites once per scene and never again while drawing', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const { r, ctx } = setup(race);
    place(race, 25);
    expect(r.debug().bubbleBuilds).toBe(1);
    const made = r.debug().canvasesCreated;
    r.showBubble(6, 2);
    r.showBubble(7, 0);
    for (let i = 0; i < 300; i++) r.draw(race, 1, 100 + i * 7, false);
    expect(r.debug().bubbleBuilds).toBe(1);
    expect(r.debug().canvasesCreated).toBe(made); // no canvas created by drawing
    expect(ctx.fake.counts.get('drawImage')).toBeGreaterThan(0);
    r.setScene(race);
    expect(r.debug().bubbleBuilds).toBe(2);
  });

  it('draws a bubble only for its 2 s, then stops; garbage is ignored', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const { r } = setup(race);
    place(race, 25);
    r.draw(race, 1, 0, false);
    const base = r.stats().spritesDrawn;
    r.showBubble(6, 3);
    r.showBubble(-1, 3);
    r.showBubble(99, 3);
    r.showBubble(6, 9);
    r.draw(race, 1, 1000, false); // starts here
    const during = r.stats().drawCalls;
    r.draw(race, 1, 1000 + BUBBLE_LIFE_MS + 50, false);
    const after = r.stats().drawCalls;
    r.draw(race, 1, 1000 + BUBBLE_LIFE_MS + 100, false);
    expect(during).toBe(after + 1);
    expect(r.stats().drawCalls).toBe(after);
    expect(base).toBeGreaterThan(0);
  });

  it('pops in, floats and fades; reduced motion removes pop and float but keeps the fade', () => {
    const a = bubbleLook(0, false);
    expect(a.scale).toBeLessThan(0.5);
    expect(bubbleLook(400, false).scale).toBeCloseTo(1, 5);
    expect(bubbleLook(1500, false).rise).toBeGreaterThan(bubbleLook(300, false).rise);
    expect(bubbleLook(BUBBLE_LIFE_MS - 100, false).alpha).toBeLessThan(0.5);
    expect(bubbleLook(BUBBLE_LIFE_MS, false).alpha).toBe(0);
    for (const t of [0, 100, 1000, 1900]) {
      const l = bubbleLook(t, true);
      expect(l.scale).toBe(1);
      expect(l.rise).toBe(0);
    }
    expect(bubbleLook(BUBBLE_LIFE_MS - 100, true).alpha).toBeLessThan(0.5);
  });

  it('layer state is fixed-size: repeated show/draw allocates no new canvases', () => {
    let n = 0;
    const layer = createBubbleLayer();
    layer.build((w, h) => {
      n++;
      return createFakeCanvas(w, h);
    });
    expect(n).toBe(5);
    const ctx = createFakeContext();
    for (let i = 0; i < 1000; i++) {
      layer.show(i % 8, i % 5);
      layer.draw(ctx, i % 8, 100, 100, 20, 960, 30, i * 16);
    }
    expect(n).toBe(5);
  });

  it('detects off-screen cars: behind the camera, too far ahead, and the local car always visible', () => {
    const race = makeHarnessRace(localTrackDef('saltglass-1'));
    const me = race.cars[7];
    me.s = 500;
    const p = race.cars[6];
    p.s = me.s + 40;
    expect(carOnScreen(race, 6)).toBe(true);
    p.s = me.s - 30;
    expect(carOnScreen(race, 6)).toBe(false);
    p.s = me.s + BUBBLE_FAR_M + 20;
    expect(carOnScreen(race, 6)).toBe(false);
    p.s = me.s + 2;
    expect(carOnScreen(race, 6)).toBe(true); // between the camera and the car: still in front of the lens
    expect(carOnScreen(race, 7)).toBe(true);
    expect(carOnScreen(race, 99)).toBe(false);
  });
});
