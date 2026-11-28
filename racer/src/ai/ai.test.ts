import { describe, expect, it } from 'vitest';
import { DT, FIELD_SIZE, LANE_X, OFFROAD_X, REF_SPEED, WALL_X, WEATHER_GRIP, CAR_IDS } from '../shared/constants';
import { clamp } from '../shared/math';
import { mulberry32 } from '../shared/rng';
import { buildTrack, curveAt, maxCurveAhead } from '../shared/track';
import { makeEntries, makeTestTrackDef } from '../shared/testkit';
import {
  CarKind,
  CarFlag,
  type CarState,
  type InputFrame,
  type RaceState,
  type SectionDef,
  type TrackDef,
  type TrackId,
} from '../shared/types';
import { getCar, getTrack } from '../content';
import { DRIVER_NAMES } from './names';
import { AI_TOP_BASE, AI_TOP_SPAN } from './driver';
import { aiDecide, botInput, buildEntries, buildRoster, cornerK, rubberBand, surgeActive } from './index';

const HARD_SECTIONS: SectionDef[] = [
  { len: 40, curve: 0, dy: 0 },
  { len: 60, curve: 6, dy: 8 },
  { len: 50, curve: 0, dy: 0 },
  { len: 60, curve: -6, dy: -8 },
  { len: 60, curve: 0, dy: 10 },
  { len: 70, curve: 5, dy: 0 },
  { len: 40, curve: -4, dy: -10 },
  { len: 100, curve: 0, dy: 0 },
];

function makeRace(opts: { aiLevel?: number; sections?: SectionDef[]; weather?: TrackDef['weather']; humanSlot?: number } = {}): RaceState {
  const def = makeTestTrackDef(opts.sections);
  def.aiLevel = opts.aiLevel ?? 0.1;
  def.weather = opts.weather ?? 'clear';
  const track = buildTrack(def);
  const entries = makeEntries('solo');
  const cars: CarState[] = entries.map((e, slot) => ({
    slot,
    kind: e.kind,
    owned: e.owned,
    carId: e.carId,
    paint: e.paint,
    name: e.name,
    isPartner: e.isPartner,
    s: -8 * (slot + 1),
    x: slot % 2 === 0 ? -0.4 : 0.4,
    v: 0,
    ps: 0,
    px: 0,
    steer: 0,
    flags: 0,
    meter: 25,
    boostT: 0,
    orbs: 0,
    bumps: 0,
    lap: 1,
    lapStartMs: 0,
    bestLapMs: -1,
    finishMs: -1,
    place: slot + 1,
    paceIndex: e.paceIndex,
    lane: 0,
    targetX: 0,
    targetV: 0,
  }));
  return {
    cfg: { trackId: def.id, seed: 1234, mode: 'solo', localSlot: 7, entries },
    track,
    trackDef: def,
    laps: 3,
    orbs: [],
    orbsPerLap: 0,
    orbTaken: new Uint8Array(0),
    tick: 0,
    timeMs: 1000,
    phase: 'racing',
    cars,
    order: new Uint8Array(FIELD_SIZE),
    rng: mulberry32(99),
    events: { push() {}, drain() {} },
    firstHumanFinishMs: -1,
  };
}

function place(race: RaceState, slot: number, s: number, x: number, v: number): CarState {
  const c = race.cars[slot];
  c.s = s;
  c.x = x;
  c.v = v;
  return c;
}

describe('buildRoster', () => {
  it('has 24 unique 3-5 letter tags that are not real marques or models', () => {
    expect(DRIVER_NAMES.length).toBe(24);
    expect(new Set(DRIVER_NAMES).size).toBe(24);
    const real = ['MAKO', 'NOVA', 'TALON', 'RIVA', 'MINI', 'FORD', 'AUDI', 'FIAT', 'KIA', 'SEAT', 'OPEL', 'MAZDA', 'HONDA', 'LOTUS', 'VOLVO', 'SMART', 'SAAB', 'ASTRA', 'POLO', 'GOLF', 'CIVIC', 'ACCORD', 'LEAF', 'YARIS', 'CELICA', 'SUPRA', 'VIPER', 'CAMRY'];
    for (const n of DRIVER_NAMES) {
      expect(n).toMatch(/^[A-Z]{3,5}$/);
      expect(real).not.toContain(n);
    }
  });

  it('is deterministic by seed and track, with unique names and paints', () => {
    const a = buildRoster('saltglass-1', 77, 7);
    const b = buildRoster('saltglass-1', 77, 7);
    expect(a).toEqual(b);
    expect(buildRoster('saltglass-1', 78, 7)).not.toEqual(a);
    expect(new Set(a.map((e) => e.name)).size).toBe(7);
    expect(new Set(a.map((e) => e.paint)).size).toBe(7);
    expect(a.map((e) => e.paceIndex)).toEqual([1, 0, 3, 2, 5, 4, 6]);
    expect(buildRoster('saltglass-1', 77, 6).map((e) => e.paceIndex)).toEqual([1, 0, 3, 2, 5, 4]);
    for (const e of a) {
      expect(e.kind).toBe(CarKind.Ai);
      expect(e.owned).toBe(true);
    }
  });

  it('never exceeds the recommended car tier', () => {
    const tier = getCar(getTrack('saltglass-1').recommendedCar).tier;
    for (let seed = 0; seed < 50; seed++) {
      for (const e of buildRoster('saltglass-1', seed, 7)) expect(getCar(e.carId).tier).toBeLessThanOrEqual(tier);
    }
    const ids: TrackId[] = ['afterglow-3', 'pinewake-2'];
    for (const id of ids) {
      const t = getCar(getTrack(id).recommendedCar).tier;
      for (const e of buildRoster(id, 5, 7)) expect(getCar(e.carId).tier).toBeLessThanOrEqual(t);
    }
  });

  it('new cars show up in AI fields once the tier allows them', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) for (const e of buildRoster('afterglow-3', seed, 7)) seen.add(e.carId);
    for (const id of CAR_IDS) expect(seen.has(id)).toBe(true);
    const early = new Set<string>();
    for (let seed = 0; seed < 200; seed++) for (const e of buildRoster('saltglass-1', seed, 7)) early.add(e.carId);
    expect([...early]).toEqual(['ember']); // tier 0 only
  });
});

describe('buildEntries', () => {
  const humans = (localHost: boolean) => [
    { carId: 'ember' as const, paint: 1, name: 'HOSTY', isLocal: localHost },
    { carId: 'sable' as const, paint: 4, name: 'GUESTY', isLocal: !localHost },
  ];
  const base = { trackId: 'saltglass-1' as const, seed: 4242, mode: 'coop' as const };

  it('solo puts the human on P8', () => {
    const r = buildEntries({ ...base, mode: 'solo', humans: [{ carId: 'bruin', paint: 2, name: 'ME', isLocal: true }], raceId: 1, localIsHost: true });
    expect(r.localSlot).toBe(7);
    expect(r.partnerSlot).toBe(-1);
    expect(r.entries.length).toBe(8);
    expect(r.entries[7]).toMatchObject({ kind: CarKind.Human, owned: true, paceIndex: -1, name: 'ME', carId: 'bruin' });
    expect(r.entries.slice(0, 7).every((e) => e.kind === CarKind.Ai)).toBe(true);
  });

  it('alternates host slot by raceId parity', () => {
    const odd = buildEntries({ ...base, humans: humans(true), raceId: 3, localIsHost: true });
    expect(odd.localSlot).toBe(6);
    expect(odd.partnerSlot).toBe(7);
    const even = buildEntries({ ...base, humans: humans(true), raceId: 4, localIsHost: true });
    expect(even.localSlot).toBe(7);
    expect(even.partnerSlot).toBe(6);
    const guestOdd = buildEntries({ ...base, humans: humans(false), raceId: 3, localIsHost: false });
    expect(guestOdd.localSlot).toBe(7);
    expect(guestOdd.partnerSlot).toBe(6);
  });

  it('host and guest views agree on the grid', () => {
    for (const raceId of [1, 2]) {
      const h = buildEntries({ ...base, humans: humans(true), raceId, localIsHost: true });
      const g = buildEntries({ ...base, humans: humans(false), raceId, localIsHost: false });
      expect(h.localSlot).toBe(g.partnerSlot);
      expect(h.partnerSlot).toBe(g.localSlot);
      for (let i = 0; i < FIELD_SIZE; i++) {
        const a = h.entries[i];
        const b = g.entries[i];
        const strip = ({ kind: _k, owned: _o, isPartner: _p, ...rest }: typeof a) => rest;
        expect(strip(a)).toEqual(strip(b));
        if (a.kind === CarKind.Ai) expect(b).toEqual(a);
        else {
          expect(a.owned).toBe(!b.owned);
          expect(a.isPartner).toBe(!b.isPartner);
          expect([a.kind, b.kind].sort()).toEqual([CarKind.Human, CarKind.Remote]);
        }
      }
    }
  });
});

describe('aiDecide', () => {
  it('corner slowdown follows cornerK', () => {
    expect(cornerK(1)).toBe(1);
    expect(cornerK(1.5)).toBe(1);
    expect(cornerK(3)).toBeCloseTo(1 - 0.075);
    expect(cornerK(6)).toBeCloseTo(0.775);
    expect(cornerK(7.5)).toBeCloseTo(0.7);
    expect(cornerK(9)).toBeCloseTo(0.7);

    const race = makeRace({ aiLevel: 0.5 });
    const car = race.cars[0]; // paceIndex 1
    for (const s of [0, 100, 300, 500, 700]) {
      car.s = s;
      race.cars[7].s = s; // zero band
      race.tick = 1;
      aiDecide(race, car);
      const c = maxCurveAhead(race.track, s, 60);
      const expected = (AI_TOP_BASE + AI_TOP_SPAN * 0.5) * (1 - 0.011 * 1) * cornerK(c);
      expect(car.targetV).toBeCloseTo(expected, 6);
    }
  });

  it('holds still until the launch delay passes', () => {
    const race = makeRace();
    race.timeMs = 160;
    const c0 = race.cars[0];
    aiDecide(race, c0);
    expect(c0.targetV).toBeGreaterThan(0); // paceIndex 1 -> 150 ms delay
    race.timeMs = 140;
    aiDecide(race, c0);
    expect(c0.targetV).toBe(0);
  });

  it('rubber band bounds', () => {
    expect(rubberBand(0)).toBe(1);
    expect(rubberBand(149)).toBe(1);
    expect(rubberBand(300)).toBeCloseTo(0.965);
    expect(rubberBand(1000)).toBeCloseTo(0.965);
    expect(rubberBand(-300)).toBeCloseTo(1.03);
    expect(rubberBand(-2000)).toBeCloseTo(1.03);
    expect(rubberBand(225)).toBeCloseTo(0.9825);
    expect(rubberBand(-225)).toBeCloseTo(1.015);
    const race = makeRace();
    race.timeMs = 5000;
    race.tick = 5;
    const ai = race.cars[1]; // paceIndex 0
    const human = race.cars[7];
    place(race, 7, 0, 0, 40);
    place(race, 1, 400, 0, 40);
    const flat = (race.trackDef.aiLevel * AI_TOP_SPAN + AI_TOP_BASE) * 1;
    aiDecide(race, ai);
    expect(ai.targetV).toBeCloseTo(flat * 0.965 * cornerK(maxCurveAhead(race.track, 400, 60)), 6);
    // slow pace indices ignore the band
    const slow = race.cars[4]; // paceIndex 5
    place(race, 4, 400, 0, 40);
    aiDecide(race, slow);
    expect(slow.targetV).toBeCloseTo(flat * (1 - 0.055) * cornerK(maxCurveAhead(race.track, 400, 60)), 6);
    void human;
  });

  it('moves out of the way of a slower car in the same lane', () => {
    const race = makeRace();
    const me = place(race, 0, 100, LANE_X[1], 50);
    me.lane = 1;
    place(race, 1, 120, LANE_X[1], 30);
    for (let i = 2; i < 8; i++) place(race, i, -500 - i * 10, 0, 0);
    race.tick = 60 - me.slot * 4 + 30 * 10; // re-eval tick for slot 0
    race.tick = Math.ceil(race.tick / 30) * 30;
    expect((race.tick + me.slot * 4) % 30).toBe(0);
    aiDecide(race, me);
    expect(me.lane).not.toBe(1);
    expect(me.targetX).toBe(LANE_X[me.lane]);
  });

  it('does not change into an occupied lane', () => {
    const race = makeRace();
    const me = place(race, 0, 100, LANE_X[0], 50);
    me.lane = 0;
    place(race, 1, 120, LANE_X[0], 30);
    place(race, 2, 110, LANE_X[1], 50);
    for (let i = 3; i < 8; i++) place(race, i, -500 - i * 10, 0, 0);
    race.tick = 30;
    aiDecide(race, me);
    expect(me.lane).toBe(0);
  });

  it('defends at most once per 6 s and only for strong leaders at high level', () => {
    const run = (level: number, paceSlot: number) => {
      const race = makeRace({ aiLevel: level });
      const ai = race.cars[paceSlot];
      let changes = 0;
      ai.lane = 2;
      place(race, 7, 0, LANE_X[0], 60);
      for (let t = 0; t < 3600; t++) {
        race.tick = t;
        race.timeMs = 1000 + t * (1000 / 60);
        // keep the human 15 m behind, in lane 0, closing
        place(race, 7, ai.s - 15, LANE_X[0], 60);
        ai.s = 1000 + t * 0.5;
        ai.v = 40;
        aiDecide(race, ai);
                if (ai.lane === 0) changes++;
        ai.lane = 2; // reset so every defend counts
        race.rng = mulberry32(t);
      }
      return changes;
    };
    const strong = run(0.8, 0); // pace index 1
    expect(strong).toBeGreaterThan(0);
    expect(strong).toBeLessThanOrEqual(10); // 60 s / 6 s
    expect(run(0.5, 0)).toBe(0);
    expect(run(0.8, 4)).toBe(0); // pace index 5
  });

  it('surges only on straights and only at aiLevel >= 0.5 for pace 0-2', () => {
    const count = (level: number, slot: number, curved: boolean) => {
      const race = makeRace({ aiLevel: level, sections: curved ? [{ len: 600, curve: 3, dy: 0 }, { len: 400, curve: -3, dy: 0 }] : undefined });
      const ai = race.cars[slot];
      let n = 0;
      let straightOnly = true;
      for (let t = 0; t < 60 * 120; t++) {
        race.tick = t;
        race.timeMs = 1000 + t * (1000 / 60);
        ai.s = (t * 0.9) % 400 + (curved ? 300 : 0);
        if (curved) ai.s = 300 + (t % 100);
        aiDecide(race, ai);
        if (ai.flags & CarFlag.Boosting) {
          n++;
          if (maxCurveAhead(race.track, ai.s, 60) >= 1) straightOnly = false;
        }
      }
      return { n, straightOnly };
    };
    const hi = count(0.8, 1, false);
    expect(hi.n).toBeGreaterThan(0);
    expect(hi.straightOnly).toBe(true);
    expect(count(0.4, 1, false).n).toBe(0);
    expect(count(0.8, 5, false).n).toBe(0); // pace index 5
    expect(count(0.8, 1, true).n).toBe(0); // always cornering
  });

  it('surge cadence is 20-30 s and 2 s long', () => {
    const starts: number[] = [];
    let prev = false;
    for (let t = 0; t < 60 * 400; t++) {
      const on = surgeActive(5, 3, (t * 1000) / 60);
      if (on && !prev) starts.push(t / 60);
      prev = on;
    }
    expect(starts.length).toBeGreaterThan(10);
    for (let i = 1; i < starts.length; i++) {
      const d = starts[i] - starts[i - 1];
      expect(d).toBeGreaterThanOrEqual(19.9);
      expect(d).toBeLessThanOrEqual(30.1);
    }
  });

  it('is deterministic', () => {
    const a = makeRace({ aiLevel: 0.9 });
    const b = makeRace({ aiLevel: 0.9 });
    for (let t = 0; t < 2000; t++) {
      for (const r of [a, b]) {
        r.tick = t;
        r.timeMs = t * (1000 / 60);
        for (let i = 0; i < 7; i++) {
          r.cars[i].s += 0.8 + i * 0.01;
          r.cars[i].v = 48;
          aiDecide(r, r.cars[i]);
        }
      }
    }
    expect(a.cars.map((c) => [c.lane, c.targetX, c.targetV, c.flags])).toEqual(b.cars.map((c) => [c.lane, c.targetX, c.targetV, c.flags]));
  });
});

// Tiny kinematic stepper replicating plan 1.3 for one human car (no engine dependency).
function stepHuman(race: RaceState, car: CarState, inp: InputFrame): void {
  const def = getCar(car.carId);
  const wg = WEATHER_GRIP[race.trackDef.weather];
  const grip = def.grip * wg;
  if (inp.boost && car.boostT <= 0 && car.meter >= 25) {
    car.meter -= 25;
    car.boostT = 2;
  }
  const boosting = car.boostT > 0;
  if (boosting) car.boostT -= DT;
  const vTop = def.topSpeed * (boosting ? 1 + def.boost : 1);
  let v = car.v;
  if (v < vTop) v += def.accel * (boosting ? 2.2 : 1) * inp.throttle * (1 - (v / vTop) ** 2) * DT;
  else v -= 8 * DT;
  v -= 30 * inp.brake * DT;
  if (inp.throttle === 0 && inp.brake === 0) v -= 5 * DT;
  if (Math.abs(car.x) > OFFROAD_X && v > 24) v -= 28 * DT;
  v = clamp(v, 0, vTop * 1.05);
  const steerRate = 1.7 * grip * clamp(v / 25, 0.25, 1);
  let x = car.x + inp.steer * steerRate * DT;
  x -= (curveAt(race.track, car.s) * (v / REF_SPEED) ** 2 * 0.36 * DT) / wg;
  if (Math.abs(x) > WALL_X) {
    x = clamp(x, -WALL_X, WALL_X);
    v *= 0.98;
  }
  car.v = v;
  car.x = x;
  car.s += v * DT;
}

describe('botInput', () => {
  for (const weather of ['clear', 'rain', 'snow'] as const) {
    for (const skill of [0.6, 0.9, 1]) {
      for (const carId of ['ember', 'bruin', 'halcyon'] as const) {
        it(`keeps ${carId} on the road for a lap (skill ${skill}, ${weather})`, () => {
          const race = makeRace({ sections: HARD_SECTIONS, weather });
          const slot = 7;
          const car = race.cars[slot];
          car.carId = carId;
          car.s = 0;
          car.x = 0;
          const inp: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
          let maxX = 0;
          let boosted = false;
          race.tick = 0;
          while (car.s < race.track.length * 1.5 && race.tick < 60 * 200) {
            botInput(race, slot, skill, inp);
            if (inp.boost && car.boostT <= 0 && car.meter >= 25) boosted = true;
            stepHuman(race, car, inp);
            maxX = Math.max(maxX, Math.abs(car.x));
            expect(Math.abs(car.x)).toBeLessThanOrEqual(0.9);
            race.tick++;
          }
          expect(car.s).toBeGreaterThanOrEqual(race.track.length * 1.5);
          expect(boosted).toBe(true);
          expect(maxX).toBeLessThanOrEqual(0.9);
        });
      }
    }
  }

  it('shifts lane around a slower car and never touches the road edge', () => {
    const race = makeRace();
    const car = race.cars[7];
    car.s = 100;
    car.x = 0;
    car.v = 50;
    for (let i = 0; i < 7; i++) place(race, i, -1000, 0, 0);
    place(race, 3, 115, 0, 30);
    const inp: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
    botInput(race, 7, 0.9, inp);
    let moved = 0;
    for (let k = 0; k < 90; k++) {
      botInput(race, 7, 0.9, inp);
      stepHuman(race, car, inp);
      moved = Math.max(moved, Math.abs(car.x));
    }
    expect(moved).toBeGreaterThan(0.3);
    expect(moved).toBeLessThanOrEqual(0.9);
  });

  it('is deterministic', () => {
    const run = () => {
      const race = makeRace({ sections: HARD_SECTIONS });
      const car = race.cars[7];
      car.s = 0;
      car.x = 0;
      const inp: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
      for (let i = 0; i < 3000; i++) {
        botInput(race, 7, 0.8, inp);
        stepHuman(race, car, inp);
      }
      return [car.s, car.x, car.v];
    };
    expect(run()).toEqual(run());
  });
});
