// WS1 race engine: deterministic fixed-step simulation (PLAN 1.2-1.4, 2.5).
// stepRace allocates nothing; engine-private bookkeeping lives in a per-race context.
import { aiDecide, botInput } from '../ai';
import { getCar, getTrack } from '../content';
import {
  CAR_HIT_X,
  CAR_LEN,
  COUNTDOWN_MS,
  DT,
  FIELD_SIZE,
  FINAL_DASH_MS,
  GRID_SPACING,
  LANE_X,
  OFFROAD_X,
  REF_SPEED,
  WALL_X,
  WEATHER_GRIP,
} from '../shared/constants';
import { approach, clamp } from '../shared/math';
import { mulberry32 } from '../shared/rng';
import { buildTrack, curveAt } from '../shared/track';
import {
  CarFlag,
  CarKind,
  type CarDef,
  type CarState,
  type FinalRow,
  type InputFrame,
  type RaceConfig,
  type RaceState,
} from '../shared/types';
import { makeEvents } from './events';
import { placeOrbs } from './orbs';

export { placeOrbs };

const TICK_MS = 1000 / 60;
const GO_TICK = (COUNTDOWN_MS / 1000) * 60; // 240
const KEEP_FLAGS = CarFlag.Finished | CarFlag.Lost;

interface Ctx {
  defs: CarDef[];
  weatherGrip: number;
  lastBump: Int32Array; // tick of the last bump, per slot
  lastLink: number; // tick of the last Glow Link award
  partnerBoostPrev: boolean;
  cond1Ms: number; // race time at which the "humans done" condition first held
  input: InputFrame; // scratch for autopilot input
}

const ctxs = new WeakMap<RaceState, Ctx>();

function makeCtx(race: RaceState): Ctx {
  const defs: CarDef[] = [];
  for (let i = 0; i < race.cars.length; i++) defs.push(getCar(race.cars[i].carId));
  const lastBump = new Int32Array(FIELD_SIZE);
  lastBump.fill(-100000);
  return {
    defs,
    weatherGrip: WEATHER_GRIP[race.trackDef.weather],
    lastBump,
    lastLink: -100000,
    partnerBoostPrev: false,
    cond1Ms: -1,
    input: { steer: 0, throttle: 0, brake: 0, boost: false },
  };
}

function ctxOf(race: RaceState): Ctx {
  let c = ctxs.get(race);
  if (!c) {
    c = makeCtx(race);
    ctxs.set(race, c);
  }
  return c;
}

export function isHumanCar(c: CarState): boolean {
  return c.kind === CarKind.Human || c.isPartner;
}

function lapFor(race: RaceState, s: number): number {
  const lap = Math.floor(s / race.track.length) + 1;
  return lap < 1 ? 1 : lap > race.laps ? race.laps : lap;
}

export function createRace(cfg: RaceConfig): RaceState {
  const trackDef = getTrack(cfg.trackId);
  const track = buildTrack(trackDef);
  const cars: CarState[] = [];
  for (let slot = 0; slot < FIELD_SIZE; slot++) {
    const e = cfg.entries[slot];
    const p = slot + 1;
    const s = -GRID_SPACING * p;
    const x = p % 2 === 1 ? -0.4 : 0.4;
    cars.push({
      slot,
      kind: e.kind,
      owned: e.owned,
      carId: e.carId,
      paint: e.paint,
      name: e.name,
      isPartner: e.isPartner,
      s,
      x,
      v: 0,
      ps: s,
      px: x,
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
      targetX: x,
      targetV: 0,
    });
  }
  const order = new Uint8Array(FIELD_SIZE);
  for (let i = 0; i < FIELD_SIZE; i++) order[i] = i;
  const orbs = placeOrbs(track);
  let perLap = 0;
  for (let i = 0; i < orbs.length; i++) if (orbs[i].kind === 0) perLap++;
  const race: RaceState = {
    cfg,
    track,
    trackDef,
    laps: cfg.laps ?? trackDef.laps,
    orbs,
    orbsPerLap: perLap,
    orbTaken: new Uint8Array(orbs.length),
    tick: 0,
    timeMs: -COUNTDOWN_MS,
    phase: 'countdown',
    cars,
    order,
    rng: mulberry32(cfg.seed),
    events: makeEvents(),
    firstHumanFinishMs: -1,
  };
  ctxs.set(race, makeCtx(race));
  return race;
}

// ---------------------------------------------------------------- ranking

function ahead(a: CarState, b: CarState): boolean {
  const ga = a.flags & CarFlag.Finished ? 0 : a.flags & CarFlag.Lost ? 2 : 1;
  const gb = b.flags & CarFlag.Finished ? 0 : b.flags & CarFlag.Lost ? 2 : 1;
  if (ga !== gb) return ga < gb;
  if (ga === 0) return a.finishMs < b.finishMs || (a.finishMs === b.finishMs && a.slot < b.slot);
  return a.s > b.s || (a.s === b.s && a.slot < b.slot);
}

function updateOrder(race: RaceState): void {
  const cars = race.cars;
  const order = race.order;
  for (let i = 1; i < FIELD_SIZE; i++) {
    const key = order[i];
    const kc = cars[key];
    let j = i - 1;
    while (j >= 0 && ahead(kc, cars[order[j]])) {
      order[j + 1] = order[j];
      j--;
    }
    order[j + 1] = key;
  }
  for (let i = 0; i < FIELD_SIZE; i++) cars[order[i]].place = i + 1;
}

// ---------------------------------------------------------------- physics

function stepHuman(race: RaceState, ctx: Ctx, c: CarState, inp: InputFrame): void {
  const def = ctx.defs[c.slot];
  const grip = def.grip * ctx.weatherGrip;
  const steer = clamp(inp.steer, -1, 1);
  const thr = clamp(inp.throttle, 0, 1);
  const brk = clamp(inp.brake, 0, 1);

  // boost
  if (inp.boost && c.boostT <= 0 && c.meter >= 25) {
    c.meter -= 25;
    c.boostT = 2.0;
    c.flags |= CarFlag.Boosting;
    race.events.push('boost', c.slot, c.meter);
  }
  const boosting = c.boostT > 0;
  const drafting = (c.flags & CarFlag.Drafting) !== 0;
  const vTop = def.topSpeed * (boosting ? 1 + def.boost : 1) * (drafting ? 1.03 : 1);

  // longitudinal
  let v = c.v;
  if (v < vTop) {
    const r = v / vTop;
    v += def.accel * (boosting ? 2.2 : 1) * thr * (1 - r * r) * DT;
  } else v -= 8 * DT;
  if (brk > 0) v -= 30 * brk * DT;
  if (thr === 0 && brk === 0) v -= 5 * DT;
  if (Math.abs(c.x) > OFFROAD_X && v > 24) v -= 28 * DT;
  v = clamp(v, 0, vTop * 1.05);

  // lateral
  const steerRate = 1.7 * grip * clamp(v / 25, 0.25, 1);
  let x = c.x + steer * steerRate * DT;
  const vr = v / REF_SPEED;
  x -= (curveAt(race.track, c.s) * vr * vr * 0.36 * DT) / ctx.weatherGrip;
  if (x >= WALL_X || x <= -WALL_X) {
    x = x > 0 ? WALL_X : -WALL_X;
    v *= 0.98;
  }
  c.x = x;
  c.v = v;
  c.s += v * DT;
  c.steer = approach(c.steer, steer, 8 * DT);

  // flags
  let f = c.flags & ~(CarFlag.Braking | CarFlag.Offroad);
  if (brk > 0.1) f |= CarFlag.Braking;
  if (Math.abs(x) > OFFROAD_X) f |= CarFlag.Offroad;
  c.flags = f;

  // boost timer
  if (c.boostT > 0) {
    c.boostT -= DT;
    if (c.boostT < 1e-6) {
      c.boostT = 0;
      c.flags &= ~CarFlag.Boosting;
      race.events.push('boostEnd', c.slot, 0);
    }
  }
}

function stepRail(race: RaceState, c: CarState): void {
  const delayMs = 100 + 50 * (c.paceIndex > 0 ? c.paceIndex : 0);
  if (race.timeMs < delayMs) return;
  const level = race.trackDef.aiLevel;
  if (c.v < c.targetV) c.v = Math.min(c.targetV, c.v + (10 + 4 * level) * DT);
  else c.v = Math.max(c.targetV, c.v - 20 * DT);
  const px = c.x;
  c.x = clamp(approach(c.x, c.targetX, 0.8 * DT), -WALL_X, WALL_X);
  c.s += c.v * DT;
  c.steer = approach(c.steer, clamp((c.x - px) * 60, -1, 1), 8 * DT);
}

/** Bumps this soon after GO cost no glow meter. */
const START_GRACE_MS = 3000;

function collide(race: RaceState, ctx: Ctx, a: CarState): void {
  const cars = race.cars;
  const aHuman = isHumanCar(a);
  // Start-grid grace: AI launch 100-400 ms late, so a human rear-ending them right after GO gets the soft partner-style response.
  const grace = race.timeMs < START_GRACE_MS;
  for (let i = 0; i < FIELD_SIZE; i++) {
    const b = cars[i];
    if (b === a || b.flags & CarFlag.Lost) continue;
    const ds = b.s - a.s;
    const dx = a.x - b.x;
    if (ds <= -CAR_LEN || ds >= CAR_LEN || dx >= CAR_HIT_X || dx <= -CAR_HIT_X) continue;
    const bHuman = isHumanCar(b);
    if (ds > 0 && a.v > b.v) {
      // rear-end
      if (aHuman && (bHuman || grace)) a.v = b.v * 0.97;
      else if (aHuman) {
        a.v = b.v * 0.9;
        a.meter = Math.max(0, a.meter - 5);
        if (b.owned) b.v += 1.5;
      } else a.v = b.v * 0.95;
      a.s = b.s - CAR_LEN;
      if (aHuman) {
        a.bumps++;
        a.flags |= CarFlag.Bumped;
        ctx.lastBump[a.slot] = race.tick;
        race.events.push('bump', a.slot, b.slot);
      }
    } else if (ds < CAR_LEN * 0.5 && ds > -CAR_LEN * 0.5) {
      // side contact
      a.x += dx >= 0 ? 0.06 : -0.06;
      a.v *= 0.97;
    }
  }
}

function localExtras(race: RaceState, ctx: Ctx, c: CarState): void {
  const cars = race.cars;
  const track = race.track;
  const events = race.events;

  // drafting
  let drafting = false;
  let partnerDraft = false;
  if (c.v > 35) {
    for (let i = 0; i < FIELD_SIZE; i++) {
      const b = cars[i];
      if (b === c || b.flags & CarFlag.Lost) continue;
      const ds = b.s - c.s;
      if (ds >= 6 && ds <= 45 && Math.abs(b.x - c.x) < 0.25) {
        drafting = true;
        if (b.isPartner) partnerDraft = true;
      }
    }
  }
  if (drafting) {
    if (!(c.flags & CarFlag.Drafting)) events.push('draft', c.slot, partnerDraft ? 1 : 0);
    c.flags |= CarFlag.Drafting;
    c.meter = Math.min(100, c.meter + (partnerDraft ? 18 : 9) * DT);
  } else c.flags &= ~CarFlag.Drafting;

  // passes
  const recentBump = race.tick - ctx.lastBump[c.slot] <= 60;
  for (let i = 0; i < FIELD_SIZE; i++) {
    const b = cars[i];
    if (b === c || b.flags & CarFlag.Lost) continue;
    const before = c.ps - b.ps;
    const after = c.s - b.s;
    if (before < 0 && after >= 0 && before > -30) {
      const clean = Math.abs(c.x - b.x) < 0.45 && !recentBump;
      if (clean) c.meter = Math.min(100, c.meter + 5);
      events.push('pass', b.slot, clean ? 1 : 0);
    } else if (before >= 0 && after < 0 && before < 30) events.push('passed', b.slot, 0);
  }

  // orbs (swept per lap, on road only)
  if (Math.abs(c.x) <= OFFROAD_X) {
    const len = track.length;
    const lapIdx = c.lap - 1;
    const lo = Math.floor(c.ps / len);
    const hi = Math.floor(c.s / len);
    if (lapIdx >= lo && lapIdx <= hi && lapIdx >= 0) {
      const base = lapIdx * len;
      const orbs = race.orbs;
      for (let i = 0; i < orbs.length; i++) {
        if (race.orbTaken[i]) continue;
        const o = orbs[i];
        const os = base + o.s;
        if (os > c.ps && os <= c.s && Math.abs(c.x - o.x) < 0.22) {
          race.orbTaken[i] = 1;
          if (o.kind === 0) {
            c.orbs++;
            c.meter = Math.min(100, c.meter + 6);
            events.push('orb', c.slot, c.orbs);
          } else {
            c.meter = Math.min(100, c.meter + 50);
            events.push('prism', c.slot, 0);
          }
        }
      }
    }
  }

  // glow link
  if (race.cfg.mode === 'coop') {
    let boostingNow = false;
    let near = false;
    for (let i = 0; i < FIELD_SIZE; i++) {
      const b = cars[i];
      if (!b.isPartner || b === c) continue;
      if (b.flags & CarFlag.Boosting) boostingNow = true;
      if (Math.abs(b.s - c.s) <= 60) near = true;
    }
    if (boostingNow && !ctx.partnerBoostPrev && near && race.tick - ctx.lastLink >= 300) {
      c.meter = Math.min(100, c.meter + 10);
      ctx.lastLink = race.tick;
      events.push('glowLink', c.slot, 10);
    }
    ctx.partnerBoostPrev = boostingNow;
  }
}

function lapAndFinish(race: RaceState, c: CarState, isLocal: boolean): void {
  const len = race.track.length;
  const total = race.laps * len;
  const span = c.s - c.ps;
  if (c.s >= total) {
    const f = span > 0 ? clamp((total - c.ps) / span, 0, 1) : 1;
    const at = race.timeMs + f * TICK_MS;
    const lapMs = at - c.lapStartMs;
    if (c.bestLapMs < 0 || lapMs < c.bestLapMs) c.bestLapMs = lapMs;
    c.lapStartMs = at;
    c.lap = race.laps;
    c.finishMs = at;
    c.flags |= CarFlag.Finished;
    race.events.push('finish', c.slot, at);
    if (isHumanCar(c) && race.firstHumanFinishMs < 0) race.firstHumanFinishMs = at;
    return;
  }
  const lap = lapFor(race, c.s);
  if (lap > c.lap) {
    const boundary = c.lap * len;
    const f = span > 0 ? clamp((boundary - c.ps) / span, 0, 1) : 1;
    const at = race.timeMs + f * TICK_MS;
    const lapMs = at - c.lapStartMs;
    if (c.bestLapMs < 0 || lapMs < c.bestLapMs) c.bestLapMs = lapMs;
    c.lapStartMs = at;
    c.lap = lap;
    if (isLocal) {
      race.orbTaken.fill(0);
      race.events.push('lap', c.slot, lap);
      if (lap === race.laps) race.events.push('finalLap', c.slot, lap);
    }
  }
}

export function stepRace(race: RaceState, localInput: InputFrame): void {
  const ctx = ctxOf(race);
  const cars = race.cars;

  // (1) previous-tick values for interpolation (Remote cars are handled by setRemoteCar)
  for (let i = 0; i < FIELD_SIZE; i++) {
    const c = cars[i];
    if (c.kind !== CarKind.Remote) {
      c.ps = c.s;
      c.px = c.x;
    }
  }

  // (2) clock and phase
  const rel = race.tick - GO_TICK;
  race.timeMs = (rel * 1000) / 60;
  if (race.phase === 'done') {
    race.tick++;
    return;
  }
  if (race.phase !== 'racing') {
    if (rel === -180) race.events.push('countdown', 0, 3);
    else if (rel === -120) race.events.push('countdown', 0, 2);
    else if (rel === -60) race.events.push('countdown', 0, 1);
    if (rel >= 0) {
      race.phase = 'racing';
      race.events.push('go', 0, 0);
    }
  }

  if (race.phase === 'racing') {
    const local = cars[race.cfg.localSlot];
    const localHuman = local !== undefined && local.owned && local.kind === CarKind.Human ? local : null;

    // (3) integrate owned cars
    for (let i = 0; i < FIELD_SIZE; i++) {
      const c = cars[i];
      if (!c.owned || c.flags & CarFlag.Lost || c.kind === CarKind.Remote) continue;
      if (c.kind === CarKind.Ai) {
        aiDecide(race, c);
        stepRail(race, c);
        continue;
      }
      const inp = ctx.input;
      if (c === localHuman && !(c.flags & CarFlag.Finished)) {
        inp.steer = localInput.steer;
        inp.throttle = localInput.throttle;
        inp.brake = localInput.brake;
        inp.boost = localInput.boost;
      } else {
        botInput(race, c.slot, c.flags & CarFlag.Finished ? 0.6 : 0.8, inp);
        if (c.flags & CarFlag.Finished) {
          inp.boost = false;
          if (c.v >= 0.6 * ctx.defs[c.slot].topSpeed) inp.throttle = 0;
        }
      }
      stepHuman(race, ctx, c, inp);
    }

    // (4) collisions for owned cars
    for (let i = 0; i < FIELD_SIZE; i++) {
      const c = cars[i];
      if (!c.owned || c.flags & CarFlag.Lost || c.kind === CarKind.Remote) continue;
      if (c.flags & CarFlag.Bumped && race.tick - ctx.lastBump[i] > 30) c.flags &= ~CarFlag.Bumped;
      collide(race, ctx, c);
    }

    // (5) drafting, passes, orbs, Glow Link for the local human
    if (localHuman && !(localHuman.flags & KEEP_FLAGS)) localExtras(race, ctx, localHuman);

    // (6) laps and finish for owned cars
    for (let i = 0; i < FIELD_SIZE; i++) {
      const c = cars[i];
      if (!c.owned || c.kind === CarKind.Remote || c.flags & KEEP_FLAGS) continue;
      lapAndFinish(race, c, c === localHuman);
    }
  }

  // (7) standings
  updateOrder(race);

  // (8) end of race
  if (race.phase === 'racing') {
    let humans = 0;
    let humansDone = 0;
    let allDone = true;
    let aiDone = true;
    for (let i = 0; i < FIELD_SIZE; i++) {
      const c = cars[i];
      const done = (c.flags & KEEP_FLAGS) !== 0;
      if (!done) allDone = false;
      if (isHumanCar(c)) {
        humans++;
        if (done) humansDone++;
      } else if (c.owned && !done) aiDone = false;
    }
    const dashOver = race.firstHumanFinishMs >= 0 && race.timeMs >= race.firstHumanFinishMs + FINAL_DASH_MS;
    const cond1 = humans > 0 ? humansDone === humans || dashOver : allDone;
    if (cond1) {
      if (ctx.cond1Ms < 0) ctx.cond1Ms = race.timeMs;
      if (aiDone || race.timeMs >= ctx.cond1Ms + 3000) race.phase = 'done';
    }
  }

  // (9)
  race.tick++;
}

// ---------------------------------------------------------------- net / session hooks

export function setRemoteCar(race: RaceState, slot: number, s: number, x: number, v: number, flags: number, meter: number): void {
  const c = race.cars[slot];
  if (!c || c.flags & CarFlag.Lost) return;
  c.ps = c.s;
  c.px = c.x;
  c.s = s;
  c.x = x;
  c.v = v;
  // Finished and Lost are decided on this side (forceFinish, dropCar): the partner's own Finished flag would otherwise
  // mark the car finished with no finish time and make forceFinish a no-op.
  c.flags = (flags & ~KEEP_FLAGS) | (c.flags & KEEP_FLAGS);
  c.meter = meter;
  if (!(c.flags & CarFlag.Finished)) c.lap = lapFor(race, s);
}

export function adoptCars(race: RaceState, slots: number[]): void {
  for (const slot of slots) {
    const c = race.cars[slot];
    if (!c || c.kind !== CarKind.Remote) continue;
    c.kind = CarKind.Ai;
    c.owned = true;
    c.flags &= KEEP_FLAGS;
    let lane = 0;
    for (let i = 1; i < LANE_X.length; i++) if (Math.abs(LANE_X[i] - c.x) < Math.abs(LANE_X[lane] - c.x)) lane = i;
    c.lane = lane;
    c.targetX = LANE_X[lane];
    c.targetV = c.v;
  }
}

export function dropCar(race: RaceState, slot: number): void {
  const c = race.cars[slot];
  if (!c || c.flags & CarFlag.Lost) return;
  c.flags |= CarFlag.Lost;
  c.v = 0;
  if (c.isPartner) race.events.push('partnerLost', slot, 0);
}

export function forceFinish(race: RaceState, slot: number, timeMs: number): void {
  const c = race.cars[slot];
  if (!c || (c.flags & CarFlag.Finished && c.finishMs >= 0)) return;
  c.flags |= CarFlag.Finished;
  c.flags &= ~CarFlag.Lost;
  c.finishMs = timeMs;
  c.lap = race.laps;
  if (isHumanCar(c) && race.firstHumanFinishMs < 0) race.firstHumanFinishMs = timeMs;
  race.events.push(c.isPartner ? 'partnerFinish' : 'finish', slot, timeMs);
}

export function finalRows(race: RaceState): FinalRow[] {
  const sorted = race.cars.slice().sort((a, b) => (a === b ? 0 : ahead(a, b) ? -1 : 1));
  return sorted.map((c, i) => ({
    slot: c.slot,
    name: c.name,
    carId: c.carId,
    paint: c.paint,
    human: isHumanCar(c),
    isLocal: c.slot === race.cfg.localSlot,
    isPartner: c.isPartner,
    place: i + 1,
    timeMs: c.flags & CarFlag.Finished ? c.finishMs : -1,
  }));
}

export function isRaceOver(race: RaceState): boolean {
  return race.phase === 'done';
}

/** Milliseconds left of the Final Dash, or -1 when it has not started. */
export function finalDashLeftMs(race: RaceState): number {
  if (race.firstHumanFinishMs < 0) return -1;
  return Math.max(0, race.firstHumanFinishMs + FINAL_DASH_MS - race.timeMs);
}
