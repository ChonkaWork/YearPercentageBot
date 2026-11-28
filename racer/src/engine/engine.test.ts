import { describe, expect, it } from 'vitest';
import { botInput } from '../ai';
import { CAR_LEN, COUNTDOWN_MS, DT, FIELD_SIZE, FINAL_DASH_MS, LANE_X, SEG_LEN, WALL_X } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import { makeEntries, makeTestTrackDef } from '../shared/testkit';
import { buildTrack } from '../shared/track';
import { CarFlag, CarKind, type InputFrame, type OrbDef, type RaceEventType, type RaceState, type SectionDef, type TrackDef } from '../shared/types';
import {
  adoptCars,
  createRace,
  dropCar,
  finalDashLeftMs,
  finalRows,
  forceFinish,
  isRaceOver,
  placeOrbs,
  setRemoteCar,
  stepRace,
} from './index';

const GO_TICK = COUNTDOWN_MS / 1000 * 60;
const TICK_MS = 1000 / 60;
const LOCAL = 7;

const GAS: InputFrame = { steer: 0, throttle: 1, brake: 0, boost: false };
const COAST: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
const BOOST: InputFrame = { steer: 0, throttle: 1, brake: 0, boost: true };

interface Opts {
  mode?: 'solo' | 'coop';
  laps?: number;
  def?: TrackDef;
  car?: 'ember' | 'halcyon';
  isolate?: boolean; // AI become parked Remote cars far behind the grid
}

function withTrack(race: RaceState, def: TrackDef): void {
  race.trackDef = def;
  race.track = buildTrack(def);
  race.orbs = placeOrbs(race.track);
  race.orbTaken = new Uint8Array(race.orbs.length);
}

function mk(o: Opts = {}): RaceState {
  const mode = o.mode ?? 'solo';
  const entries = makeEntries(mode);
  entries[LOCAL].carId = o.car ?? 'ember';
  const race = createRace({ trackId: 'saltglass-1', seed: 7, mode, localSlot: LOCAL, entries, laps: o.laps ?? 3 });
  if (o.def) withTrack(race, o.def);
  if (o.isolate !== false) {
    for (let i = 0; i < FIELD_SIZE; i++) {
      const c = race.cars[i];
      if (i === LOCAL || c.isPartner) continue;
      c.kind = CarKind.Remote;
      c.owned = false;
      setRemoteCar(race, i, -100000 - i * 50, 0, 0, 0, 0);
    }
  }
  return race;
}

/** Jump to GO so the next step is the first racing tick. */
function go(race: RaceState): void {
  race.tick = GO_TICK;
}

/** Past the 3 s start-grid grace, where bumps cost glow meter. */
function pastGrace(race: RaceState): void {
  race.tick = GO_TICK + 200;
}

function me(race: RaceState) {
  return race.cars[LOCAL];
}

function drain(race: RaceState): { type: RaceEventType; slot: number; value: number }[] {
  const out: { type: RaceEventType; slot: number; value: number }[] = [];
  race.events.drain((e) => out.push({ type: e.type, slot: e.slot, value: e.value }));
  return out;
}

const straightDef = makeTestTrackDef([{ len: 3000, curve: 0, dy: 0 }]);
function curveDef(curve: number): TrackDef {
  const secs: SectionDef[] = [
    { len: 100, curve: 0, dy: 0 },
    { len: 200, curve, dy: 0 },
    { len: 200, curve: 0, dy: 0 },
  ];
  return makeTestTrackDef(secs);
}

describe('createRace and clock', () => {
  it('builds the grid, orbs and countdown state', () => {
    const race = mk({ isolate: false });
    expect(race.phase).toBe('countdown');
    expect(race.timeMs).toBe(-COUNTDOWN_MS);
    expect(race.cars).toHaveLength(FIELD_SIZE);
    expect(race.cars[0].s).toBe(-8);
    expect(race.cars[7].s).toBe(-64);
    expect(race.cars[0].x).toBe(-0.4);
    expect(race.cars[1].x).toBe(0.4);
    expect(race.cars.every((c) => c.meter === 25 && c.lap === 1 && c.finishMs === -1 && c.bestLapMs === -1)).toBe(true);
    expect(race.orbTaken.length).toBe(race.orbs.length);
    expect(race.orbsPerLap).toBe(race.orbs.filter((o) => o.kind === 0).length);
    expect(race.laps).toBe(3);
  });

  it('emits countdown events, GO at tick 240, and does not move cars before GO', () => {
    const race = mk({ isolate: false });
    const seen: string[] = [];
    for (let i = 0; i < 245; i++) {
      stepRace(race, GAS);
      for (const e of drain(race)) seen.push(`${e.type}:${e.value}@${race.tick - 1}`);
      if (race.tick <= GO_TICK) expect(me(race).s).toBe(-64);
    }
    expect(seen).toEqual(['countdown:3@60', 'countdown:2@120', 'countdown:1@180', 'go:0@240']);
    expect(race.phase).toBe('racing');
    expect(me(race).s).toBeGreaterThan(-64);
    expect(race.timeMs).toBeCloseTo((244 - 240) * TICK_MS, 6);
  });
});

describe('human physics', () => {
  it('reaches 95% of top speed in the time the formula implies', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    let ticks = 0;
    while (c.v < 0.95 * 64 && ticks < 5000) {
      stepRace(race, GAS);
      ticks++;
    }
    // dv/dt = a (1 - (v/V)^2)  =>  v = V tanh(a t / V)
    const expected = (Math.atanh(0.95) * 64) / 11 / DT;
    expect(ticks).toBeGreaterThan(expected * 0.98);
    expect(ticks).toBeLessThan(expected * 1.02);
  });

  it('boost spends a cell, lasts 120 ticks and cannot fire below 25', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.meter = 24.9;
    stepRace(race, BOOST);
    expect(c.boostT).toBe(0);
    expect(drain(race).filter((e) => e.type === 'boost')).toHaveLength(0);

    c.meter = 25;
    stepRace(race, BOOST);
    expect(c.meter).toBe(0);
    expect(c.flags & CarFlag.Boosting).toBeTruthy();
    expect(drain(race).filter((e) => e.type === 'boost')).toHaveLength(1);
    let n = 1;
    let ended = false;
    while (!ended && n < 400) {
      stepRace(race, BOOST); // held, but meter is empty so it does not chain
      n++;
      ended = drain(race).some((e) => e.type === 'boostEnd');
    }
    expect(n).toBe(120);
    expect(c.flags & CarFlag.Boosting).toBe(0);
    expect(c.boostT).toBe(0);
  });

  it('holding boost chains the next cell', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.meter = 50;
    for (let i = 0; i < 121; i++) stepRace(race, BOOST);
    expect(c.meter).toBe(0);
    expect(c.flags & CarFlag.Boosting).toBeTruthy();
    expect(drain(race).filter((e) => e.type === 'boost')).toHaveLength(2);
  });

  it('boost raises the speed ceiling and acceleration', () => {
    const a = mk({ def: straightDef });
    const b = mk({ def: straightDef });
    for (const r of [a, b]) {
      r.laps = 100;
      go(r);
      me(r).s = 0;
      me(r).v = 50;
      me(r).meter = 25;
    }
    for (let i = 0; i < 60; i++) {
      stepRace(a, GAS);
      stepRace(b, BOOST);
    }
    expect(me(b).v).toBeGreaterThan(me(a).v + 5);
    expect(me(b).v).toBeLessThanOrEqual(64 * 1.2 * 1.05);
  });

  it('slows down off road above 24 m/s', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 1.5;
    c.v = 50;
    stepRace(race, COAST);
    expect(c.v).toBeCloseTo(50 - 5 * DT - 28 * DT, 9);
    expect(c.flags & CarFlag.Offroad).toBeTruthy();
    const road = mk({ def: straightDef });
    road.laps = 100;
    go(road);
    me(road).s = 0;
    me(road).x = 0;
    me(road).v = 50;
    stepRace(road, COAST);
    expect(me(road).v).toBeCloseTo(50 - 5 * DT, 9);
    // below 24 m/s no extra drag
    c.v = 20;
    stepRace(race, COAST);
    expect(c.v).toBeCloseTo(20 - 5 * DT, 9);
  });

  it('brake decelerates by 30 m/s^2', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    me(race).s = 0;
    me(race).v = 40;
    stepRace(race, { steer: 0, throttle: 0, brake: 1, boost: false });
    expect(me(race).v).toBeCloseTo(40 - 30 * DT, 9);
    expect(me(race).flags & CarFlag.Braking).toBeTruthy();
  });

  it('centrifugal force drifts against the curve direction with the documented magnitude', () => {
    for (const sign of [1, -1]) {
      const race = mk({ def: curveDef(4 * sign) });
      race.laps = 100;
      go(race);
      const c = me(race);
      c.s = 200 * SEG_LEN; // middle of the curve section, multiplier 1
      c.x = 0;
      c.v = 64;
      stepRace(race, GAS);
      const vr = c.v / 75;
      expect(c.x).toBeCloseTo(-sign * 4 * vr * vr * 0.36 * DT, 9);
      // about 1.05 per second at 64 m/s, curve 4
      expect(Math.abs(c.x) / DT).toBeGreaterThan(1.0);
      expect(Math.abs(c.x) / DT).toBeLessThan(1.1);
    }
  });

  it('steering moves x at the documented rate and never exceeds the wall', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    stepRace(race, { steer: 1, throttle: 1, brake: 0, boost: false });
    expect(c.x).toBeCloseTo(1.7 * 1.0 * DT, 6);
    c.x = 2.19;
    c.v = 50;
    stepRace(race, { steer: 1, throttle: 1, brake: 0, boost: false });
    expect(c.x).toBe(WALL_X);
    const after = c.v;
    expect(after).toBeLessThan(50);
    c.x = -2.19;
    c.v = 50;
    stepRace(race, { steer: -1, throttle: 1, brake: 0, boost: false });
    expect(c.x).toBe(-WALL_X);
  });
});

describe('orbs and prism', () => {
  it('placeOrbs is deterministic and follows the layout rules', () => {
    const track = buildTrack(makeTestTrackDef());
    const a = placeOrbs(track);
    const b = placeOrbs(track);
    expect(a).toEqual(b);
    const orbs = a.filter((o) => o.kind === 0);
    const prisms = a.filter((o) => o.kind === 1);
    expect(prisms).toHaveLength(1);
    expect(orbs.length % 5).toBe(0);
    expect(orbs.length).toBeGreaterThan(0);
    for (const o of orbs) expect(o.s).toBeLessThan((track.segCount - 30) * SEG_LEN);
    const p = prisms[0];
    expect(p.s).toBe(track.maxCurveSeg * SEG_LEN);
    expect(Math.abs(p.x)).toBe(0.85);
    expect(Math.sign(p.x)).toBe(-Math.sign(track.curve[track.maxCurveSeg]));
    for (let i = 1; i < a.length; i++) expect(a[i].s).toBeGreaterThanOrEqual(a[i - 1].s);
  });

  it('puts lines on the inside lane of strong curves', () => {
    const track = buildTrack(makeTestTrackDef([{ len: 300, curve: 5, dy: 0 }, { len: 300, curve: -5, dy: 0 }]));
    const orbs = placeOrbs(track).filter((o) => o.kind === 0);
    const first = orbs.find((o) => o.s === 40 * SEG_LEN + 3 * SEG_LEN * 2)!;
    expect(first.x).toBe(LANE_X[2]);
    const last = orbs[orbs.length - 1];
    expect(last.x).toBe(LANE_X[0]);
  });

  it('picks up every orb in a swept test at 99 m/s without tunnelling', () => {
    const race = mk({ car: 'halcyon' });
    go(race);
    const c = me(race);
    for (let i = 0; i < race.orbs.length; i++) {
      race.orbTaken.fill(0);
      c.s = race.orbs[i].s - 0.5;
      c.x = race.orbs[i].x;
      c.v = 99;
      c.boostT = 2;
      c.meter = 0;
      stepRace(race, BOOST);
      expect(race.orbTaken[i]).toBe(1);
      expect(c.v).toBeGreaterThan(95);
    }
  });

  it('awards +6 per orb, counts them, caps the meter and respawns per lap', () => {
    const race = mk();
    go(race);
    const c = me(race);
    const i = race.orbs.findIndex((o) => o.kind === 0);
    const o = race.orbs[i];
    c.s = o.s - 0.2;
    c.x = o.x;
    c.v = 40;
    c.meter = 10;
    stepRace(race, GAS);
    expect(c.orbs).toBe(1);
    expect(c.meter).toBeCloseTo(16, 6);
    expect(drain(race).some((e) => e.type === 'orb')).toBe(true);
    // not collected twice in the same lap
    c.s = o.s - 0.2;
    c.x = o.x;
    stepRace(race, GAS);
    expect(c.orbs).toBe(1);
    // cap at 100 but still counted
    race.orbTaken.fill(0);
    c.s = o.s - 0.2;
    c.x = o.x;
    c.meter = 99;
    stepRace(race, GAS);
    expect(c.meter).toBe(100);
    expect(c.orbs).toBe(2);
    // next lap: cross the seam, flags reset, orb is available again
    c.s = race.track.length - 1;
    c.x = 0;
    c.v = 40;
    for (let k = 0; k < 40; k++) stepRace(race, GAS);
    expect(c.lap).toBe(2);
    expect(race.orbTaken.every((t) => t === 0)).toBe(true);
    c.s = race.track.length + o.s - 0.2;
    c.x = o.x;
    stepRace(race, GAS);
    expect(c.orbs).toBe(3);
  });

  it('cannot pick up orbs off road', () => {
    const race = mk();
    race.orbs = [{ s: 100, x: 1.2, kind: 0 }, { s: 200, x: 1.0, kind: 0 }];
    race.orbTaken = new Uint8Array(2);
    go(race);
    const c = me(race);
    c.s = 99.9;
    c.x = 1.2;
    c.v = 40;
    stepRace(race, COAST);
    expect(c.orbs).toBe(0);
    c.s = 199.9;
    c.x = 1.0;
    stepRace(race, COAST);
    expect(c.orbs).toBe(1);
  });

  it('prism gives +50 and does not count as an orb', () => {
    const race = mk();
    race.orbs = [{ s: 100, x: 0.85, kind: 1 }];
    race.orbTaken = new Uint8Array(1);
    go(race);
    const c = me(race);
    c.s = 99.9;
    c.x = 0.85;
    c.v = 40;
    c.meter = 30;
    stepRace(race, GAS);
    expect(c.meter).toBeCloseTo(80, 6);
    expect(c.orbs).toBe(0);
    expect(drain(race).some((e) => e.type === 'prism')).toBe(true);
  });
});

describe('drafting, passes, Glow Link', () => {
  function park(race: RaceState, slot: number, s: number, x: number, v = 0, flags = 0): void {
    setRemoteCar(race, slot, s, x, v, flags, 0);
    setRemoteCar(race, slot, s, x, v, flags, 0); // twice, so ps == s like a stationary car under steady updates
  }

  it('drafts behind another car and boosts the speed ceiling', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 10;
    park(race, 0, 20, 0.1, 50);
    stepRace(race, GAS);
    expect(c.flags & CarFlag.Drafting).toBeTruthy();
    expect(c.meter).toBeCloseTo(10 + 9 * DT, 9);
    expect(drain(race).some((e) => e.type === 'draft' && e.value === 0)).toBe(true);
    // top speed +3%: at the plain ceiling the car keeps accelerating
    c.v = 64.5;
    park(race, 0, c.s + 20, 0.1, 50);
    stepRace(race, GAS);
    expect(c.v).toBeGreaterThan(64.5);
  });

  it('partner draft counts double and the other conditions are enforced', () => {
    const race = mk({ mode: 'coop', def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 10;
    park(race, 6, 20, 0, 50);
    stepRace(race, GAS);
    expect(c.meter).toBeCloseTo(10 + 18 * DT, 9);
    expect(drain(race).some((e) => e.type === 'draft' && e.value === 1)).toBe(true);
    for (const [ds, dx, v] of [[4, 0, 50], [50, 0, 50], [20, 0.3, 50], [20, 0, 34]] as const) {
      c.s = 0;
      c.x = 0;
      c.v = v;
      c.meter = 10;
      park(race, 6, ds, dx, 50);
      stepRace(race, GAS);
      expect(c.flags & CarFlag.Drafting).toBe(0);
    }
  });

  it('awards +5 for a clean pass', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 10;
    park(race, 0, 0.3, 0.35);
    stepRace(race, GAS);
    expect(c.meter).toBeCloseTo(15, 6);
    expect(drain(race).some((e) => e.type === 'pass' && e.slot === 0 && e.value === 1)).toBe(true);
  });

  it('suppresses the pass award for one second after a bump', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    pastGrace(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 40;
    park(race, 1, 3, 0, 5); // rear-end victim
    stepRace(race, GAS);
    expect(c.bumps).toBe(1);
    expect(c.meter).toBeCloseTo(35, 6);
    park(race, 1, -100000, 0, 0);
    c.v = 20;
    park(race, 0, c.s + 0.1, 0.35);
    stepRace(race, GAS);
    expect(c.meter).toBeCloseTo(35, 6);
    expect(drain(race).some((e) => e.type === 'pass' && e.value === 0)).toBe(true);
    // after more than 60 ticks it is clean again
    for (let i = 0; i < 70; i++) stepRace(race, COAST);
    c.v = 20;
    c.meter = 35;
    park(race, 0, c.s + 0.1, 0.35);
    stepRace(race, GAS);
    expect(c.meter).toBeCloseTo(40, 6);
  });

  it('reports a car passing us', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 0;
    park(race, 2, -0.3, 0.35, 60);
    setRemoteCar(race, 2, 0.5, 0.35, 60, 0, 0);
    stepRace(race, COAST);
    expect(drain(race).some((e) => e.type === 'passed' && e.slot === 2)).toBe(true);
  });

  it('Glow Link triggers on the rising edge of the partner boost, within 60 m, with a 5 s cooldown', () => {
    const race = mk({ mode: 'coop', def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 0;
    c.meter = 0;
    const partner = (s: number, boosting: boolean) => setRemoteCar(race, 6, s, 0.9, 0, boosting ? CarFlag.Boosting : 0, 0);
    partner(30, false);
    stepRace(race, COAST);
    expect(c.meter).toBe(0);
    partner(30, true);
    stepRace(race, COAST);
    expect(c.meter).toBe(10);
    expect(drain(race).some((e) => e.type === 'glowLink')).toBe(true);
    stepRace(race, COAST); // still boosting: no new edge
    expect(c.meter).toBe(10);
    partner(30, false);
    stepRace(race, COAST);
    partner(30, true); // new edge inside the cooldown
    stepRace(race, COAST);
    expect(c.meter).toBe(10);
    partner(30, false);
    for (let i = 0; i < 300; i++) stepRace(race, COAST);
    partner(30, true);
    stepRace(race, COAST);
    expect(c.meter).toBe(20);
    // too far away: no award
    partner(30, false);
    for (let i = 0; i < 300; i++) stepRace(race, COAST);
    partner(61, true);
    stepRace(race, COAST);
    expect(c.meter).toBe(20);
  });

  it('Glow Link never fires in solo races', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    me(race).s = 0;
    me(race).meter = 0;
    setRemoteCar(race, 0, 30, 0.9, 0, CarFlag.Boosting, 0);
    stepRace(race, COAST);
    expect(me(race).meter).toBe(0);
  });
});

describe('collisions', () => {
  it('rear-ending a Remote car slows and repositions only our car', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    pastGrace(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 30;
    setRemoteCar(race, 0, 3, 0.1, 20, 0, 0);
    stepRace(race, GAS);
    expect(c.v).toBeCloseTo(18, 6);
    expect(c.s).toBeCloseTo(3 - CAR_LEN, 6);
    expect(c.meter).toBe(25);
    expect(c.bumps).toBe(1);
    expect(c.flags & CarFlag.Bumped).toBeTruthy();
    expect(drain(race).some((e) => e.type === 'bump' && e.slot === LOCAL)).toBe(true);
    const other = race.cars[0];
    expect(other.s).toBe(3);
    expect(other.v).toBe(20);
  });

  it('start-grid grace: a human rear-ending an AI in the first 3 s loses no meter and slows softly', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 30;
    setRemoteCar(race, 0, 3, 0.1, 20, 0, 0);
    stepRace(race, GAS);
    expect(c.v).toBeCloseTo(19.4, 6);
    expect(c.s).toBeCloseTo(3 - CAR_LEN, 6);
    expect(c.meter).toBe(30);
    expect(race.cars[0].v).toBe(20);
    // the same bump after the grace window costs 5 meter again
    pastGrace(race);
    c.s = 0;
    c.v = 50;
    setRemoteCar(race, 0, 3, 0.1, 20, 0, 0);
    stepRace(race, GAS);
    expect(c.v).toBeCloseTo(18, 6);
    expect(c.meter).toBe(25);
  });

  it('bumping the partner costs no meter and uses 0.97', () => {
    const race = mk({ mode: 'coop', def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    c.meter = 30;
    setRemoteCar(race, 6, 3, 0, 20, 0, 0);
    stepRace(race, GAS);
    expect(c.v).toBeCloseTo(19.4, 6);
    expect(c.meter).toBe(30);
  });

  it('side contact pushes away by 0.06 and costs 3% speed', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 40;
    setRemoteCar(race, 0, 0.5, 0.1, 40, 0, 0);
    stepRace(race, COAST);
    expect(c.x).toBeCloseTo(-0.06, 6);
    expect(c.v).toBeCloseTo((40 - 5 * DT) * 0.97, 6);
    expect(c.bumps).toBe(0);
  });

  it('cars that are far apart laterally or longitudinally do not interact', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 40;
    setRemoteCar(race, 0, 2, 0.3, 10, 0, 0);
    stepRace(race, GAS);
    expect(c.v).toBeGreaterThan(40);
    expect(c.bumps).toBe(0);
  });

  it('owned AI cars rear-end with 0.95, and a human rear-ending an owned AI pushes it by 1.5', () => {
    const race = mk({ def: straightDef, isolate: false });
    race.laps = 100;
    go(race);
    pastGrace(race);
    // slots 0 and 1 are owned AI; park the rest
    for (let i = 2; i < LOCAL; i++) {
      race.cars[i].s = race.cars[i].ps = -100000 - i * 50;
    }
    const a = race.cars[1];
    const b = race.cars[0];
    a.s = 100;
    a.v = 50;
    a.x = 0;
    b.s = 102;
    b.v = 40;
    b.x = 0;
    const h = me(race);
    h.s = h.ps = -50000;
    stepRace(race, GAS);
    expect(a.s).toBeCloseTo(b.s - CAR_LEN, 6);
    expect(a.v).toBeCloseTo(0.95 * b.v, 6);

    // human behind an AI
    const v0 = b.v;
    h.s = b.s - 3;
    h.x = b.x;
    h.v = 55;
    a.s = -90000;
    stepRace(race, GAS);
    expect(h.bumps).toBe(1);
    expect(h.v).toBeLessThan(55);
    expect(b.v).toBeGreaterThan(v0); // AI accelerates anyway; +1.5 is on top
  });

  it('dropped cars neither collide nor draft and are ranked last', () => {
    const race = mk({ def: straightDef });
    race.laps = 100;
    go(race);
    const c = me(race);
    c.s = 0;
    c.x = 0;
    c.v = 50;
    setRemoteCar(race, 0, 3, 0, 20, 0, 0);
    dropCar(race, 0);
    expect(race.cars[0].v).toBe(0);
    expect(race.cars[0].flags & CarFlag.Lost).toBeTruthy();
    stepRace(race, GAS);
    expect(c.bumps).toBe(0);
    // remote writes to a dropped car are ignored
    setRemoteCar(race, 0, 999, 0, 99, 0, 0);
    expect(race.cars[0].s).toBe(3);
    expect(race.order[FIELD_SIZE - 1]).toBe(0);
    expect(finalRows(race)[FIELD_SIZE - 1].slot).toBe(0);
  });
});

describe('laps and finish', () => {
  it('counts laps, interpolates lap times and tracks bestLapMs', () => {
    const race = mk({ def: straightDef, laps: 3 });
    go(race);
    const c = me(race);
    const len = race.track.length;
    c.s = len - 0.5;
    c.x = 0;
    c.v = 60;
    c.meter = 0;
    stepRace(race, GAS);
    expect(c.lap).toBe(2);
    const t1 = c.lapStartMs;
    expect(t1).toBeGreaterThan(0 - 1e-9);
    expect(t1).toBeCloseTo(0 + (0.5 / (c.s - c.ps)) * TICK_MS, 3);
    expect(c.bestLapMs).toBeCloseTo(t1, 6);
    const ev = drain(race);
    expect(ev.some((e) => e.type === 'lap' && e.value === 2)).toBe(true);
    expect(ev.some((e) => e.type === 'finalLap')).toBe(false);

    for (let i = 0; i < 100; i++) stepRace(race, GAS);
    c.s = 2 * len - 0.5;
    stepRace(race, GAS);
    expect(c.lap).toBe(3);
    const t2 = c.lapStartMs - t1;
    expect(c.bestLapMs).toBeCloseTo(Math.min(t1, t2), 6);
    const ev2 = drain(race);
    expect(ev2.some((e) => e.type === 'finalLap')).toBe(true);
  });

  it('detects the finish with a time interpolated inside the tick', () => {
    const race = mk({ def: straightDef, laps: 1 });
    go(race);
    const c = me(race);
    const total = race.track.length;
    c.s = total - 0.5;
    c.x = 0;
    c.v = 60;
    stepRace(race, GAS);
    expect(c.flags & CarFlag.Finished).toBeTruthy();
    expect(c.lap).toBe(1);
    const step = c.s - c.ps;
    const f = 0.5 / step;
    expect(c.finishMs).toBeCloseTo(0 + f * TICK_MS, 6);
    expect(race.firstHumanFinishMs).toBe(c.finishMs);
    expect(drain(race).some((e) => e.type === 'finish' && e.slot === LOCAL)).toBe(true);
    expect(c.place).toBe(1);
  });

  it('a finished human drives on autopilot at no more than 60% of top speed', () => {
    const race = mk({ def: straightDef, laps: 1 });
    go(race);
    const c = me(race);
    c.s = race.track.length - 0.5;
    c.v = 60;
    stepRace(race, GAS);
    for (let i = 0; i < 1200; i++) {
      race.phase = 'racing'; // keep the sim running past the 3 s end-of-race grace
      stepRace(race, GAS);
    }
    expect(c.v).toBeLessThanOrEqual(0.6 * 64 + 0.5);
    expect(c.v).toBeGreaterThan(0.5 * 64);
  });

  it('forceFinish and setRemoteCar derive state for Remote cars', () => {
    const race = mk({ mode: 'coop', def: straightDef, laps: 3 });
    go(race);
    const len = race.track.length;
    setRemoteCar(race, 6, len + 10, 0.2, 50, 0, 40);
    expect(race.cars[6].lap).toBe(2);
    expect(race.cars[6].meter).toBe(40);
    forceFinish(race, 6, 91234);
    const p = race.cars[6];
    expect(p.flags & CarFlag.Finished).toBeTruthy();
    expect(p.finishMs).toBe(91234);
    expect(p.lap).toBe(3);
    expect(race.firstHumanFinishMs).toBe(91234);
    expect(drain(race).some((e) => e.type === 'partnerFinish' && e.value === 91234)).toBe(true);
    stepRace(race, GAS);
    expect(race.cars[6].finishMs).toBe(91234);
  });
});

describe('remote finish regression (found by the WS10 co-op sim)', () => {
  it('a partner state carrying the Finished flag does not block forceFinish or fake a finish time', () => {
    const race = mk({ mode: 'coop', def: straightDef, laps: 3 });
    go(race);
    setRemoteCar(race, 6, race.laps * race.track.length + 5, 0.2, 50, CarFlag.Finished | CarFlag.Boosting, 40);
    expect(race.cars[6].flags & CarFlag.Finished).toBe(0); // the flag is ours to set
    expect(race.cars[6].flags & CarFlag.Boosting).toBeTruthy();
    forceFinish(race, 6, 91234);
    expect(race.cars[6].finishMs).toBe(91234);
    setRemoteCar(race, 6, race.laps * race.track.length + 9, 0.2, 50, CarFlag.Finished, 40);
    expect(race.cars[6].flags & CarFlag.Finished).toBeTruthy(); // our own Finished survives later partner updates
    // a car that is flagged Finished without a time (stale flag) still accepts its time
    const c = race.cars[5];
    c.flags |= CarFlag.Finished;
    forceFinish(race, 5, 77000);
    expect(c.finishMs).toBe(77000);
  });
});

describe('standings', () => {
  it('ranks finished by time, running by distance, lost last', () => {
    const race = mk({ isolate: false });
    go(race);
    const set = (slot: number, s: number) => {
      race.cars[slot].s = race.cars[slot].ps = s;
    };
    for (let i = 0; i < FIELD_SIZE; i++) set(i, 1000 + i * 10);
    race.cars.forEach((c) => {
      c.kind = CarKind.Remote;
      c.owned = false;
    });
    forceFinish(race, 3, 5000);
    forceFinish(race, 5, 4000);
    set(1, 5000); // far ahead but still running
    set(2, 3000);
    dropCar(race, 6);
    set(6, 9999);
    stepRace(race, COAST);
    expect(Array.from(race.order)).toEqual([5, 3, 1, 2, 7, 4, 0, 6]);
    expect(race.cars[5].place).toBe(1);
    expect(race.cars[6].place).toBe(8);
    const rows = finalRows(race);
    expect(rows.map((r) => r.slot)).toEqual([5, 3, 1, 2, 7, 4, 0, 6]);
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(rows[0].timeMs).toBe(4000);
    expect(rows[1].timeMs).toBe(5000);
    expect(rows[2].timeMs).toBe(-1);
    expect(rows[7].timeMs).toBe(-1);
    expect(rows.find((r) => r.slot === LOCAL)!.isLocal).toBe(true);
    expect(rows.every((r) => r.human === (r.slot >= 0 && race.cars[r.slot].kind === CarKind.Human))).toBe(true);
  });
});

describe('end of race and Final Dash', () => {
  it('ends the race when the only human finishes and all owned AI finished or 3 s passed', () => {
    const race = mk({ def: straightDef, laps: 1, isolate: false });
    go(race);
    // AI are owned and slow to start; human finishes at once
    const c = me(race);
    c.s = race.track.length - 0.5;
    c.v = 60;
    stepRace(race, GAS);
    expect(race.phase).toBe('racing');
    const startMs = race.timeMs;
    let n = 0;
    while (race.phase !== 'done' && n < 1000) {
      stepRace(race, GAS);
      n++;
    }
    expect(race.phase).toBe('done');
    expect(race.timeMs - startMs).toBeGreaterThanOrEqual(2900);
    expect(race.timeMs - startMs).toBeLessThan(3300);
    expect(isRaceOver(race)).toBe(true);
  });

  it('Final Dash: the race ends 20 s after the first human finish even if the partner is still running', () => {
    const race = mk({ mode: 'coop', def: straightDef, laps: 1 });
    go(race);
    const c = me(race);
    c.s = race.track.length - 0.5;
    c.v = 60;
    stepRace(race, GAS);
    expect(finalDashLeftMs(race)).toBeGreaterThan(FINAL_DASH_MS - 100);
    let n = 0;
    while (race.timeMs < race.firstHumanFinishMs + FINAL_DASH_MS - 100 && n < 5000) {
      setRemoteCar(race, 6, 100 + n, 0, 30, 0, 0);
      stepRace(race, GAS);
      n++;
    }
    expect(race.phase).toBe('racing');
    expect(finalDashLeftMs(race)).toBeLessThan(150);
    for (let i = 0; i < 20; i++) stepRace(race, GAS);
    expect(race.phase).toBe('done');
    expect(finalDashLeftMs(race)).toBe(0);
    const rows = finalRows(race);
    expect(rows[0].slot).toBe(LOCAL);
    expect(rows[1].timeMs).toBe(-1);
  });

  it('ends once the partner finishes or is lost', () => {
    const race = mk({ mode: 'coop', def: straightDef, laps: 1 });
    go(race);
    me(race).s = race.track.length - 0.5;
    me(race).v = 60;
    stepRace(race, GAS);
    expect(race.phase).toBe('racing');
    dropCar(race, 6);
    stepRace(race, GAS);
    expect(race.phase).toBe('done');
    expect(drain(race).some((e) => e.type === 'partnerLost')).toBe(true);
  });
});

describe('adoptCars', () => {
  it('turns Remote cars into owned rail cars on the nearest lane', () => {
    const race = mk({ isolate: false });
    for (let i = 0; i < 3; i++) {
      race.cars[i].kind = CarKind.Remote;
      race.cars[i].owned = false;
    }
    race.cars[1].x = 0.5;
    race.cars[1].v = 33;
    adoptCars(race, [0, 1, 2]);
    for (let i = 0; i < 3; i++) {
      expect(race.cars[i].kind).toBe(CarKind.Ai);
      expect(race.cars[i].owned).toBe(true);
    }
    expect(race.cars[1].lane).toBe(2);
    expect(race.cars[1].targetX).toBe(LANE_X[2]);
    expect(race.cars[1].targetV).toBe(33);
    adoptCars(race, [LOCAL]); // humans are never adopted
    expect(race.cars[LOCAL].kind).toBe(CarKind.Human);
  });
});

describe('remote flags', () => {
  it('a remote packet carrying Finished never blocks forceFinish (integration regression)', () => {
    const race = mk({ mode: 'coop' });
    const partner = race.cars.findIndex((c) => c.isPartner);
    setRemoteCar(race, partner, 100, 0, 50, CarFlag.Finished | CarFlag.Boosting, 40);
    expect(race.cars[partner].flags & CarFlag.Finished).toBe(0);
    expect(race.cars[partner].flags & CarFlag.Boosting).toBe(CarFlag.Boosting);
    forceFinish(race, partner, 91234);
    expect(race.cars[partner].finishMs).toBe(91234);
    expect(race.cars[partner].flags & CarFlag.Finished).toBe(CarFlag.Finished);
    setRemoteCar(race, partner, 200, 0, 50, 0, 40); // finished stays finished
    expect(race.cars[partner].flags & CarFlag.Finished).toBe(CarFlag.Finished);
  });
});

describe('determinism and allocation', () => {
  function script(tick: number, rng: ReturnType<typeof mulberry32>): InputFrame {
    return {
      steer: Math.sin(tick / 37) * 0.8,
      throttle: tick % 500 < 450 ? 1 : 0,
      brake: tick % 700 > 650 ? 1 : 0,
      boost: rng.next() < 0.02,
    };
  }

  function run(ticks: number): RaceState {
    const entries = makeEntries('solo');
    const race = createRace({ trackId: 'saltglass-1', seed: 99, mode: 'solo', localSlot: LOCAL, entries });
    const rng = mulberry32(5);
    for (let t = 0; t < ticks; t++) {
      stepRace(race, script(t, rng));
      race.events.drain(() => undefined);
    }
    return race;
  }

  it('identical config and inputs give identical state after 10000 ticks', () => {
    const a = run(10000);
    const b = run(10000);
    for (let i = 0; i < FIELD_SIZE; i++) {
      const ca = a.cars[i];
      const cb = b.cars[i];
      expect([ca.s, ca.x, ca.v, ca.meter, ca.orbs, ca.lap]).toEqual([cb.s, cb.x, cb.v, cb.meter, cb.orbs, cb.lap]);
    }
    expect(Array.from(a.order)).toEqual(Array.from(b.order));
    expect(a.tick).toBe(10000);
    expect(a.rng.state()).toBe(b.rng.state());
  });

  it('does not reallocate any state during 5000 ticks and keeps the event ring bounded', () => {
    const race = createRace({ trackId: 'saltglass-1', seed: 1, mode: 'solo', localSlot: LOCAL, entries: makeEntries('solo') });
    const cars = race.cars;
    const carRefs = race.cars.slice();
    const order = race.order;
    const taken = race.orbTaken;
    const orbs = race.orbs;
    const orbsLen = orbs.length;
    const rng = mulberry32(3);
    let maxEvents = 0;
    for (let t = 0; t < 5000; t++) {
      stepRace(race, script(t, rng));
      if (t % 200 === 199) {
        let n = 0;
        race.events.drain(() => n++);
        maxEvents = Math.max(maxEvents, n);
      }
    }
    expect(race.cars).toBe(cars);
    expect(race.cars.length).toBe(FIELD_SIZE);
    race.cars.forEach((c, i) => expect(c).toBe(carRefs[i]));
    expect(race.order).toBe(order);
    expect(race.order.length).toBe(FIELD_SIZE);
    expect(race.orbTaken).toBe(taken);
    expect(race.orbTaken.length).toBe(orbsLen);
    expect(race.orbs).toBe(orbs);
    expect(maxEvents).toBeLessThanOrEqual(32);
  });
});

describe('scripted race', () => {
  it('finishes all 8 cars with botInput driving the human on the stub oval', () => {
    const race = createRace({ trackId: 'saltglass-1', seed: 11, mode: 'solo', localSlot: LOCAL, entries: makeEntries('solo'), laps: 1 });
    const inp: InputFrame = { steer: 0, throttle: 1, brake: 0, boost: false };
    let n = 0;
    while (!isRaceOver(race) && n < 60000) {
      botInput(race, LOCAL, 0.8, inp);
      stepRace(race, inp);
      race.events.drain(() => undefined);
      n++;
    }
    expect(isRaceOver(race)).toBe(true);
    const rows = finalRows(race);
    // With the real AI the race may end (3 s after the last human) before every AI crosses the line.
    expect(race.cars[LOCAL].flags & CarFlag.Finished).toBeTruthy();
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const finished = rows.filter((r) => r.timeMs > 0);
    for (let i = 1; i < finished.length; i++) expect(finished[i].timeMs).toBeGreaterThanOrEqual(finished[i - 1].timeMs);
    expect(rows.slice(finished.length).every((r) => r.timeMs === -1)).toBe(true);
  });
});

describe('orbs helper type', () => {
  it('OrbDef kinds are 0 or 1', () => {
    const track = buildTrack(makeTestTrackDef());
    const o: OrbDef[] = placeOrbs(track);
    expect(o.every((x) => x.kind === 0 || x.kind === 1)).toBe(true);
  });
});
