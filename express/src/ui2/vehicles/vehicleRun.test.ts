import { describe, expect, it } from 'vitest';
import type { Net } from '../../shared/types2';
import { pointAt } from '../../engine/path';
import { fixturePath, fixtureRailPath, fixtureRoadPath, fixtureTransferPath, fixtureTransferPathBack } from './vehicleFixtures';
import {
  advanceVehicleRun, cancelVehicleRun, createVehicleRun, fillSprite, newSprite, SWAP_MS, vehicleFade,
  type VehicleAudio, type VehicleRun,
} from './vehicleRun';
import { headsWest } from './VehicleLayer';

interface Fake extends VehicleAudio {
  log: { what: string; net: Net | null }[];
  liveChuff: Set<number>;
  liveHum: Set<number>;
  sfx: string[];
}

function fakeAudio(getNet: () => Net): Fake {
  let seq = 0;
  const f: Fake = {
    log: [], liveChuff: new Set(), liveHum: new Set(), sfx: [],
    chuff: {
      start: () => { const id = ++seq; f.liveChuff.add(id); f.log.push({ what: 'chuff.start', net: getNet() }); return id; },
      setSpeed: (id) => { f.log.push({ what: 'chuff.setSpeed', net: getNet() }); if (!f.liveChuff.has(id)) throw new Error('chuff speed on a stopped voice'); },
      stop: (id) => { f.liveChuff.delete(id); f.log.push({ what: 'chuff.stop', net: getNet() }); },
    },
    hum: {
      start: () => { const id = ++seq; f.liveHum.add(id); f.log.push({ what: 'hum.start', net: getNet() }); return id; },
      setSpeed: (id) => { f.log.push({ what: 'hum.setSpeed', net: getNet() }); if (!f.liveHum.has(id)) throw new Error('hum speed on a stopped voice'); },
      stop: (id) => { f.liveHum.delete(id); f.log.push({ what: 'hum.stop', net: getNet() }); },
    },
    playSfx: (name) => { f.sfx.push(name); f.log.push({ what: `sfx.${name}`, net: getNet() }); },
  };
  return f;
}

interface Result { v: VehicleRun; a: Fake; arriveMs: number; totalMs: number; holdMs: number; swaps: { dist: number; net: Net; atMs: number }[]; steps: number }

function ride(vpFn: () => ReturnType<typeof fixtureTransferPath>, o: { mini?: boolean; fast?: boolean; targetMs?: number; dt?: number } = {}): Result {
  const vp = vpFn();
  const holder: { v: VehicleRun | null } = { v: null };
  const a = fakeAudio(() => (holder.v as VehicleRun).net);
  const v = createVehicleRun(1, vp, { far: false, mini: !!o.mini, fast: o.fast, targetMs: o.targetMs });
  holder.v = v;
  const dt = o.dt ?? 8;
  let t = 0, arriveMs = -1, holdMs = 0, steps = 0;
  const swaps: Result['swaps'] = [];
  for (; steps < 100000; steps++) {
    const hadHold = v.swapMs > 0;
    const s = advanceVehicleRun(v, dt, a);
    t += dt;
    if (hadHold || v.swapMs > 0) holdMs += dt;
    if (s.swapped) swaps.push({ dist: v.run.dist, net: s.swapped, atMs: t });
    if (s.arrived && arriveMs < 0) arriveMs = t;
    if (s.done) break;
  }
  return { v, a, arriveMs, totalMs: t, holdMs, swaps, steps };
}

describe('vehicle run on the fixture paths', () => {
  it('fixtures are continuous and carry the transfer at the middle of the station segment', () => {
    for (const f of [fixtureTransferPath, fixtureTransferPathBack, fixtureRailPath, fixtureRoadPath]) {
      const { path } = f();
      for (let i = 1; i < path.segs.length; i++) {
        expect(Math.hypot(path.segs[i].x0 - path.segs[i - 1].x1, path.segs[i].y0 - path.segs[i - 1].y1)).toBeLessThan(0.001);
      }
      expect(path.length).toBeCloseTo(path.segs.reduce((n, s) => n + s.len, 0), 6);
    }
    const t = fixtureTransferPath();
    expect(t.switches).toHaveLength(1);
    expect(t.switches[0].from).toBe('rail');
    expect(t.switches[0].to).toBe('road');
    expect(t.path.stops.some((s) => Math.abs(s.at - t.switches[0].at) < 1e-6)).toBe(true);
    // the switch is in the middle of the arc on cell 47 (lead-in 45 + arc 25pi + half arc)
    expect(t.switches[0].at).toBeCloseTo(45 + 25 * Math.PI + (25 * Math.PI) / 2, 6);
    expect(t.cellAt.map((c) => c.cell)).toEqual([46, 47, 40, 41]);
    const p = pointAt(t.path, t.switches[0].at);
    expect(Math.hypot(p.x - 535.36, p.y - 635.36)).toBeLessThan(0.1); // the arc W to N on cell 47 runs around the corner (500, 600)
  });

  it('the net flips exactly at the switch distance, once, and not before', () => {
    const r = ride(fixtureTransferPath);
    expect(r.swaps).toHaveLength(1);
    expect(r.swaps[0].net).toBe('road');
    expect(r.swaps[0].dist).toBeCloseTo(r.v.vp.switches[0].at, 3);
    expect(r.v.net).toBe('road');
    const back = ride(fixtureTransferPathBack);
    expect(back.swaps).toHaveLength(1);
    expect(back.swaps[0].net).toBe('rail');
    expect(back.swaps[0].dist).toBeCloseTo(back.v.vp.switches[0].at, 3);
    // a run without a switch never flips
    expect(ride(fixtureRailPath).swaps).toHaveLength(0);
    expect(ride(fixtureRoadPath).v.net).toBe('road');
  });

  it('the vehicle stands still during the hold and the hold lasts SWAP_MS (to the frame)', () => {
    const r = ride(fixtureTransferPath);
    expect(r.holdMs).toBeGreaterThanOrEqual(SWAP_MS - 1);
    expect(r.holdMs).toBeLessThanOrEqual(SWAP_MS + 16);
    // measure the distance during a hold directly
    const holder: { v: VehicleRun | null } = { v: null };
    const a = fakeAudio(() => (holder.v as VehicleRun).net);
    const v = createVehicleRun(2, fixtureTransferPath(), { far: false, mini: false });
    holder.v = v;
    let heldAt: number | null = null;
    for (let i = 0; i < 5000; i++) {
      advanceVehicleRun(v, 8, a);
      if (v.swapMs > 0) {
        if (heldAt === null) heldAt = v.run.dist;
        expect(v.run.dist).toBe(heldAt);
        expect(vehicleFade(v)).toBeLessThanOrEqual(1);
      } else if (heldAt !== null) break;
    }
    expect(heldAt).not.toBeNull();
  });

  it('the sprite fades out to 0 at the middle of the hold and back in', () => {
    const holder: { v: VehicleRun | null } = { v: null };
    const a = fakeAudio(() => (holder.v as VehicleRun).net);
    const v = createVehicleRun(3, fixtureTransferPath(), { far: false, mini: false });
    holder.v = v;
    const fades: number[] = [];
    for (let i = 0; i < 5000; i++) {
      advanceVehicleRun(v, 8, a);
      if (v.swapMs > 0) fades.push(vehicleFade(v));
    }
    expect(Math.min(...fades)).toBeLessThan(0.05);
    expect(fades[0]).toBeGreaterThan(0.9);
    expect(fades[fades.length - 1]).toBeGreaterThan(0.9);
  });

  it('under mini or fast the hold is 0 and the net still changes at the switch', () => {
    for (const o of [{ mini: true }, { fast: true }]) {
      const r = ride(fixtureTransferPath, o);
      expect(r.holdMs).toBe(0);
      expect(r.swaps).toHaveLength(1);
      expect(r.swaps[0].dist).toBeCloseTo(r.v.vp.switches[0].at, 3);
      expect(r.v.net).toBe('road');
    }
  });

  it('chuff setSpeed is called only on rail and hum setSpeed only on road; voices swap at the hold', () => {
    const r = ride(fixtureTransferPath);
    for (const e of r.a.log) {
      if (e.what === 'chuff.setSpeed') expect(e.net, 'chuff on road').toBe('rail');
      if (e.what === 'hum.setSpeed') expect(e.net, 'hum on rail').toBe('road');
    }
    const whats = r.a.log.map((e) => e.what);
    expect(whats.filter((w) => w === 'chuff.setSpeed').length).toBeGreaterThan(5);
    expect(whats.filter((w) => w === 'hum.setSpeed').length).toBeGreaterThan(5);
    expect(whats.indexOf('chuff.start')).toBeLessThan(whats.indexOf('chuff.stop'));
    expect(whats.indexOf('chuff.stop')).toBeLessThan(whats.indexOf('hum.start'));
    // no voice survives the run
    expect(r.a.liveChuff.size).toBe(0);
    expect(r.a.liveHum.size).toBe(0);
    // a rail-only run never touches the hum, a road-only run never the chuff
    expect(ride(fixtureRailPath).a.log.some((e) => e.what.startsWith('hum'))).toBe(false);
    expect(ride(fixtureRoadPath).a.log.some((e) => e.what.startsWith('chuff'))).toBe(false);
  });

  it('exactly one arrival sound of the right kind, fired on the arrival event', () => {
    const cases: [() => ReturnType<typeof fixtureRailPath>, string][] = [
      [fixtureRailPath, 'whistle'], [fixtureRoadPath, 'horn'], [fixtureTransferPath, 'horn'], [fixtureTransferPathBack, 'whistle'],
    ];
    for (const [f, want] of cases) {
      const r = ride(f);
      expect(r.a.sfx, want).toEqual([want]);
    }
    // the sound is fired in the very step that reports `arrived`, not before
    const holder: { v: VehicleRun | null } = { v: null };
    const a = fakeAudio(() => (holder.v as VehicleRun).net);
    const v = createVehicleRun(4, fixtureRailPath(), { far: false, mini: false });
    holder.v = v;
    for (let i = 0; i < 5000; i++) {
      const s = advanceVehicleRun(v, 8, a);
      if (s.arrived) { expect(a.sfx).toEqual(['whistle']); break; }
      expect(a.sfx).toEqual([]);
    }
  });

  it('a far run forwards far to the voices and the arrival sound', () => {
    const farSeen: (boolean | undefined)[] = [];
    const v = createVehicleRun(5, fixtureRoadPath(), { far: true, mini: false });
    const a: VehicleAudio = {
      chuff: { start: (o) => { farSeen.push(o?.far); return 1; }, setSpeed: () => undefined, stop: () => undefined },
      hum: { start: (o) => { farSeen.push(o?.far); return 1; }, setSpeed: () => undefined, stop: () => undefined },
      playSfx: (_n, o) => { farSeen.push(o?.far); },
    };
    for (let i = 0; i < 5000; i++) if (advanceVehicleRun(v, 8, a).done) break;
    expect(farSeen.length).toBeGreaterThanOrEqual(2);
    expect(farSeen.every((x) => x === true)).toBe(true);
  });

  it('targetMs is met within 15% (start to the arrival event)', () => {
    for (const f of [fixtureTransferPath, fixtureRailPath, fixtureRoadPath, fixtureTransferPathBack]) {
      for (const target of [2500, 4000, 6000]) {
        const r = ride(f, { targetMs: target, dt: 8 });
        expect(Math.abs(r.arriveMs - target) / target, `${target} ${r.arriveMs}`).toBeLessThan(0.15);
      }
    }
  });

  it('without targetMs the cruise speed is v1\'s and a run still arrives', () => {
    const r = ride(fixtureTransferPath);
    expect(r.arriveMs).toBeGreaterThan(2000);
    expect(r.arriveMs).toBeLessThan(9000);
  });

  it('cancel stops the voice at once and the run never sounds again', () => {
    const holder: { v: VehicleRun | null } = { v: null };
    const a = fakeAudio(() => (holder.v as VehicleRun).net);
    const v = createVehicleRun(7, fixtureRailPath(), { far: false, mini: false });
    holder.v = v;
    for (let i = 0; i < 200; i++) advanceVehicleRun(v, 8, a);
    expect(a.liveChuff.size).toBe(1);
    cancelVehicleRun(v, a);
    expect(a.liveChuff.size).toBe(0);
    const n = a.log.length;
    advanceVehicleRun(v, 500, a);
    expect(a.log.length).toBe(n);
  });
});

describe('fillSprite', () => {
  it('follows the run, trails a carriage on rail and none on road, and reuses the object', () => {
    const holder: { v: VehicleRun | null } = { v: null };
    const a = fakeAudio(() => (holder.v as VehicleRun).net);
    const v = createVehicleRun(8, fixtureTransferPath(), { far: false, mini: false });
    holder.v = v;
    const sp = newSprite('a', 'rail');
    for (let i = 0; i < 600; i++) advanceVehicleRun(v, 8, a);
    const ref = sp;
    fillSprite(v, sp);
    expect(sp).toBe(ref);
    const p = pointAt(v.vp.path, v.run.dist);
    expect(sp.x).toBeCloseTo(p.x, 4);
    expect(sp.y).toBeCloseTo(p.y, 4);
    expect(sp.net).toBe(v.net);
    if (v.net === 'rail') expect(sp.carriage).not.toBeNull();
    for (let i = 0; i < 5000; i++) advanceVehicleRun(v, 8, a);
    fillSprite(v, sp);
    expect(sp.net).toBe('road');
    expect(sp.carriage).toBeNull();
  });
  it('headsWest tells the bus when to mirror', () => {
    expect(headsWest(0)).toBe(false);
    expect(headsWest(90)).toBe(false);
    expect(headsWest(180)).toBe(true);
    expect(headsWest(-135)).toBe(true);
    expect(headsWest(-90)).toBe(false);
  });
});
