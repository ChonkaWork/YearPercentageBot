// WS0 stub. WS1 replaces the contents (keeping these exports and signatures).
// The stub builds a valid but inert race: cars sit on the grid, nothing advances.
import { COUNTDOWN_MS, FIELD_SIZE, GRID_SPACING } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import { buildTrack } from '../shared/track';
import { getTrack } from '../content';
import {
  CarKind,
  type CarState,
  type FinalRow,
  type InputFrame,
  type OrbDef,
  type RaceConfig,
  type RaceEvent,
  type RaceEventBuffer,
  type RaceEventType,
  type RaceState,
  type Track,
} from '../shared/types';

function makeEvents(): RaceEventBuffer {
  const ring: RaceEvent[] = [];
  for (let i = 0; i < 32; i++) ring.push({ type: 'countdown', slot: 0, value: 0 });
  let head = 0;
  let count = 0;
  return {
    push(type: RaceEventType, slot: number, value: number) {
      const e = ring[(head + count) % 32];
      e.type = type;
      e.slot = slot;
      e.value = value;
      if (count < 32) count++;
      else head = (head + 1) % 32;
    },
    drain(cb) {
      while (count > 0) {
        cb(ring[head]);
        head = (head + 1) % 32;
        count--;
      }
    },
  };
}

export function createRace(cfg: RaceConfig): RaceState {
  const trackDef = getTrack(cfg.trackId);
  const track = buildTrack(trackDef);
  const cars: CarState[] = [];
  for (let slot = 0; slot < FIELD_SIZE; slot++) {
    const e = cfg.entries[slot];
    const p = slot + 1;
    const s = -GRID_SPACING * p;
    cars.push({
      slot,
      kind: e.kind,
      owned: e.owned,
      carId: e.carId,
      paint: e.paint,
      name: e.name,
      isPartner: e.isPartner,
      s,
      x: p % 2 === 1 ? -0.4 : 0.4,
      v: 0,
      ps: s,
      px: p % 2 === 1 ? -0.4 : 0.4,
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
      place: p,
      paceIndex: e.paceIndex,
      lane: 1,
      targetX: 0,
      targetV: 0,
    });
  }
  const order = new Uint8Array(FIELD_SIZE);
  for (let i = 0; i < FIELD_SIZE; i++) order[i] = i;
  return {
    cfg,
    track,
    trackDef,
    laps: cfg.laps ?? trackDef.laps,
    orbs: placeOrbs(track),
    orbsPerLap: 0,
    orbTaken: new Uint8Array(0),
    tick: 0,
    timeMs: -COUNTDOWN_MS,
    phase: 'countdown',
    cars,
    order,
    rng: mulberry32(cfg.seed),
    events: makeEvents(),
    firstHumanFinishMs: -1,
  };
}

export function stepRace(race: RaceState, _localInput: InputFrame): void {
  race.tick++;
}
export function setRemoteCar(race: RaceState, slot: number, s: number, x: number, v: number, flags: number, meter: number): void {
  const c = race.cars[slot];
  if (!c) return;
  c.ps = c.s;
  c.px = c.x;
  c.s = s;
  c.x = x;
  c.v = v;
  c.flags = flags;
  c.meter = meter;
}
export function adoptCars(race: RaceState, slots: number[]): void {
  for (const slot of slots) {
    const c = race.cars[slot];
    if (c) {
      c.kind = CarKind.Ai;
      c.owned = true;
    }
  }
}
export function dropCar(race: RaceState, slot: number): void {
  const c = race.cars[slot];
  if (c) {
    c.flags |= 64;
    c.v = 0;
  }
}
export function forceFinish(race: RaceState, slot: number, timeMs: number): void {
  const c = race.cars[slot];
  if (c) {
    c.flags |= 16;
    c.finishMs = timeMs;
  }
}
export function finalRows(race: RaceState): FinalRow[] {
  return race.cars
    .slice()
    .sort((a, b) => b.s - a.s)
    .map((c, i) => ({
      slot: c.slot,
      name: c.name,
      carId: c.carId,
      paint: c.paint,
      human: c.kind !== CarKind.Ai,
      isLocal: c.slot === race.cfg.localSlot,
      isPartner: c.isPartner,
      place: i + 1,
      timeMs: c.finishMs,
    }));
}
export function placeOrbs(_track: Track): OrbDef[] {
  return [];
}
export function isRaceOver(race: RaceState): boolean {
  return race.phase === 'done';
}
