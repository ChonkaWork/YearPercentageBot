import { LANE_X } from '../shared/constants';
import { clamp } from '../shared/math';
import { curveAt, maxCurveAhead } from '../shared/track';
import { CarFlag, CarKind, type CarState, type RaceState } from '../shared/types';

// Tunables (1.8). WS10 may change these.
export const AI_TOP_BASE = 62.5;
export const AI_TOP_SPAN = 23;
export const PACE_STEP = 0.011;
export const CORNER_LOOKAHEAD = 60;
export const LANE_PERIOD = 30; // ticks
export const LANE_BLOCK_DIST = 30;
export const DEFEND_PERIOD = 360; // ticks: at most one defend per 6 s
export const SURGE_SPEED = 1.08;
export const SURGE_MS = 2000;

export function cornerK(c: number): number {
  return 1 - Math.min(0.3, 0.05 * Math.max(0, c - 1.5));
}

/** d = s_ai - s_bestHuman. Only applied to pace index 0-3. */
export function rubberBand(d: number): number {
  if (d >= 300) return 0.965;
  if (d <= -300) return 1.03;
  if (d >= 150) return 1 - 0.035 * ((d - 150) / 150);
  if (d <= -150) return 1 + 0.03 * ((-d - 150) / 150);
  return 1;
}

/** Stateless seeded hash to [0, 1) (keeps surge timing free of per-car state). */
function hash01(seed: number, a: number, b: number): number {
  let h = (seed ^ Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Surge windows: one start per 25 s cycle jittered by +-2.5 s, so gaps are 20..30 s. */
export function surgeActive(seed: number, slot: number, timeMs: number): boolean {
  const t = timeMs / 1000;
  const k = Math.floor((t + 2.5) / 25);
  if (k < 1) return false;
  const start = 25 * k + 2.5 * (2 * hash01(seed, slot, k) - 1);
  return t >= start && t < start + SURGE_MS / 1000;
}

function nearestLane(x: number): number {
  let best = 0;
  let bd = Math.abs(x - LANE_X[0]);
  for (let i = 1; i < 3; i++) {
    const d = Math.abs(x - LANE_X[i]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function laneFree(race: RaceState, me: CarState, lane: number): boolean {
  const cars = race.cars;
  const lx = LANE_X[lane];
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o === me) continue;
    const ds = o.s - me.s;
    if (ds > -6 && ds < LANE_BLOCK_DIST && Math.abs(o.x - lx) < 0.3) return false;
  }
  return true;
}

function blockedAhead(race: RaceState, me: CarState, lane: number, vT: number): boolean {
  const cars = race.cars;
  const lx = LANE_X[lane];
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o === me) continue;
    const ds = o.s - me.s;
    if (ds > 0 && ds < LANE_BLOCK_DIST && Math.abs(o.x - lx) < 0.3 && o.v < vT) return true;
  }
  return false;
}

function tryLane(race: RaceState, car: CarState, lane: number): boolean {
  if (lane === car.lane || !laneFree(race, car, lane)) return false;
  car.lane = lane;
  return true;
}

/** Writes car.lane, car.targetX, car.targetV and the Boosting flag. Allocation free. */
export function aiDecide(race: RaceState, car: CarState): void {
  const def = race.trackDef;
  const level = def.aiLevel;
  const track = race.track;
  const pace = 1 - PACE_STEP * car.paceIndex;
  const cars = race.cars;

  const c = maxCurveAhead(track, car.s, CORNER_LOOKAHEAD);

  // best human (humans are every non-AI car, including the remote partner). refS is the reference the rubber band keys on:
  // the best human in solo, the mean of both humans in co-op so a pair is judged together (the stronger one cannot
  // drag the field away from the weaker one, nor the weaker one let the bots coast).
  let bestS = -Infinity;
  let sumS = 0;
  let nHuman = 0;
  let best: CarState | null = null;
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o.kind === CarKind.Ai) continue;
    sumS += o.s;
    nHuman++;
    if (o.s > bestS) {
      bestS = o.s;
      best = o;
    }
  }
  const refS = nHuman > 1 ? sumS / nHuman : bestS;

  let band = 1;
  if (car.paceIndex <= 3 && best !== null) band = rubberBand(car.s - refS);

  let surge = 1;
  if (level >= 0.5 && car.paceIndex <= 2 && c < 1 && surgeActive(race.cfg.seed, car.slot, race.timeMs)) {
    surge = SURGE_SPEED;
    car.flags |= CarFlag.Boosting;
  } else {
    car.flags &= ~CarFlag.Boosting;
  }

  const aiTop = AI_TOP_BASE + AI_TOP_SPAN * level;
  const launchMs = 100 + 50 * car.paceIndex;
  const vT = aiTop * pace * cornerK(c) * band * surge;
  car.targetV = race.timeMs < launchMs ? 0 : vT;

  // Lane logic every LANE_PERIOD ticks, staggered by slot
  if (race.timeMs < 50) car.lane = nearestLane(car.x);
  if ((race.tick + car.slot * 4) % LANE_PERIOD === 0) {
    let changed = false;
    if (
      level >= 0.7 &&
      car.paceIndex <= 2 &&
      best !== null &&
      (race.tick + car.slot * 4) % DEFEND_PERIOD === 0
    ) {
      const gap = car.s - best.s;
      if (gap >= 5 && gap <= 25 && best.v > car.v) {
        const hl = nearestLane(best.x);
        if (hl !== car.lane) {
          car.lane = hl;
          changed = true;
        }
      }
    }
    const draw = race.rng.next();
    if (!changed && blockedAhead(race, car, car.lane, vT)) {
      const curveAhead = curveAt(track, car.s + 50);
      const lane = car.lane;
      if (lane === 1) {
        const first = curveAhead >= 0 ? 2 : 0;
        if (!tryLane(race, car, first)) tryLane(race, car, 2 - first);
      } else {
        tryLane(race, car, 1);
      }
      changed = true;
    }
    if (!changed && draw < 0.05) {
      const lane = car.lane;
      if (lane === 1) tryLane(race, car, draw < 0.025 ? 0 : 2);
      else tryLane(race, car, 1);
    }
  }
  car.targetX = LANE_X[clamp(car.lane, 0, 2)];
}
