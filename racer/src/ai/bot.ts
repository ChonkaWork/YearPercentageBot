import { LANE_X, REF_SPEED, WEATHER_GRIP } from '../shared/constants';
import { clamp, wrap } from '../shared/math';
import { curveAt, maxCurveAhead } from '../shared/track';
import type { InputFrame, RaceState } from '../shared/types';
import { getCar } from '../content';


const X_LIMIT = 0.88;

// Skill levers (WS10 tuning): a casual bot (0.6) misses orbs and boosts conservatively.
/** Fraction of orbs a bot of this skill notices: all of them at 0.9 and above, two thirds at 0.6. */
export const ORB_NOTICE_SCALE = 0.9;
/** A bot only boosts when no curve above this is within 150 m: 2 at skill 0.9, tighter for lower skill. */
export const BOOST_CURVE_BASE = 2;
export const BOOST_CURVE_SKILL_SLOPE = 3;
/** A cautious bot never quite uses the full top speed: cap = 1 - this * (0.9 - skill). */
export const CAUTION_SPEED_SLOPE = 0.12; // curve limit drops by this per 1.0 of missing skill below 0.9

function noticeHash(i: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Autopilot for a human car (debug autopilot, finished cars, balance sim, e2e). Allocation free. */
export function botInput(race: RaceState, slot: number, skill: number, out: InputFrame): void {
  const car = race.cars[slot];
  const track = race.track;
  const def = getCar(car.carId);
  const wg = WEATHER_GRIP[race.trackDef.weather];
  const grip = def.grip * wg;
  const v = car.v;
  const look = Math.max(0.9 * v, 20);

  // racing line: inside lane of the upcoming curve, scaled by skill
  const cAhead = curveAt(track, car.s + look);
  const cNear = curveAt(track, car.s + look * 0.4);
  const cc = Math.abs(cAhead) > Math.abs(cNear) ? cAhead : cNear;
  let tx = clamp(cc / 3, -1, 1) * 0.6 * skill;

  const cars = race.cars;
  // aim at an orb or the car ahead's slipstream when it costs < 0.3 of lateral offset
  let aim = false;
  let aimX = 0;
  let bestD = 1e9;
  const orbs = race.orbs;
  const lapLen = track.length;
  const sLap = wrap(car.s, lapLen);
  const isLocal = slot === race.cfg.localSlot;
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    let d = o.s - sLap;
    if (d < -lapLen / 2) d += lapLen;
    if (d < 4 || d > look + 20 || d >= bestD) continue;
    if (isLocal && race.orbTaken[i] !== 0) continue;
    if (noticeHash(i) >= skill / ORB_NOTICE_SCALE) continue;
    if (Math.abs(o.x - tx) < 0.3 && Math.abs(o.x) <= X_LIMIT) {
      aim = true;
      aimX = o.x;
      bestD = d;
    }
  }

  // traffic: car within 25 m ahead in our path -> nearest free lane; draft target beyond that
  let blocked = false;
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (i === slot) continue;
    const ds = o.s - car.s;
    if (ds > 0 && ds < 25 && Math.abs(o.x - tx) < 0.3 && Math.abs(o.x - car.x) < 0.45) {
      blocked = true;
    } else if (!aim && ds >= 25 && ds < 45 && v > 35 && Math.abs(o.x - tx) < 0.3 && Math.abs(o.x) <= X_LIMIT) {
      aim = true;
      aimX = o.x;
    }
  }
  if (aim && !blocked) tx = aimX;
  if (blocked) {
    let bestLane = tx;
    let bestCost = 1e9;
    for (let l = 0; l < 3; l++) {
      const lx = LANE_X[l];
      let free = true;
      for (let i = 0; i < cars.length; i++) {
        const o = cars[i];
        if (i === slot) continue;
        const ds = o.s - car.s;
        if (ds > -8 && ds < 25 && Math.abs(o.x - lx) < 0.32) {
          free = false;
          break;
        }
      }
      if (!free) continue;
      const cost = Math.abs(lx - tx);
      if (cost < bestCost) {
        bestCost = cost;
        bestLane = lx;
      }
    }
    tx = bestLane;
  }
  tx = clamp(tx, -X_LIMIT, X_LIMIT);

  // steering: proportional on the error plus feed-forward cancelling centrifugal drift
  const steerRate = 1.7 * grip * clamp(v / 25, 0.25, 1);
  const vr = v / REF_SPEED;
  const cent = curveAt(track, car.s) * vr * vr * 0.36 / wg;
  const want = clamp((tx - car.x) * 3, -1.2, 1.2);
  out.steer = clamp((want + cent) / steerRate, -1, 1);

  // braking: predicted drift beyond what steering can cancel
  const brakeLook = look * (1.3 - 0.3 * skill);
  const centMax = maxCurveAhead(track, car.s, brakeLook) * vr * vr * 0.36 / wg;
  const avail = 1.7 * grip * clamp(v / 25, 0.25, 1) * (0.6 + 0.3 * skill);
  out.throttle = 1;
  out.brake = 0;
  if (centMax > avail) {
    const r = centMax / avail - 1;
    out.throttle = 0;
    out.brake = clamp(r * 4, 0, 1);
  }

  const missing = Math.max(0, 0.9 - skill);
  if (missing > 0 && v > def.topSpeed * (1 + (car.boostT > 0 ? def.boost : 0)) * (1 - CAUTION_SPEED_SLOPE * missing)) out.throttle = 0;

  out.boost =
    race.phase === 'racing' &&
    car.boostT <= 0 &&
    car.meter >= 25 &&
    v > 0.7 * def.topSpeed &&
    maxCurveAhead(track, car.s, 150) < BOOST_CURVE_BASE - BOOST_CURVE_SKILL_SLOPE * Math.max(0, 0.9 - skill);
}
