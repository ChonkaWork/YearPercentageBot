import { describe, expect, it } from 'vitest';
import type { ClockModel } from './api';
import { DEG, DOOR, DRAWER, FLAP, clockMatrix, doorMatrix, handAngles, shortest } from './layout';
import { Tweens } from './tween';
import { ClockWorld } from './world';
import { CameraRig, FRONT, defaultDistance } from './camera';
import { recallHands, forgetHands } from './memory';

const model = (side: 'past' | 'present', o: Partial<ClockModel> = {}): ClockModel => ({
  side, hands: { h: 9, m: 45 }, preview: null,
  signs: side === 'past' ? ['key', 'moon', 'fish', 'star', 'bell', 'cup', 'bird', 'eye', 'sun', 'leaf', 'cross', 'snake'] : [null, null, null, null, null, null, null, null, null, null, 'cross', 'snake'],
  rosettes: side === 'past' ? ['poppy', 'acorn', 'daisy', 'clover'] : [null, null, null, null],
  pressed: 0, drawer: 'unlocked', drawerOpen: false, drawerItem: null, keyInDrawer: false, backOpen: false, bFlap: 'shut', tilted: false,
  inscriptions: { maker: 'Й. КРАМЕР', under: side === 'present' ? ['a', 'b'] : [], plate: side === 'present' ? ['p1', 'p2'] : [] }, ...o,
});
const everything = (side: 'past' | 'present'): ClockModel => model(side, { drawerOpen: true, drawerItem: 'heart', keyInDrawer: true, backOpen: true, bFlap: 'open', tilted: side === 'present' });

const same = (a: number, b: number): void => { expect(Math.abs(shortest(a, b))).toBeCloseTo(0, 6); };

describe('hands', () => {
  it('angles follow the plan: minute -6 deg per minute, hour -(30 h + 0.5 m)', () => {
    const a = handAngles(3, 0);
    expect(a.minute).toBeCloseTo(0);
    expect(a.hour).toBeCloseTo(-90 * DEG);
    const b = handAngles(12, 30);
    expect(b.minute).toBeCloseTo(-180 * DEG);
    expect(b.hour).toBeCloseTo(-15 * DEG);
    expect(handAngles(4, 10).hour).toBeCloseTo(-125 * DEG);
  });
  it('shortest turns the short way round', () => {
    expect(shortest(0, 350 * DEG)).toBeCloseTo(-10 * DEG);
    expect(shortest(350 * DEG, 10 * DEG)).toBeCloseTo(20 * DEG);
    expect(Math.abs(shortest(0, Math.PI))).toBeCloseTo(Math.PI);
  });
});

describe('transforms', () => {
  it('the tilted clock lies on its back: the underside faces +z, the foot rests on the table', () => {
    const m = clockMatrix(1);
    const n = { x: 0, y: -1, z: 0 };
    const out = { y: m.elements[1] * n.x + m.elements[5] * n.y + m.elements[9] * n.z, z: m.elements[2] * n.x + m.elements[6] * n.y + m.elements[10] * n.z };
    expect(out.z).toBeCloseTo(1);
    expect(out.y).toBeCloseTo(0);
  });
  it('the door swings out behind the clock', () => {
    const closed = doorMatrix(0, 0), open = doorMatrix(0, DOOR.open);
    // the free edge of the door (door space x = -2) ends further back and to the side
    const edge = (m: typeof closed): [number, number] => [m.elements[0] * -2 + m.elements[12], m.elements[2] * -2 + m.elements[14]];
    expect(edge(closed)[0]).toBeCloseTo(-1);
    expect(edge(open)[1]).toBeLessThan(DOOR.z - 1.5);
    expect(edge(open)[0]).toBeGreaterThan(1.2);
  });
});

describe('model to world, without WebGL', () => {
  it('a plain model: the drawer is shut, the door shut, nothing on the tray', () => {
    const w = new ClockWorld('past', null, false);
    w.apply(model('past'));
    expect(w.v.drawer).toBe(0); expect(w.v.door).toBe(0); expect(w.v.flap).toBe(0); expect(w.v.tilt).toBe(0);
    same(w.v.hour, handAngles(9, 45).hour);
    same(w.v.minute, handAngles(9, 45).minute);
    w.dispose();
  });
  it('every flag of the model lands in the world', () => {
    const w = new ClockWorld('present', null, false);
    w.apply(everything('present'));
    expect(w.v).toMatchObject({ drawer: 1, door: 1, flap: 1, tilt: 1, item: 1, key: 1 });
    expect(w.clock.rotation.x).toBeCloseTo(-Math.PI / 2);
    expect(w.clock.position.y).toBeCloseTo(0.95);
    expect(w.pickCtx()).toMatchObject({ backOpen: true, tilted: true, drawerOpen: true, bFlap: 'open', doorAngle: DOOR.open, drawerOff: DRAWER.travel });
    w.dispose();
  });
  it('the preview shows at once and does not animate; the real hands animate the short way', () => {
    const tw = new Tweens();
    const w = new ClockWorld('present', { tweens: tw, invalidate: () => {}, dur: (ms) => ms }, false);
    w.apply(model('present', { hands: { h: 11, m: 55 } }));
    const h0 = w.v.minute;
    w.apply(model('present', { hands: { h: 11, m: 55 }, preview: { h: 4, m: 10 } }));
    same(w.v.minute, handAngles(4, 10).minute);
    expect(tw.active).toBe(0);
    w.apply(model('present', { hands: { h: 11, m: 55 } }));
    same(w.v.minute, h0);
    // the other time sets 12:05: the minute hand goes forward 10 minutes (60 degrees), not back 50
    w.apply(model('present', { hands: { h: 12, m: 5 } }));
    expect(tw.active).toBeGreaterThan(0);
    tw.step(performance.now() + 700);
    same(w.v.minute, handAngles(12, 5).minute);
    w.dispose();
  });
  it('the door opens in 450 ms and the flap springs with an overshoot', () => {
    const tw = new Tweens();
    const w = new ClockWorld('present', { tweens: tw, invalidate: () => {}, dur: (ms) => ms }, false);
    w.apply(model('present'));
    w.apply(model('present', { backOpen: true, bFlap: 'open' }));
    const t0 = performance.now();
    tw.step(t0 + 100);
    expect(w.v.door).toBeGreaterThan(0);
    expect(w.v.door).toBeLessThan(1);
    let over = false;
    for (let t = 0; t <= 700; t += 25) { tw.step(t0 + t); if (w.v.flap > 1.0001) over = true; }
    expect(over).toBe(true);
    expect(w.v.door).toBe(1);
    expect(w.v.flap).toBeCloseTo(1);
    w.dispose();
  });
  it('reduced motion: every tween takes 0 ms', () => {
    const tw = new Tweens();
    const w = new ClockWorld('present', { tweens: tw, invalidate: () => {}, dur: () => 0 }, false);
    w.apply(model('present'));
    w.apply(everything('present'));
    expect(tw.active).toBe(0);
    expect(w.v).toMatchObject({ drawer: 1, door: 1, flap: 1, tilt: 1 });
    w.dispose();
  });
  it('the last drawn hands are remembered for the next mount', () => {
    forgetHands();
    const w = new ClockWorld('past', null, false);
    w.apply(model('past', { hands: { h: 4, m: 10 } }));
    expect(recallHands('past')).toEqual({ h: 4, m: 10 });
    forgetHands();
    expect(recallHands('past')).toBeNull();
    w.dispose();
  });
});

describe('budget (docs/PLAN.md 5.2: 70 draw calls, 20 000 triangles)', () => {
  for (const side of ['past', 'present'] as const) {
    it(`${side}: everything visible at once stays inside it`, () => {
      const w = new ClockWorld(side, null, false);
      w.apply(everything(side), false);
      expect(w.drawCalls()).toBeLessThanOrEqual(70);
      expect(w.triangles()).toBeLessThanOrEqual(20000);
      w.dispose();
    });
  }
  it('the flap hinges at the front edge of the cavity floor', () => { expect(FLAP.hingeZ).toBe(0.25); });
});

describe('camera', () => {
  it('the default distance grows for a narrow canvas and never passes the limit', () => {
    expect(defaultDistance(0.8)).toBe(11.5);
    expect(defaultDistance(0.5)).toBeGreaterThan(11.5);
    expect(defaultDistance(0.1)).toBeLessThanOrEqual(15);
  });
  it('set() applies every clamp; pan stays inside the box', () => {
    const r = new CameraRig();
    r.resize(360, 480);
    r.set({ polar: 0.1, distance: 100, target: [9, 9, 9] });
    expect(r.pol).toBeCloseTo(35 * DEG);
    expect(r.dist).toBe(15);
    expect(r.target.toArray()).toEqual([1.6, 5.4, 1]);
    r.set({ polar: 3, distance: 0.1, target: [-9, -9, -9] });
    expect(r.pol).toBeCloseTo(100 * DEG);
    expect(r.dist).toBe(2.2);
    expect(r.target.toArray()).toEqual([-1.6, 0, -1]);
    r.set({ azimuth: FRONT.azimuth, polar: FRONT.polar, distance: 11.5, target: [0, 2.6, 0] });
    r.pan(5000, 5000);
    expect(Math.abs(r.target.x)).toBeLessThanOrEqual(1.6 + 1e-9);
    expect(r.target.y).toBeGreaterThanOrEqual(0);
  });
});
